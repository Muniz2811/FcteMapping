"""Busca por objetos vistos nas fotos da coleta: "onde tem tomada?", "bebedouro perto da UED".

A análise da foto (Gemini, /api/analyze) lista os objetos visíveis em cada coleta. Aqui eles viram um
inventário que dá para perguntar. Só entram coletas que uma pessoa já revisou ('reviewed') ou que a
equipe aprovou ('approved'): sugestão da IA não vira fato sozinha (decisão do Grupo 09). Objetos que
a IA marcou como 'desconhecido' ou 'nao_verificado' ficam de fora; as tags que a pessoa escreveu contam.

A posição de quem pergunta não vem para o servidor: a resposta traz os lugares com coordenadas e
links ("Ver no mapa", "Me leva lá"), e o mapa calcula a rota no aparelho.
"""
from __future__ import annotations

import re
import unicodedata

from fastapi import FastAPI, HTTPException, Query, Request

# objeto -> palavras que contam como ele (sem acento, minúsculas)
OBJETOS: dict[str, tuple[str, ...]] = {
    'tomada': ('tomada', 'tomadas', 'extensao', 'ponto de energia', 'carregador'),
    'bebedouro': ('bebedouro', 'bebedouros', 'filtro de agua', 'garrafao'),
    'micro-ondas': ('micro-ondas', 'microondas', 'micro ondas'),
    'impressora': ('impressora', 'impressoras', 'xerox', 'copiadora'),
    'mesa de estudo': ('mesa de estudo', 'mesas de estudo', 'bancada', 'mesa', 'mesas'),
    'banco': ('banco', 'bancos', 'assento', 'assentos', 'sofa', 'puff'),
    'lixeira': ('lixeira', 'lixeiras', 'coleta seletiva'),
    'armario': ('armario', 'armarios', 'escaninho', 'guarda-volumes'),
    'quadro': ('quadro', 'lousa', 'quadro branco'),
    'projetor': ('projetor', 'datashow'),
    'ar-condicionado': ('ar-condicionado', 'ar condicionado', 'climatizador'),
    'piso tatil': ('piso tatil', 'piso podotatil'),
    'rampa': ('rampa', 'rampas'),
    'extintor': ('extintor', 'extintores'),
    'wifi': ('wifi', 'wi-fi', 'roteador', 'access point'),
}


# Para o Milton falar "a tomada mais perto", "o bebedouro mais perto".
FEMININOS = {'tomada', 'impressora', 'mesa de estudo', 'lixeira', 'rampa'}


def sem_acento(t: str) -> str:
    return ''.join(c for c in unicodedata.normalize('NFKD', (t or '').casefold()) if not unicodedata.combining(c))


def _tem(texto: str, palavras: tuple[str, ...]) -> bool:
    return any(re.search(rf'(?<![a-z]){re.escape(p)}(?![a-z])', texto) for p in palavras)


def objeto_da_pergunta(pergunta: str) -> str | None:
    """'onde tem tomada?' -> 'tomada'. Só com intenção de achar (onde, tem, perto, preciso de...)."""
    t = sem_acento(pergunta)
    if not re.search(r'\b(onde|tem|perto|proxim|achar|acho|encontr|preciso|lugar com|sala com)', t):
        return None
    # "mesa" sozinha é muito comum; só conta como objeto quando é a coisa procurada.
    for objeto, palavras in OBJETOS.items():
        if objeto == 'mesa de estudo' and not re.search(r'\bmesas? (de estudo|pra estudar|para estudar)\b|\bbancada', t):
            continue
        if _tem(t, palavras):
            return objeto
    return None


def objetos_da_coleta(registro: dict) -> set[str]:
    """Objetos de uma coleta: os que a IA viu ('visivel') e as tags e descrição escritas por pessoas."""
    achados: set[str] = set()
    sugestao = ((registro.get('analysis') or {}).get('suggestion') or {})
    textos = [o.get('tipo', '') for o in sugestao.get('objetos') or [] if o.get('estado') == 'visivel']
    textos += list(registro.get('tags') or []) + [registro.get('final_description') or '', registro.get('notes') or '']
    t = sem_acento(' | '.join(textos))
    for objeto, palavras in OBJETOS.items():
        if _tem(t, palavras):
            achados.add(objeto)
    return achados


def buscar(registros: list[dict], objeto: str, predio: str = '', limite: int = 8) -> list[dict]:
    lugares = []
    for r in registros:
        if r.get('status') not in ('reviewed', 'approved') or objeto not in objetos_da_coleta(r):
            continue
        if predio and sem_acento(predio) not in sem_acento(r.get('building') or ''):
            continue
        loc = r.get('location') or {}
        lat, lon = loc.get('latitude'), loc.get('longitude')
        if lat is None or lon is None:
            continue
        lugares.append({'id': r['id'], 'nome': r.get('name') or 'Ponto da coleta', 'predio': r.get('building') or '',
                        'andar': r.get('floor') or '', 'lat': lat, 'lon': lon, 'aprovado': r.get('status') == 'approved',
                        'quando': (r.get('updated_at') or r.get('created_at') or '')[:10],
                        'mapa': f'/#aqui={lat:.6f},{lon:.6f}', 'rota': f'/#rota=|p:{lon:.6f},{lat:.6f}'})
    lugares.sort(key=lambda l: l['quando'], reverse=True)       # mais recente primeiro
    lugares.sort(key=lambda l: not l['aprovado'])                # aprovados pela equipe na frente
    return lugares[:limite]


# Barreiras que uma foto revisada pode registrar. Valem 30 dias: obra acaba, elevador volta.
OBSTACULOS: dict[str, tuple[str, ...]] = {
    'obra': ('obra', 'obras', 'reforma', 'tapume', 'interditado', 'interditada', 'interdicao'),
    'bloqueio': ('bloqueado', 'bloqueada', 'bloqueio', 'fechado para passagem', 'cavalete'),
    'elevador parado': ('elevador quebrado', 'elevador parado', 'elevador fora de servico', 'elevador em manutencao'),
    'alagamento': ('alagado', 'alagada', 'alagamento', 'poca', 'pocas'),
    'buraco': ('buraco', 'buracos', 'desnivel', 'piso quebrado', 'calcada quebrada'),
}
VALIDADE_OBSTACULO_DIAS = 30


def obstaculos(registros: list[dict], hoje: str) -> list[dict]:
    """Coletas revisadas dos últimos 30 dias que descrevem uma barreira no caminho."""
    from datetime import date, timedelta
    corte = (date.fromisoformat(hoje) - timedelta(days=VALIDADE_OBSTACULO_DIAS)).isoformat()
    achados = []
    for r in registros:
        quando = (r.get('updated_at') or r.get('created_at') or '')[:10]
        loc = r.get('location') or {}
        if r.get('status') not in ('reviewed', 'approved') or quando < corte or loc.get('latitude') is None:
            continue
        sugestao = ((r.get('analysis') or {}).get('suggestion') or {})
        textos = [f"{o.get('tipo', '')} {o.get('observacao', '')}" for o in sugestao.get('objetos') or [] if o.get('estado') == 'visivel']
        t = sem_acento(' | '.join(textos + list(r.get('tags') or []) + [r.get('final_description') or '', r.get('notes') or '']))
        tipo = next((o for o, palavras in OBSTACULOS.items() if _tem(t, palavras)), None)
        if tipo:
            achados.append({'id': r['id'], 'tipo': tipo, 'nome': r.get('name') or 'Ponto da coleta', 'predio': r.get('building') or '',
                            'andar': r.get('floor') or '', 'lat': loc['latitude'], 'lon': loc['longitude'], 'quando': quando})
    return achados


def parte_do_chat(registros: list[dict], pergunta: str) -> dict | None:
    """Parte do Milton (domínio do mapa, Grupo 09) para "onde tem X". None: não é pergunta de objeto."""
    objeto = objeto_da_pergunta(pergunta)
    if not objeto:
        return None
    predio = next((p for p in ('uac', 'ued', 'ldtea', 'ru', 'biblioteca') if re.search(rf'\b{p}\b', sem_acento(pergunta))), '')
    lugares = buscar(registros, objeto, predio, limite=40)
    if not lugares:
        return None   # segue para o RAG e o mapa como antes
    linhas = [f"{l['nome']}{', ' + l['predio'] if l['predio'] else ''}{', ' + l['andar'] if l['andar'] else ''}" for l in lugares[:5]]
    texto = (f"Achei {objeto} nas fotos da coleta destes lugares: " + '; '.join(linhas) +
             '. É o que aparecia na foto revisada; pode ter mudado.')
    return {'grupo': 'grupo09', 'dominio': 'mapa', 'rotulo': 'Fotos da coleta', 'resposta': texto, 'encontrou_base': True,
            'status': 'answered', 'fontes': [{'n': i + 1, 'doc_id': f"coleta:{l['id']}", 'titulo': l['nome'],
                                              'orgao': 'Coleta FCTE', 'pagina': None, 'url': l['mapa']} for i, l in enumerate(lugares[:5])],
            'acoes': [{'rotulo': 'Me leva lá', 'url': lugares[0]['rota'], 'rota': True}] +
                     [{'rotulo': f"Ver {l['nome']} no mapa", 'url': l['mapa']} for l in lugares[:3]],
            'lugares': lugares[:8],
            # O chat acha o mais perto de quem pergunta, com o mesmo pedido de origem das salas (campus/navegacao_chat.ts).
            'navegacao': {'operacao': 'proximidade', 'acessivel': False, 'total': len(lugares),
                          'procura': f"{'a' if objeto in FEMININOS else 'o'} {objeto}",
                          'aviso': 'É o que aparecia na foto revisada da coleta; pode ter mudado.',
                          'locais': [{'predio_id': '', 'predio': l['predio'], 'ambiente_id': l['id'], 'nome': l['nome'],
                                      'andar': 0, 'andar_nome': l['andar'], 'categoria': objeto, 'fonte_n': min(i + 1, 5),
                                      'ponto': [l['lon'], l['lat']]} for i, l in enumerate(lugares)]}}


def registrar(app: FastAPI, listar, throttle):
    """`listar()` devolve as coletas (o mesmo store das rotas /api/records)."""

    @app.get('/api/objetos')
    def objetos(request: Request, objeto: str = Query(min_length=2, max_length=40), predio: str = Query('', max_length=60)):
        throttle(request, 'chat')
        chave = next((o for o, p in OBJETOS.items() if sem_acento(objeto) == o or sem_acento(objeto) in p), None)
        if not chave:
            raise HTTPException(422, f"Objeto desconhecido. Opções: {', '.join(OBJETOS)}.")
        return {'objeto': chave, 'lugares': buscar(listar(), chave, predio)}

    @app.get('/api/obstaculos')
    def lista_obstaculos(request: Request):
        """Barreiras fotografadas e revisadas: o mapa avisa quando a rota passa perto de uma."""
        from datetime import datetime
        from zoneinfo import ZoneInfo
        from . import demo
        throttle(request, 'chat')
        achados = obstaculos(listar(), datetime.now(ZoneInfo('America/Sao_Paulo')).date().isoformat())
        if not achados and demo.eh_demo(request):
            achados = demo.obstaculos()
        return {'obstaculos': achados, 'validade_dias': VALIDADE_OBSTACULO_DIAS}

    # Só lista as coletas quando a pergunta é mesmo de objeto (o chat chama isto em toda pergunta do mapa).
    app.state.objetos_no_chat = lambda pergunta: parte_do_chat(listar(), pergunta) if objeto_da_pergunta(pergunta) else None
