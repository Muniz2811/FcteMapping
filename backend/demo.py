"""Modo demonstração (11/12): o que as IAs e os serviços parceiros respondem quando não estão no ar.

O app liga a demonstração no aparelho (frontend/src/app/demo.ts) e manda o cabeçalho
`X-Kampi-Demo: 1` em toda chamada a /api. Com ele, cada função que depende de um serviço de fora
(RUmo do Grupo 04, RAG documental do Grupo 09, Gemini pago) tenta o serviço de verdade primeiro e,
se ele não responder, devolve a resposta de exemplo daqui, coerente com o estudante fictício da
demonstração (Eng. de Software, 5º semestre, vegetariano, sem lactose).

Regras:
- sem o cabeçalho, nada daqui é usado: o app de verdade nunca mostra dado inventado;
- nada daqui chama IA paga nem grava nada: é só texto pronto, montado por regras;
- toda resposta de exemplo diz de onde veio (fonte "Base de exemplo do Kampi"), para a banca
  não confundir com informação oficial da UnB;
- onde existe dado real no repositório (horários do RU em config/ru.json, plantas dos prédios),
  ele é usado em vez de texto inventado.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta
import json
from pathlib import Path
import re
import unicodedata
from uuid import uuid4
from zoneinfo import ZoneInfo

from fastapi import Request

CABECALHO = 'x-kampi-demo'
FUSO = ZoneInfo('America/Sao_Paulo')
ORGAO = 'Base de exemplo do Kampi (modo demonstração)'
RAIZ = Path(__file__).resolve().parent.parent


def eh_demo(request: Request | None) -> bool:
    return bool(request) and request.headers.get(CABECALHO) == '1'


def normalizar(t: str) -> str:
    t = unicodedata.normalize('NFKD', t or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'\s+', ' ', t).strip()


def agora() -> datetime:
    return datetime.now(FUSO)


def fonte(n: int, doc_id: str, titulo: str, trecho: str = '', orgao: str = ORGAO, url: str | None = None) -> dict:
    f = {'n': n, 'doc_id': f'demo-{doc_id}', 'titulo': titulo, 'orgao': orgao, 'pagina': None, 'url': url}
    if trecho:
        f['trecho'] = trecho
    return f


# ================================================================ currículo (fluxograma)

CURRICULO_ID = 'software-2024-2'
CURSO = 'Engenharia de Software'

# (código, nome, créditos, semestre)
DISCIPLINAS = [
    ('CIC0004', 'Algoritmos e Programação de Computadores', 6, 1), ('MAT0025', 'Cálculo 1', 6, 1),
    ('FGA0168', 'Desenho Industrial Assistido por Computador', 4, 1), ('FGA0163', 'Introdução à Engenharia', 2, 1),
    ('FGA0302', 'Engenharia e Ambiente', 2, 1),
    ('MAT0026', 'Cálculo 2', 6, 2), ('MAT0031', 'Introdução à Álgebra Linear', 4, 2), ('IFD0171', 'Física 1', 4, 2),
    ('IFD0173', 'Física 1 Experimental', 2, 2), ('FGA0084', 'Desenvolvimento de Software', 4, 2),
    ('FGA0157', 'Probabilidade e Estatística Aplicada à Engenharia', 4, 2),
    ('FGA0071', 'Métodos Numéricos para Engenharia', 4, 3), ('FGA0073', 'Teoria de Eletrônica Digital 1', 4, 3),
    ('FGA0085', 'Matemática Discreta 1', 4, 3), ('FGA0133', 'Projeto Integrador de Engenharia 1', 4, 3),
    ('FGA0158', 'Orientação a Objetos', 4, 3), ('FGA0160', 'Modelagem de Processos', 4, 3), ('FGA0164', 'Humanidades e Cidadania', 2, 3),
    ('FGA0108', 'Matemática Discreta 2', 4, 4), ('FGA0142', 'Fundamentos de Arquitetura de Computadores', 4, 4),
    ('FGA0146', 'Estruturas de Dados 1', 4, 4), ('FGA0303', 'Métodos de Desenvolvimento de Software', 4, 4),
    ('FGA0307', 'Gestão da Produção e Qualidade', 4, 4), ('FGA0312', 'Engenharia Econômica', 2, 4),
    ('FGA0030', 'Estruturas de Dados 2', 4, 5), ('FGA0313', 'Requisitos de Software', 4, 5),
    ('FGA0170', 'Fundamentos de Sistemas Operacionais', 4, 5), ('FGA0137', 'Sistemas de Banco de Dados 1', 4, 5),
    ('FGA0173', 'Interação Humano Computador', 4, 5),
    ('FGA0208', 'Arquitetura e Desenho de Software', 4, 6), ('FGA0124', 'Qualidade de Software 1', 4, 6),
    ('FGA0314', 'Testes de Software', 4, 6), ('FGA0060', 'Sistemas de Banco de Dados 2', 4, 6),
    ('FGA0315', 'Fundamentos de Redes de Computadores', 4, 6),
    ('FGA0138', 'Gerência de Configuração e Evolução de Software', 4, 7), ('FGA0210', 'Paradigmas de Programação', 4, 7),
    ('FGA0242', 'Técnicas de Programação em Plataformas Emergentes', 4, 7), ('FGA0278', 'Engenharia de Produto de Software', 4, 7),
    ('FGA0250', 'Trabalho de Conclusão de Curso 1', 2, 8), ('FGA0003', 'Trabalho de Conclusão de Curso 2', 6, 8),
    ('FGA0176', 'Estágio Supervisionado', 6, 8),
]
# (pré-requisito, disciplina, relação)
PRE = [
    ('MAT0025', 'MAT0026'), ('MAT0025', 'IFD0171'), ('IFD0171', 'IFD0173', 'co_requisito'), ('MAT0025', 'FGA0157'),
    ('CIC0004', 'FGA0084'), ('MAT0026', 'FGA0071'), ('CIC0004', 'FGA0085'), ('CIC0004', 'FGA0158'),
    ('FGA0084', 'FGA0133'), ('FGA0085', 'FGA0108'), ('FGA0073', 'FGA0142'), ('FGA0158', 'FGA0146'),
    ('FGA0158', 'FGA0303'), ('FGA0157', 'FGA0307'), ('FGA0146', 'FGA0030'), ('FGA0303', 'FGA0313'),
    ('FGA0142', 'FGA0170'), ('FGA0146', 'FGA0137'), ('FGA0303', 'FGA0173'), ('FGA0313', 'FGA0208'),
    ('FGA0303', 'FGA0124'), ('FGA0124', 'FGA0314'), ('FGA0137', 'FGA0060'), ('FGA0170', 'FGA0315'),
    ('FGA0208', 'FGA0138'), ('FGA0030', 'FGA0210'), ('FGA0208', 'FGA0242'), ('FGA0313', 'FGA0278'),
    ('FGA0138', 'FGA0250'), ('FGA0314', 'FGA0250'), ('FGA0250', 'FGA0003'), ('FGA0208', 'FGA0176'),
]
NOME = {c: n for c, n, _, _ in DISCIPLINAS}
FONTE_GRAFO = {'doc_id': 'demo-fluxo-software', 'titulo': 'Fluxograma de exemplo de Engenharia de Software', 'orgao': ORGAO, 'url': None}


def _no(codigo: str) -> dict:
    c, n, cr, s = next(d for d in DISCIPLINAS if d[0] == codigo)
    return {'codigo': c, 'nome': n, 'creditos': cr, 'semestre': s, 'tipo': 'obrigatoria'}


def _arestas() -> list[dict]:
    return [{'origem': p[0], 'destino': p[1], 'relacao': p[2] if len(p) > 2 else 'pre_requisito', 'confirmada': True} for p in PRE]


def _pre_de(codigo: str) -> list[str]:
    return [p[0] for p in PRE if p[1] == codigo and (len(p) < 3 or p[2] != 'co_requisito')]


VIGENCIA = {'inicio': '2024-08-01', 'fim': None, 'ativa': True, 'descricao': 'currículo 2024.2 (exemplo)'}


def lista_curriculos() -> dict:
    return {'curriculos': [{'curriculo_id': CURRICULO_ID, 'curso_slug': 'software', 'curso': CURSO, 'vigencia': VIGENCIA,
                            'total_creditos': sum(d[2] for d in DISCIPLINAS), 'nos': len(DISCIPLINAS), 'doc_id': FONTE_GRAFO['doc_id']}]}


def grafo() -> dict:
    saida: dict[str, int] = {}
    for p in PRE:
        saida[p[0]] = saida.get(p[0], 0) + 1
    gargalos = sorted(saida, key=lambda c: -saida[c])[:4]
    caminho = ['CIC0004', 'FGA0158', 'FGA0303', 'FGA0313', 'FGA0208', 'FGA0138', 'FGA0250', 'FGA0003']
    return {'curriculo_id': CURRICULO_ID, 'curso': CURSO, 'vigencia': VIGENCIA,
            'nos': [_no(d[0]) for d in DISCIPLINAS], 'arestas': _arestas(),
            'gargalos': [_no(c) | {'grau_saida': saida[c]} for c in gargalos],
            'caminho_critico': [_no(c) for c in caminho], 'fonte': FONTE_GRAFO}


def progresso(corpo: dict) -> dict:
    aprovadas = {c for c in corpo.get('aprovadas') or [] if c in NOME}
    cursando = {c for c in corpo.get('cursando') or [] if c in NOME} - aprovadas
    feitas_ou_cursando = aprovadas | cursando
    liberadas, destrava = [], []
    for c, *_ in DISCIPLINAS:
        if c in feitas_ou_cursando:
            continue
        pre = _pre_de(c)
        if all(p in aprovadas for p in pre):
            liberadas.append(_no(c))
        elif all(p in feitas_ou_cursando for p in pre):
            destrava.append(_no(c))
    total_cr = sum(d[2] for d in DISCIPLINAS)
    cr = sum(d[2] for d in DISCIPLINAS if d[0] in aprovadas)
    return {'aprovadas': [_no(c) for c in sorted(aprovadas)], 'cursando': [_no(c) for c in sorted(cursando)],
            'liberadas_confirmadas': liberadas, 'liberadas_incertas': [], 'destrava_com_cursando': destrava,
            'resumo': {'total_disciplinas_matriz': len(DISCIPLINAS), 'concluidas': len(aprovadas), 'cursando': len(cursando),
                       'percentual_disciplinas': round(100 * len(aprovadas) / len(DISCIPLINAS), 1),
                       'creditos_concluidos': cr, 'creditos_matriz': total_cr, 'percentual_creditos': round(100 * cr / total_cr, 1)},
            'nao_reconhecidas': [c for c in corpo.get('aprovadas') or [] if c not in NOME]}


# ================================================================ turmas e semana

DIA_NOME = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
# Turmas do estudante fictício (as mesmas de GRADE_DEMO em demo.ts) e das personas: dias 1 = segunda.
TURMAS_FIXAS = {
    'FGA0030': ('01', [1, 3], '08:00', '09:50', 'I2', 'UAC'),
    'FGA0313': ('01', [1, 3], '10:00', '11:50', 'I6', 'UAC'),
    'FGA0170': ('01', [2, 4], '14:00', '15:50', 'Lab. de Software e Simulação', 'UED'),
    'FGA0137': ('01', [2, 4], '16:00', '17:50', 'I3', 'UAC'),
    'FGA0173': ('01', [5], '10:00', '11:50', 'Lab. de Hardware', 'UED'),
}
SALAS = ['I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7', 'I8', 'I9', 'I10']
HORARIOS = [('08:00', '09:50'), ('10:00', '11:50'), ('14:00', '15:50'), ('16:00', '17:50'), ('19:00', '20:40')]


def _turmas_de(codigo: str) -> list[tuple]:
    if codigo in TURMAS_FIXAS:
        t = TURMAS_FIXAS[codigo]
        outra = ('02', [2, 4] if t[1] == [1, 3] else [1, 3], *HORARIOS[(SALAS.index(t[4]) if t[4] in SALAS else 1) % 5], 'I8', 'UAC')
        return [t, outra]
    h = sum(map(ord, codigo))
    dias = [1, 3] if h % 2 else [2, 4]
    ini, fim = HORARIOS[h % 4]
    return [('01', dias, ini, fim, SALAS[h % len(SALAS)], 'UAC')]


def turmas(codigo: str) -> dict:
    codigo = (codigo or '').upper()
    if codigo not in NOME:
        return {'turmas': [], 'ano_periodo': '2026.2'}
    lista = []
    for turma, dias, ini, fim, sala, predio in _turmas_de(codigo):
        lista.append({'codigo': codigo, 'nome': NOME[codigo], 'turma': turma,
                      'horario': ' e '.join(DIA_NOME[d - 1] for d in dias) + f', {ini} às {fim}',
                      'local': f'FCTE - {predio}, {sala}', 'salas': [sala], 'vagas': 40 + (len(lista) * 10), 'ocupadas': 31 + len(lista) * 7,
                      'aulas': [{'dia': DIA_NOME[d - 1], 'inicio': ini, 'fim': fim} for d in dias]})
    return {'turmas': lista, 'ano_periodo': '2026.2'}


def _min(h: str) -> int:
    return int(h[:2]) * 60 + int(h[3:5])


def minha_semana(corpo: dict) -> dict:
    """Alertas da semana do estudante: intervalo curto entre prédios, janela para o RU e dia livre."""
    codigos = [t.get('codigo', '').upper() for t in (corpo.get('perfil') or {}).get('turmas') or []]
    base = date.fromisoformat(corpo.get('data') or agora().date().isoformat())
    segunda = base - timedelta(days=base.weekday())
    nomes = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira']
    dias = []
    for i, nome in enumerate(nomes):
        d = segunda + timedelta(days=i)
        aulas = sorted([(TURMAS_FIXAS[c][2], TURMAS_FIXAS[c][3], c, TURMAS_FIXAS[c][5], TURMAS_FIXAS[c][4])
                        for c in codigos if c in TURMAS_FIXAS and i + 1 in TURMAS_FIXAS[c][1]])
        insights = []
        for a, b in zip(aulas, aulas[1:]):
            folga = _min(b[0]) - _min(a[1])
            if folga <= 15 and a[3] != b[3]:
                insights.append({'tipo': 'intervalo_apertado', 'severidade': 'alerta',
                                 'mensagem': f'Só {folga} min entre {NOME[a[2]]} ({a[3]}) e {NOME[b[2]]} ({b[3]}): dá uns 4 min a pé, vá direto.'})
        if aulas:
            # Maior intervalo livre dentro do almoço do RU (11:00 às 14:30).
            ocupado = sorted((_min(a[0]), _min(a[1])) for a in aulas)
            livres, cursor = [], 11 * 60
            for s, f in ocupado:
                if s > cursor:
                    livres.append((cursor, min(s, 14 * 60 + 30)))
                cursor = max(cursor, f)
            if cursor < 14 * 60 + 30:
                livres.append((cursor, 14 * 60 + 30))
            livres = [(s, f) for s, f in livres if f - s >= 40]
            if livres:
                s, f = max(livres, key=lambda x: x[1] - x[0])
                hm = lambda m: f'{m // 60:02d}:{m % 60:02d}'
                insights.append({'tipo': 'janela_ru', 'severidade': 'info',
                                 'mensagem': f'Almoço livre das {hm(s)} às {hm(f)}: dá pra ir ao RU sem correr.'})
        dias.append({'dia': nome, 'data_br': d.strftime('%d/%m'), 'tem_aula': bool(aulas), 'dia_sem_aula': False,
                     'mensagem_dia_sem_aula': None, 'insights': insights, 'calendario': {'feriado': None, 'status': 'letivo'}})
    return {'dias': dias, 'fonte_ru': {'titulo': 'Horários do RU Gama (ru.unb.br)'}, 'persistido_em_servidor': False}


def proativo(corpo: dict) -> dict:
    """Um cartão por vez, pela hora do dia e pelo perfil (dieta, alergias e turmas)."""
    hora = corpo.get('hora') or agora().strftime('%H:%M')
    hoje = corpo.get('data') or agora().date().isoformat()
    dispensados = set(corpo.get('dispensados') or [])
    trilha = corpo.get('trilha') or 'padrao'
    evitar = corpo.get('alergenicos_evitar') or []
    turmas_perfil = [t.get('codigo', '').upper() for t in ((corpo.get('perfil') or {}).get('turmas') or [])]
    dia_sem = date.fromisoformat(hoje).weekday() + 1
    fonte_ru = {'doc_id': 'demo-ru', 'titulo': 'Cardápio do RU Gama', 'orgao': 'DRU/DAC · UnB', 'url': 'https://ru.unb.br/cardapio-refeitorio/'}
    fonte_grade = {'doc_id': 'demo-grade', 'titulo': 'Sua grade neste aparelho', 'orgao': ORGAO, 'url': None}
    candidatos = []
    m = _min(hora)
    proximas = sorted((TURMAS_FIXAS[c][2], c) for c in turmas_perfil if c in TURMAS_FIXAS and dia_sem in TURMAS_FIXAS[c][1] and _min(TURMAS_FIXAS[c][2]) > m)
    if proximas:
        ini, c = proximas[0]
        t = TURMAS_FIXAS[c]
        candidatos.append(('aula', 'alta' if _min(ini) - m <= 60 else 'media', f'{NOME[c]} às {ini}',
                           f'Na {t[5]}, {t[4]}. Saindo agora você chega com folga [1].', {'rotulo': 'Ver minha semana', 'rota': '/semana'}, [fonte_grade]))
    if 9 * 60 + 30 <= m <= 14 * 60:
        dieta = {'ovolacto': 'opção vegetariana', 'vegano': 'opção vegana'}.get(trilha, 'prato do dia')
        extra = ' Marquei o que tem leite pra você evitar.' if 'leite' in evitar else ''
        candidatos.append(('cardapio', 'media', f'Almoço com {dieta} hoje', f'O RU abre às 11:00 e fecha às 14:30 [1].{extra}',
                           {'rotulo': 'Ver o cardápio', 'rota': '/cardapio'}, [fonte_ru]))
    if m >= 17 * 60 or m < 7 * 60:
        amanha = dia_sem % 7 + 1
        cedo = sorted((TURMAS_FIXAS[c][2], c) for c in turmas_perfil if c in TURMAS_FIXAS and amanha in TURMAS_FIXAS[c][1])
        if cedo:
            ini, c = cedo[0]
            candidatos.append(('amanha', 'media', f'Amanhã começa às {ini}', f'{NOME[c]} na {TURMAS_FIXAS[c][5]}, {TURMAS_FIXAS[c][4]} [1].',
                               {'rotulo': 'Ver minha semana', 'rota': '/semana'}, [fonte_grade]))
    candidatos.append(('fluxo', 'baixa', 'Passando neste semestre, você destrava 5 disciplinas',
                       'Arquitetura e Desenho de Software e Testes de Software entram no 6º semestre [1].',
                       {'rotulo': 'Ver o fluxograma', 'rota': '/fluxo'}, [FONTE_GRAFO]))
    for tipo, prioridade, titulo, mensagem, acao, fontes in candidatos:
        chave = f'demo-{tipo}-{hoje}'
        if chave in dispensados:
            continue
        return {'cartao': {'tipo': tipo, 'chave_dispensa': chave, 'dispensavel': True, 'prioridade': prioridade,
                           'titulo': titulo, 'mensagem': mensagem, 'acao_sugerida': acao, 'fontes': fontes}}
    return {'cartao': None}


def saude() -> dict:
    return {'status': 'ok', 'backend': 'extrativo', 'busca': 'demonstração', 'chunks': 0,
            'cardapio': {'status': 'exemplo'}}


def rota_rumo(metodo: str, rota: str, params: dict, corpo: dict | None) -> dict | None:
    """Resposta de exemplo para as rotas do RUmo que o app usa. None: rota sem exemplo."""
    if metodo == 'GET':
        if rota == 'grafo':
            return grafo() if params.get('curriculo_id') else lista_curriculos()
        if rota == 'turmas':
            return turmas(params.get('codigo', ''))
        if rota == 'saude':
            return saude()
        return None
    corpo = corpo or {}
    if rota == 'grafo/progresso':
        return progresso(corpo)
    if rota == 'minha-semana':
        return minha_semana(corpo)
    if rota == 'proativo':
        return proativo(corpo)
    return None


# ================================================================ chat: RUmo e RAG documental

def _ru() -> dict:
    try:
        return json.loads((RAIZ / 'config' / 'ru.json').read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return {'refeicoes': []}


def _resposta(grupo: str, texto: str, fontes: list[dict], acoes: list[dict] | None = None, base: bool = True) -> dict:
    return {'grupo': grupo, 'status': 'answered' if base else 'insufficient', 'encontrou_base': base,
            'resposta': texto, 'fontes': fontes, 'acoes': acoes or [], 'alertas': [], 'request_id': str(uuid4()),
            'contrato_versao': '1.0', 'demonstracao': True}


def _mapa(predio: str, sala: str, rotulo: str) -> list[dict]:
    from .assistente import link_mapa, link_rota
    return [{'rotulo': 'Me leva lá', 'url': link_rota(predio, sala), 'rota': True}, {'rotulo': rotulo, 'url': link_mapa(predio, sala)}]


def _ru_horarios() -> dict:
    ru = _ru()
    linhas = [f"- {r['nome']}: {r['inicio']} às {r['fim']}" for r in ru.get('refeicoes', [])]
    f = (ru.get('fontes') or [{}])[0]
    texto = 'O RU do Gama abre de segunda a sexta:\n' + '\n'.join(linhas) + '\nEm feriado e recesso pode mudar [1].'
    return _resposta('grupo04', texto, [fonte(1, 'ru-unidades', f.get('titulo', 'Unidades do RU'), ' · '.join(linhas),
                                              f.get('orgao', 'DRU/DAC · UnB'), f.get('url'))])


def _ru_preco() -> dict:
    texto = ('Na tabela de exemplo da demonstração:\n- Almoço e jantar: **R$ 5,20** para estudante\n'
             '- Café da manhã: **R$ 2,35**\n- Quem tem auxílio alimentação da DDS come de graça [1].\n'
             'O pagamento é pelo cartão do RU ou Pix no caixa.')
    return _resposta('grupo04', texto, [fonte(1, 'ru-precos', 'Tabela de preços do RU (exemplo)', 'Estudante: almoço e jantar R$ 5,20; café R$ 2,35.')])


APELIDOS = {r'\bbd ?1\b': 'FGA0137', r'\bbd ?2\b': 'FGA0060', r'\beda ?2\b': 'FGA0030', r'\beda ?1\b': 'FGA0146',
            r'\bfso\b': 'FGA0170', r'\bihc\b': 'FGA0173', r'\bapc\b': 'CIC0004', r'\boo\b': 'FGA0158', r'\bmds\b': 'FGA0303',
            r'\btcc ?1\b': 'FGA0250', r'\btcc ?2\b': 'FGA0003', r'\bcalculo ?1\b': 'MAT0025', r'\bcalculo ?2\b': 'MAT0026'}
GENERICAS = {'sistemas', 'fundamentos', 'introducao', 'tecnicas', 'teoria', 'metodos', 'aplicada', 'engenharia'}


def _disciplina_na_pergunta(p: str) -> str | None:
    """Código da disciplina citada: pelo código, pelo apelido (BD1, EDA 2) ou pelo nome, mesmo sem
    as palavras genéricas ("banco de dados 1" acha Sistemas de Banco de Dados 1)."""
    n = normalizar(p)
    for padrao, c in APELIDOS.items():
        if re.search(padrao, n):
            return c
    palavras_p = set(re.findall(r'[a-z]+|\d+', n))
    melhor, nota = None, 0.0
    for c, nome, *_ in DISCIPLINAS:
        if c.lower() in n:
            return c
        alvo = re.findall(r'[a-z]+|\d+', normalizar(nome))
        numeros = [w for w in alvo if w.isdigit()]
        chave = [w for w in alvo if len(w) > 2 and not w.isdigit() and w not in GENERICAS]
        if not chave or any(x not in palavras_p for x in numeros):
            continue
        acertos = sum(w in palavras_p for w in chave) / len(chave)
        if acertos == 1 and len(chave) + len(numeros) > nota:
            melhor, nota = c, len(chave) + len(numeros)
    return melhor


def _prerequisitos(c: str) -> dict:
    pre = _pre_de(c)
    abre = [p[1] for p in PRE if p[0] == c]
    f = [fonte(1, 'fluxo-software', FONTE_GRAFO['titulo'], f'{c} {NOME[c]}: pré-requisitos {", ".join(pre) or "nenhum"}.')]
    if pre:
        lista = '\n'.join(f'- **{NOME[x]}** ({x})' for x in pre)
        texto = f'Para cursar **{NOME[c]}** ({c}) você precisa ter passado em:\n{lista} [1]'
    else:
        texto = f'**{NOME[c]}** ({c}) não tem pré-requisito no fluxograma [1].'
    if abre:
        texto += f"\nEla destrava: {', '.join(NOME[x] for x in abre)}."
    t = _turmas_de(c)[0]
    texto += f"\nEm 2026.2 tem turma {' e '.join(DIA_NOME[d - 1] for d in t[1])}, {t[2]} às {t[3]}, na {t[5]} {t[4]}."
    return _resposta('grupo04', texto, f, [{'rotulo': 'Abrir o fluxograma', 'url': '/?tela=fluxo'}])


def _cardapio_texto() -> dict:
    return _resposta('grupo04', 'Montei o cardápio da refeição da vez no prato aqui embaixo [1]. Toque num item pra ver os alérgenos.',
                     [fonte(1, 'ru-cardapio', 'Cardápio do refeitório', 'Cardápio de exemplo, por data.', 'DRU/DAC · UnB', 'https://ru.unb.br/cardapio-refeitorio/')])


# (padrão, função) do RAG documental. Textos gerais e prudentes: a fonte diz que é exemplo.
def _biblioteca() -> dict:
    return _resposta('grupo09', 'A **Biblioteca** fica na UAC, térreo (T-005) [1]. Abre de segunda a sexta, das 8h às 22h, e no sábado de manhã [2]. '
                     'Dá para pegar até 5 livros por 14 dias com a matrícula, e tem cabines de estudo em grupo que você reserva no balcão [2].',
                     [fonte(1, 'mapa-uac', 'Mapa interno da UAC', 'Biblioteca, UAC, Térreo, T-005.', 'Kampi · mapas internos'),
                      fonte(2, 'biblioteca', 'Guia de serviços da biblioteca (exemplo)', 'Segunda a sexta, 8h às 22h; sábado, 8h às 12h. Empréstimo: 5 itens, 14 dias.')],
                     _mapa('uac', 'T-005', 'Ver a biblioteca no mapa'))


def _auxilio() -> dict:
    return _resposta('grupo09', 'Os auxílios estudantis (alimentação, transporte, moradia e creche) saem por **edital da DDS**, uma ou duas vezes por semestre [1]. '
                     'Você se inscreve no SIGAA, envia os documentos da renda familiar e acompanha o resultado por lá [1]. '
                     'Na dúvida, a **Secretaria** da FCTE (UAC, T-040) orienta [2].',
                     [fonte(1, 'auxilio', 'Assistência estudantil: como pedir (exemplo)', 'Inscrição por edital no SIGAA; análise socioeconômica.'),
                      fonte(2, 'mapa-uac-sec', 'Mapa interno da UAC', 'Secretaria, UAC, Térreo, T-040.', 'Kampi · mapas internos')],
                     _mapa('uac', 'T-040', 'Ver a secretaria no mapa'))


def _apoio_emocional() -> dict:
    return _resposta('grupo09', 'Semana de prova pesa mesmo, e você não precisa dar conta sozinho. '
                     'A UnB tem **atendimento psicológico gratuito** para estudantes; o agendamento é pela coordenação de atenção à saúde (DASU) [1]. '
                     'Se apertar agora, o **CVV atende pelo 188**, 24 horas [2]. Quer que eu mostre um lugar tranquilo pra respirar um pouco no campus?',
                     [fonte(1, 'saude-mental', 'Apoio psicológico ao estudante (exemplo)', 'Atendimento gratuito, com agendamento.'),
                      fonte(2, 'cvv', 'Centro de Valorização da Vida', 'Apoio emocional gratuito, 24 horas, pelo 188.', 'CVV', 'https://www.cvv.org.br/')])


def _acessibilidade() -> dict:
    return _resposta('grupo09', 'A UAC e a UED têm **rampas e elevador** entre os andares [1]. No mapa, o modo acessível traça rotas só por rampa e elevador [1]. '
                     'Para apoio em sala (ledor, intérprete de Libras, prova adaptada), o pedido é feito à coordenação de acessibilidade no início do semestre [2].',
                     [fonte(1, 'mapa-acessivel', 'Rotas acessíveis no mapa do campus', 'Modo acessível: só rampa e elevador.', 'Kampi · mapas internos'),
                      fonte(2, 'acessibilidade', 'Apoio à pessoa com deficiência (exemplo)', 'Pedido de apoio no início do semestre.')])


def _wifi() -> dict:
    return _resposta('grupo09', 'O Wi-Fi do campus é a rede **eduroam**: entra com seu e-mail @aluno.unb.br e a mesma senha do e-mail [1]. '
                     'Se não conectar, apague a rede salva e entre de novo escolhendo PEAP e MSCHAPv2 [1].',
                     [fonte(1, 'wifi', 'Rede sem fio da UnB (exemplo)', 'Rede eduroam; login com e-mail institucional.')])


def _tomada() -> dict:
    return _resposta('grupo09', 'Pelas fotos que a galera coletou, tem **tomada nas mesas da Biblioteca** (UAC, T-005) e no **Lab. de Software e Simulação** da UED [1]. '
                     'Na hora do almoço a biblioteca enche: o laboratório costuma ter lugar [2].',
                     [fonte(1, 'coletas-tomada', 'Objetos vistos nas fotos revisadas (exemplo)', 'Tomadas: Biblioteca (6 fotos), Lab. de Software e Simulação (3 fotos).', 'Kampi · coletas revisadas'),
                      fonte(2, 'avaliacoes-biblioteca', 'O que falam da Biblioteca (exemplo)', 'Lotada perto do meio-dia.', 'Kampi · avaliações')],
                     _mapa('uac', 'T-005', 'Ver a biblioteca no mapa'))


def _matricula() -> dict:
    # matrícula, trancamento e calendário são do RUmo (assistente.py, FLUXO)
    return _resposta('grupo04', 'O ajuste de matrícula é pelo **SIGAA**, no período do calendário acadêmico [1]. '
                     'Trancar uma disciplina também é pelo SIGAA, até a data limite do semestre; trancar o curso inteiro é pedido na Secretaria [1].',
                     [fonte(1, 'matricula', 'Calendário e matrícula (exemplo)', 'Ajuste e trancamento pelo SIGAA, nos prazos do calendário.')])


DOCUMENTAL = [
    (r'biblioteca|livro|emprest', _biblioteca),
    (r'auxilio|bolsa|assistencia estudantil|\bdds\b|moradia|vale', _auxilio),
    (r'ansios|ansiedade|estress|triste|sozinh|psicolog|saude mental|desanim|nervos', _apoio_emocional),
    (r'acessib|cadeira de rodas|deficien|libras|rampa|elevador', _acessibilidade),
    (r'wi-?fi|internet|eduroam|rede sem fio', _wifi),
    (r'tomada|carregar (o )?(celular|notebook)|lugar (pra|para) estudar', _tomada),
]
MATRICULA = r'matricula|tranca(r|mento)'
# O RUmo também responde sobre disciplinas: preço, horário e cardápio só valem se a pergunta é do restaurante.
DO_RU = r'\bru\b|restaurante|bandejao|refeic|refeitorio|cardapio|almoc|jantar?\b|desjejum|cafe da manha|comida'


def parte_chat(grupo: str, pergunta: str) -> dict | None:
    """Resposta de exemplo para a parte que não veio do serviço de verdade. None quando não há exemplo do
    mesmo assunto: o chat diz que o serviço está fora, em vez de responder outra coisa."""
    p = normalizar(pergunta)
    if grupo == 'grupo04':
        c = _disciplina_na_pergunta(pergunta)
        if c and re.search(r'requisit|preciso|liber|cursar|depend|fluxo|turma', p):
            return _prerequisitos(c)
        if re.search(MATRICULA, p):
            return _matricula()
        if not re.search(DO_RU, p):
            return None
        if re.search(r'quanto custa|preco|valor|pagar|paga', p):
            return _ru_preco()
        if re.search(r'hora|abre|fecha|funciona|aberto', p):
            return _ru_horarios()
        if re.search(r'cardapio|almoc|jantar?\b|cafe|comida|prato|comer', p):
            return _cardapio_texto()
        return _ru_horarios()
    if grupo == 'grupo09':
        for padrao, f in DOCUMENTAL:
            if re.search(padrao, p):
                return f()
    return None


def parte_sem_rota(pergunta: str) -> dict | None:
    """Pergunta que o roteador não entendeu, mas que a base de exemplo cobre (ex.: "tô ansioso")."""
    p = normalizar(pergunta)
    for padrao, f in DOCUMENTAL:
        if re.search(padrao, p):
            return f() | {'rotulo': 'Serviços e infraestrutura', 'pergunta': pergunta}
    exemplo = parte_chat('grupo04', pergunta)
    return exemplo | {'rotulo': 'RUmo', 'pergunta': pergunta} if exemplo else None


# ================================================================ visão (Gemini) e textos

def cartaz() -> dict:
    """Leitura de exemplo do cartaz: um evento real da demonstração, daqui a 4 dias."""
    dia = (agora() + timedelta(days=4)).date().isoformat()
    return {'legivel': True, 'titulo': 'Semana de Engenharia de Software: oficina de testes automatizados', 'data': dia,
            'inicio': '14:00', 'fim': '17:00', 'local': 'UED · Lab. de Software e Simulação',
            'link': 'https://www.even3.com.br/semana-software-fcte', 'temas': ['Tecnologia', 'Monitoria'],
            'avisos': ['Leitura de exemplo do modo demonstração: confira cada campo antes de publicar.'], 'demonstracao': True}


def placa(plantas: list[dict]) -> dict:
    """Leitura de exemplo da placa: a sala da próxima aula do estudante fictício (UAC, I6)."""
    from .visao_app import PlacaIA, achar_na_planta
    lido = PlacaIA(legivel=True, textos=['I6'], predio='UAC', sala='I6')
    candidatos = achar_na_planta(lido, plantas)
    return {'lido': lido.textos, 'candidatos': candidatos[:1],
            'confianca': 'alta' if candidatos else 'nenhuma', 'demonstracao': True}


def bandeja(cardapio: list[dict]) -> dict:
    # O estudante da demonstração é vegetariano: na bandeja vai a opção vegetariana, não o prato de carne.
    por = {i.get('categoria'): i['nome'] for i in reversed(cardapio)}
    vistos = [por[c] for c in ('vegetariano', 'arroz', 'feijao', 'salada', 'guarnicao') if c in por][:4]
    if not vistos:
        vistos = [i['nome'] for i in cardapio][:3]
    return {'itens': vistos, 'porcao': 'normal', 'marcas_sugeridas': ['Porção boa'],
            'faltou': [], 'demonstracao': True}


def fila() -> dict:
    return {'nivel': 'curta', 'votos': 7, 'minutos': 6, 'texto': 'Fila andando rápido, segundo 7 pessoas (última há 6 min).', 'demonstracao': True}


RESUMOS = {
    'ru': ('Comida bem temperada e fila rápida depois das 13h; o suco às vezes acaba cedo.',
           [('Comida saborosa', '+'), ('Fila rápida depois das 13h', '+'), ('Suco acaba cedo', '-')]),
    'sala': ('Sala bem iluminada e com ar gelado; projetor ok, mas falta tomada no fundo.',
             [('Ar gelado', '+'), ('Projetor ok', '+'), ('Poucas tomadas no fundo', '-')]),
    'local': ('Lugar tranquilo para estudar fora do horário de almoço; Wi-Fi bom.',
              [('Silencioso', '+'), ('Wi-Fi bom', '+'), ('Cheio no almoço', '~')]),
    'evento': ('Quem foi gostou da organização; chegue cedo porque lota.',
               [('Bem organizado', '+'), ('Lota rápido', '~')]),
    'disciplina': ('Matéria puxada mas bem explicada; listas ajudam muito na prova.',
                   [('Listas ajudam', '+'), ('Carga alta', '-'), ('Monitoria boa', '+')]),
}


def resumo_avaliacoes(alvo_tipo: str) -> dict:
    frase, pontos = RESUMOS.get(alvo_tipo, RESUMOS['local'])
    return {'frase': frase, 'pontos': [{'texto': t, 'sinal': s} for t, s in pontos], 'base': {'comentarios': 14, 'marcas': 38},
            'ia': True, 'demonstracao': True}


def fala_do_dia(dia: dict, nome: str) -> str | None:
    """Fala do guia no cartão "seu dia", montada do próprio resumo (só horas que estão nele)."""
    aulas = dia.get('aulas') or []
    if dia.get('sem_grade'):
        return None
    if dia.get('livre') or not aulas:
        return f'{dia.get("rotulo", "Hoje").capitalize()} você está livre! Que tal conhecer um canto novo do campus?'
    primeira = aulas[0]
    partes = [f'{dia.get("rotulo", "Hoje").capitalize()} são {len(aulas)} aula{"s" if len(aulas) > 1 else ""}, '
              f'a primeira às {primeira["inicio"]}{", na " + primeira["local"] if primeira.get("local") else ""}.']
    buracos = dia.get('buracos') or []
    if buracos:
        b = buracos[0]
        sug = (b.get('sugestoes') or ['dar uma volta'])[0]
        partes.append(f'Entre {b["inicio"]} e {b["fim"]} sobra tempo: dá pra {sug[0].lower() + sug[1:]}.')
    casa = dia.get('casa') or {}
    if casa.get('sair_de_casa'):
        # (11/12) a hora de sair de casa e a volta, pelo fim da última aula
        partes.insert(1, f'Saindo de casa às {casa["sair_de_casa"]} {casa.get("como") or ""}'.rstrip() + ' você chega com folga.')
        partes.append(f'A última termina às {casa["ir_embora"]}: em casa lá pelas {casa["chega_em_casa"]}.')
    clima = dia.get('clima') or {}
    if (clima.get('chuva') or 0) >= 50:
        partes.append('Leva guarda-chuva, que a chance de chuva tá alta.')
    return ' '.join(partes)


def moderar(texto: str, tipo: str) -> dict:
    """Triagem de exemplo: as regras de verdade (moderacao.py) e, no lugar da IA, um verificador simples."""
    from .moderacao import ROTULO_MOTIVO, motivos_por_regras
    motivos = motivos_por_regras(texto, tipo)
    n = normalizar(texto)
    if not motivos and re.search(r'\b(chato|horrivel|pessim[oa]|odeio)\b.*\b(professor|prof|monitor)', n):
        motivos.append('pessoa_identificada')
    if not motivos and re.search(r'\b(vendo|compre|promo[cç]ao|desconto|seguidores)\b', n):
        motivos.append('spam')
    if motivos:
        return {'moderacao': 'pendente', 'motivo': ', '.join(ROTULO_MOTIVO[m] for m in motivos), 'por': 'ia', 'demonstracao': True}
    return {'moderacao': 'publicada', 'motivo': None, 'por': 'ia', 'demonstracao': True}


def grade_importada() -> dict:
    """Comprovante de exemplo lido pela IA: as cinco turmas do estudante fictício."""
    dia = {1: 'seg', 2: 'ter', 3: 'qua', 4: 'qui', 5: 'sex'}
    turmas_ = []
    for c, (turma, dias, ini, fim, sala, predio) in TURMAS_FIXAS.items():
        turmas_.append({'codigoComponente': c, 'nomeComponente': NOME[c], 'turma': turma, 'situacaoOriginal': 'MATRICULADO',
                        'encontros': [{'dia': dia[d], 'inicio': ini, 'fim': fim} for d in dias],
                        'localTextoOriginal': f'FCTE - {sala}', 'locaisDeclarados': [{'textoOriginal': f'FCTE - {sala}', 'situacao': 'ok', 'codigo': sala}],
                        'localizacoes': [], 'pendencias': []})
    return {'grade': {'semestre': '2026.2', 'origem': 'demonstracao', 'turmas': turmas_, 'pendencias': []}}


def obstaculos() -> list[dict]:
    """(11/12) Uma barreira de exemplo para o "No seu caminho" da folha do mapa: o elevador da UED
    em manutenção, relatado anteontem. Só na demonstração; o app de verdade usa a coleta revisada."""
    quando = (agora().date() - timedelta(days=2)).isoformat()
    return [{'id': 'demo-obstaculo-ued', 'tipo': 'elevador parado', 'nome': 'Elevador do hall', 'predio': 'ued', 'andar': 'Térreo',
             'lat': -15.98958, 'lon': -48.04552, 'quando': quando}]


# ---------------------------------------------------------------- trajeto (trajeto.py)
# Endereços e tempos de exemplo para a demonstração sem GOOGLE_MAPS_API_KEY. Não são dados reais.
ENDERECOS_DEMO = [
    ('Setor Leste', 'Gama, Brasília - DF'), ('Setor Oeste', 'Gama, Brasília - DF'), ('Setor Sul', 'Gama, Brasília - DF'),
    ('Setor Central', 'Gama, Brasília - DF'), ('QR 300', 'Santa Maria, Brasília - DF'),
    ('Valparaíso I', 'Valparaíso de Goiás - GO'), ('Quadra 3', 'Novo Gama - GO'), ('Quadra 102', 'Recanto das Emas, Brasília - DF'),
]
# Minutos de porta a porta sem trânsito, a partir do Gama, por meio de transporte.
BASE_DEMO = {'onibus': 38, 'carro': 18, 'carona': 18, 'moto': 15, 'bicicleta': 32, 'a-pe': 75}


def enderecos(q: str) -> list[dict]:
    n = normalizar(q)
    achados = [(nome, regiao) for nome, regiao in ENDERECOS_DEMO if any(p in normalizar(f'{nome} {regiao}') for p in n.split())]
    return [{'id': f'demo:{normalizar(nome).replace(" ", "-")}', 'nome': f'{q.strip().title()}, {nome}' if any(c.isdigit() for c in q) else nome,
             'regiao': regiao} for nome, regiao in (achados or ENDERECOS_DEMO)[:5]]


def tempo_viagem(modo: str, sentido: str, quando: datetime) -> dict:
    """Pico (7h-9h e 17h-19h, hora de Brasília) soma trânsito ao carro e à moto e espera ao ônibus."""
    local = quando.astimezone(ZoneInfo('America/Sao_Paulo')) if quando.tzinfo else quando
    hora = local.hour + (-0.75 if sentido == 'ida' else 0)
    pico = 7 <= hora < 9 or 17 <= hora < 19
    base = BASE_DEMO.get(modo, 30)
    fator = {'onibus': 1.25, 'carro': 1.45, 'carona': 1.45, 'moto': 1.2}.get(modo, 1.0) if pico else 1.0
    return {'minutos': round(base * fator), 'metros': 9800, 'transito': modo in ('carro', 'carona', 'moto')}


def fila_moderacao() -> dict:
    """Fila de exemplo da equipe: o que a checagem automática segurou e por quê."""
    criado = agora().isoformat(timespec='seconds')
    return {'avaliacoes': [
        {'id': '00000000-0000-4000-8000-000000000001', 'alvo_tipo': 'sala', 'alvo_id': 'uac/s9', 'nota': 2,
         'comentario': 'Ar-condicionado quebrado de novo, liga pro 9 9999-0000 que o técnico resolve',
         'moderacao_motivo': 'telefone no texto', 'moderado_por': 'regras', 'criado_em': criado},
        {'id': '00000000-0000-4000-8000-000000000002', 'alvo_tipo': 'disciplina', 'alvo_id': 'FGA0030', 'nota': 3,
         'comentario': 'Matéria puxada, o professor corre demais nas aulas de árvore',
         'moderacao_motivo': 'comentário sobre pessoa', 'moderado_por': 'ia', 'criado_em': criado}],
        'eventos': [
        {'id': '00000000-0000-4000-8000-000000000003', 'titulo': 'Festa open bar na quadra', 'local': 'Quadra do campus',
         'inicio': criado, 'inscricao_url': 'https://exemplo.invalid/festa', 'moderacao_motivo': 'pode não ser do campus',
         'moderado_por': 'ia', 'criado_em': criado}], 'exemplo': True}
