"""Resposta em componentes: o LLM principal reorganiza o texto do RAG em peças que o chat desenha.

O RAG devolve prosa ("As disciplinas obrigatórias incluem Cálculo 1 e 2, Algoritmos…"). Aqui ela vira um
esquema que o front monta com o kit: um resumo curto, cards de disciplina, grupos com itens, passos,
números em destaque e uma dica. O LLM só reorganiza; nada novo passa:

- código de disciplina e número têm de estar no texto do RAG;
- nome de disciplina e item de grupo têm de ter todas as palavras no texto do RAG;
- frase livre (resumo, passo, dica, texto de grupo) precisa de 70% das palavras no texto e nenhum número novo.

Peça que não passa é jogada fora; sem peça nenhuma, fica o texto do RAG. Sem LLM (ou se ele falhar), um leitor
fixo ainda tira os cards de disciplina do texto ("Cálculo 1 (MAT0025)").
"""
from __future__ import annotations

import asyncio
import json
import logging
import re
import unicodedata

from . import persona

log = logging.getLogger('coleta.componentes')

PRAZO_S = 20
PAPEIS = {'alvo', 'requisito', 'alternativa', 'libera', 'correquisito', ''}

DIAGRAMADOR = persona.VOZ + """
Você transforma a resposta de um assistente do campus em componentes de tela, sem mudar o conteúdo.
Use SOMENTE o que está na RESPOSTA. Não acrescente nome, código, número, prazo ou regra.
Devolva SOMENTE um JSON:
{"resumo": "uma frase completa e direta que responde à pergunta, com o sujeito (ex.: \"O trancamento geral automático vai até 12/11/2026.\"), até 25 palavras",
 "blocos": [ ... ]}
O resumo não enumera o que vai nos blocos (diga "Estas são as obrigatórias:", não a lista de nomes).
Blocos possíveis (use só os que ajudam; nenhum bloco repete o resumo):
- {"tipo": "disciplinas", "titulo": "rótulo curto", "itens": [{"nome": "Cálculo 2", "codigo": "MAT0026", "papel": "alvo|requisito|alternativa|libera|correquisito|"}]}
  para disciplinas citadas; "codigo" só se estiver na resposta; "alternativa" quando basta uma delas (OU).
- {"tipo": "grupos", "itens": [{"titulo": "Obrigatórias", "texto": "frase curta opcional", "itens": ["Cálculo 1", "Cálculo 2"]}]}
  para categorias com itens.
- {"tipo": "passos", "itens": ["primeiro passo", "segundo passo"]} para procedimentos.
- {"tipo": "destaques", "itens": [{"rotulo": "Trancamento geral", "valor": "12/11/2026"}]} para 2 a 4 números, datas ou prazos
  que se comparam; um número só fica no resumo.
- {"tipo": "dica", "texto": "uma frase"} para uma orientação final (onde confirmar, a quem procurar).
Escreva em português, frases curtas, sem markdown, sem [n], sem citar "documentos" ou "trechos"."""

_CODIGO = re.compile(r'\b[A-Z]{3}\d{4}\b')
_NUMERO = re.compile(r'\d+(?:[.,/]\d+)*')
_PALAVRA = re.compile(r'[a-z0-9]+')
_VAZIAS = set('a o as os de da do das dos e em no na nos nas um uma para por com que se ao ou sua seu voce pode '
              'deve ser sao tem ha mais como quando onde qual quais isso esse essa este esta pelo pela'.split())


def _norm(texto: str) -> str:
    sem = unicodedata.normalize('NFKD', texto or '').encode('ascii', 'ignore').decode()
    return sem.lower()


def _palavras(texto: str) -> list[str]:
    return [p for p in _PALAVRA.findall(_norm(texto)) if p not in _VAZIAS and len(p) > 1]


def _radical(palavra: str) -> str:
    # "Acesse"/"acessar", "Solicite"/"solicitar": frase reorganizada muda a conjugação, não a palavra
    return palavra[:5] if len(palavra) >= 5 else palavra


_NUM_E_PALAVRA = re.compile(r'(\d+(?:[.,/]\d+)*)\s*%?\s*(?:\(\w+\)\s*)?([a-z]+)')


def pares_de_numero(texto: str) -> set[tuple[str, str]]:
    """("3", "vezes") de "reprovado 3 vezes": o número com a palavra que o segue. "3 disciplinas" no lugar de
    "3 vezes" tem os mesmos números e as mesmas palavras, mas diz outra coisa."""
    return {(n, _radical(p)) for n, p in _NUM_E_PALAVRA.findall(_norm(texto))}


def _numeros(texto: str) -> set[str]:
    return set(_NUMERO.findall(texto or ''))


class _Base:
    """O texto do RAG, pronto para conferir se uma peça saiu dele."""

    def __init__(self, texto: str):
        self.texto = texto
        self.palavras = set(_palavras(texto))
        self.radicais = {_radical(p) for p in self.palavras}
        self.numeros = _numeros(texto)
        self.codigos = set(_CODIGO.findall(texto))
        self.pares = pares_de_numero(texto)

    def nome(self, nome: str) -> bool:
        ps = _palavras(nome)
        return (bool(ps) and all(p in self.palavras for p in ps) and _numeros(nome) <= self.numeros
                and pares_de_numero(nome) <= self.pares)

    def frase(self, frase: str) -> bool:
        ps = _palavras(frase)
        if (not ps or not _numeros(frase) <= self.numeros or not set(_CODIGO.findall(frase)) <= self.codigos
                or not pares_de_numero(frase) <= self.pares):
            return False
        return sum(_radical(p) in self.radicais for p in ps) / len(ps) >= 0.7


def _txt(valor, limite: int = 240) -> str:
    return re.sub(r'\s*\[\d{1,2}\]', '', str(valor or '')).replace('**', '').strip()[:limite]


def conferir(dados: dict, texto: str) -> dict | None:
    """Mantém só as peças que saíram do texto do RAG. None quando não sobra peça que valha a troca."""
    base = _Base(texto)
    resumo = _txt(dados.get('resumo'), 300)
    blocos = []
    for b in dados.get('blocos') or []:
        if not isinstance(b, dict):
            continue
        tipo = b.get('tipo')
        if tipo == 'disciplinas':
            itens, vistos = [], set()
            for d in b.get('itens') or []:
                if not isinstance(d, dict):
                    continue
                nome, codigo = _txt(d.get('nome'), 90), _txt(d.get('codigo'), 10).upper()
                if not base.nome(nome) or (codigo and codigo not in base.codigos) or (nome, codigo) in vistos:
                    continue
                vistos.add((nome, codigo))
                papel = d.get('papel') if d.get('papel') in PAPEIS else ''
                itens.append({'nome': nome, 'codigo': codigo, 'papel': papel})
            if itens:
                titulo = _txt(b.get('titulo'), 60)
                blocos.append({'tipo': 'disciplinas', 'titulo': titulo if titulo and base.frase(titulo) else '', 'itens': itens})
        elif tipo == 'grupos':
            grupos = []
            for g in b.get('itens') or []:
                if not isinstance(g, dict):
                    continue
                titulo = _txt(g.get('titulo'), 60)
                itens = [i for i in (_txt(x, 90) for x in g.get('itens') or []) if base.nome(i)]
                frase = _txt(g.get('texto'))
                frase = frase if frase and base.frase(frase) else ''
                if titulo and base.nome(titulo) and (itens or frase):
                    grupos.append({'titulo': titulo, 'texto': frase, 'itens': itens})
            if grupos:
                blocos.append({'tipo': 'grupos', 'itens': grupos})
        elif tipo == 'passos':
            passos = [p for p in (_txt(x) for x in b.get('itens') or []) if base.frase(p)]
            if len(passos) >= 2:
                blocos.append({'tipo': 'passos', 'itens': passos})
        elif tipo == 'destaques':
            itens = []
            for d in (b.get('itens') or [])[:4]:
                if not isinstance(d, dict):
                    continue
                rotulo, valor = _txt(d.get('rotulo'), 40), _txt(d.get('valor'), 40)
                if rotulo and valor and len(valor) <= 18 and _numeros(valor) and _numeros(valor) <= base.numeros and base.frase(rotulo + ' ' + valor):
                    itens.append({'rotulo': rotulo, 'valor': valor})
            if itens:
                blocos.append({'tipo': 'destaques', 'itens': itens})
        elif tipo == 'dica':
            dica = _txt(b.get('texto'))
            if dica and base.frase(dica):
                blocos.append({'tipo': 'dica', 'texto': dica})
    resumo = resumo if resumo and base.frase(resumo) else ''
    passos = ' '.join(' '.join(b['itens']) for b in blocos if b['tipo'] == 'passos')
    if resumo and passos:  # resumo que só repete os passos sai
        ps, rad = _palavras(resumo), {_radical(p) for p in _palavras(passos)}
        if sum(_radical(p) in rad for p in ps) / len(ps) >= 0.6:
            resumo = ''
    if not blocos:
        return None  # só um resumo não paga a troca: fica o texto inteiro do RAG
    # O LLM resume e às vezes larga parte do conteúdo ("sem impacto no IRA", "até dois semestres"): frase do RAG
    # que as peças não cobrem volta inteira, do jeito que o RAG escreveu.
    faltam = frases_de_fora(texto, resumo, blocos)
    if faltam:
        fim = len(blocos) - (blocos[-1]['tipo'] == 'dica')
        blocos.insert(fim, {'tipo': 'texto', 'itens': faltam})
    if base.codigos and not any(b['tipo'] == 'disciplinas' for b in blocos):
        lidas = disciplinas_do_texto(texto)
        if lidas:
            blocos.insert(0, lidas['blocos'][0])
    return {'resumo': resumo, 'blocos': blocos, 'origem': 'llm'}


def _textos(blocos: list[dict]) -> str:
    return json.dumps(blocos, ensure_ascii=False)


def frases_de_fora(texto: str, resumo: str, blocos: list[dict]) -> list[str]:
    cobertos = {_radical(p) for p in _palavras(resumo + ' ' + _textos(blocos))}
    limpo = re.sub(r'\s*\[\d{1,2}\]', '', texto).replace('**', '')
    faltam = []
    for frase in re.split(r'(?<=[.!?])\s+|\n+', limpo):
        ps = [p for p in _palavras(frase) if len(p) > 3]
        if ps and sum(_radical(p) in cobertos for p in ps) / len(ps) < 0.35:
            faltam.append(frase.strip())
    return faltam


# ---------------------------------------------------------------- leitor fixo de disciplinas (sem LLM)

_MENCAO = re.compile(r'([^()\n]{2,120}?)\s*(?:\([A-Z]{2,8}\)\s*)?\(([A-Z]{3}\d{4})\)')
_LIGA = {'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'a', 'à', 'para'}
_NAO_NOME = {'para', 'antes', 'sim', 'não', 'nao', 'é', 'o', 'a', 'em', 'ou', 'e', 'também', 'tambem', 'depois',
             'cursar', 'você', 'voce', 'já', 'ja', 'as', 'os', 'pré-requisito', 'pre-requisito'}
_ALVO_ANTES = re.compile(r'(?:para\s+cursar|pr[eé]-?requisitos?\s+(?:\w+\s+)?(?:de|da|do|para)|requisitos?\s+(?:de|da|do)|antes\s+de\s+cursar)\s*$', re.I)
_LIBERA = re.compile(r'(?:[eé]\s+pr[eé]-?requisito\s+(?:de|da|do|para)|libera|destrava)', re.I)


def _nome_da_mencao(antes: str) -> str:
    """"Para cursar Requisitos de Software" → "Requisitos de Software": a sequência final de palavras com
    maiúscula (e números, e os "de/da/e" entre elas)."""
    palavras = re.split(r'\s+', re.split(r'[:;,.()]', antes)[-1].strip())
    nome: list[str] = []
    for p in reversed(palavras):
        if not p:
            continue
        if p[0].isupper() or re.fullmatch(r'\d+|[IVX]{1,4}', p):
            nome.insert(0, p)
        elif p.lower() in _LIGA and nome:
            nome.insert(0, p)
        else:
            break
    while nome and (nome[0].lower() in _LIGA or nome[0].lower() in _NAO_NOME):
        nome.pop(0)
    return ' '.join(nome)


def disciplinas_do_texto(texto: str) -> dict | None:
    limpo = re.sub(r'\s*\[\d{1,2}\]', '', texto or '').replace('**', '')
    itens, vistos = [], {}
    for m in _MENCAO.finditer(limpo):
        nome, codigo = _nome_da_mencao(m.group(1)), m.group(2)
        if not nome:
            continue
        if codigo in vistos:
            continue
        vistos[codigo] = len(itens)
        antes = limpo[:m.start()] + m.group(1).rstrip().rsplit(nome, 1)[0]
        itens.append({'nome': nome, 'codigo': codigo, 'papel': '', 'antes': antes, 'inicio': m.start(), 'fim': m.end()})
    if not itens:
        return None
    titulo = ''
    primeira = itens[0]
    if len(itens) > 1 and _ALVO_ANTES.search(primeira['antes'].rstrip()):
        primeira['papel'] = 'alvo'
        resto = limpo[primeira['fim']:]
        alternativa = bool(re.search(r'\bou\b|\bOU\b', resto))
        for d in itens[1:]:
            d['papel'] = 'alternativa' if alternativa else 'requisito'
        titulo = 'Basta ter cursado uma destas' if alternativa else 'Pré-requisitos'
    elif len(itens) > 1 and _LIBERA.search(itens[1]['antes'][primeira['fim']:]):
        primeira['papel'] = 'requisito'
        for d in itens[1:]:
            d['papel'] = 'libera'
        titulo = 'Libera'
    for d in itens:
        d.pop('inicio'), d.pop('fim'), d.pop('antes')
    return {'resumo': '', 'blocos': [{'tipo': 'disciplinas', 'titulo': titulo, 'itens': itens}], 'origem': 'leitor'}


# ---------------------------------------------------------------- chamada

JA_EM_FORMA = {'ru_precos', 'ru_funcionamento', 'mapa'}


def vale_diagramar(parte: dict) -> bool:
    """Resposta de RAG com conteúdo: as que já saem em forma (preço, horário, mapa, escolha) ficam como estão."""
    texto = parte.get('resposta') or ''
    return (parte.get('grupo') in ('grupo04', 'grupo09') and parte.get('status') in (None, 'answered')
            and parte.get('encontrou_base') is not False and parte.get('dominio') not in JA_EM_FORMA
            and not parte.get('escolha') and len(texto) >= 60)


def lista_de_lugares(ambientes: list[dict]) -> dict:
    """Ambientes achados no mapa (assistente.buscar_no_mapa) como a lista de cartões do chat, todos de uma vez:
    o chat mostra os primeiros e filtra o resto. Sem resumo: a fala do Milton já diz quantos são."""
    itens = [{'nome': a['nome'], 'onde': ' · '.join(x for x in (a['predio'], a['andar'], a['id']) if x and x != a['nome']),
              'href': f"/#{a['predio_id']}/{a['id']}", 'categoria': a.get('categoria') or ''} for a in ambientes]
    return {'resumo': '', 'blocos': [{'tipo': 'lugares', 'itens': itens}], 'origem': 'mapa'}


def lugares_da_navegacao(parte: dict) -> dict | None:
    """O grupo 09 lista ambientes do mapa ("Encontrei **1** ambientes no inventário curado"): os ambientes
    vêm em `navegacao.locais`, e cada um vira um card que abre o mapa na sala."""
    nav = parte.get('navegacao') or {}
    locais = nav.get('locais') or []
    if nav.get('operacao') != 'listar' or not locais:
        return None
    itens = []
    for l in locais[:80]:
        nome = str(l.get('nome') or l.get('ambiente_id') or '').strip()
        if not nome:
            continue
        onde = ' · '.join(str(x) for x in (l.get('predio'), l.get('andar_nome'), l.get('ambiente_id')) if x and x != nome)
        predio, sala = l.get('predio_id'), l.get('ambiente_id')
        itens.append({'nome': nome, 'onde': onde, 'href': f'/#{predio}/{sala}' if predio and sala else (f'/#{predio}' if predio else ''),
                      **({'categoria': l['categoria']} if l.get('categoria') else {})})
    if not itens:
        return None
    n = len(locais)
    # a fala do Milton já apresenta ("Achei isso pra você"): a contagem só aparece quando a lista foi cortada
    resumo = f'São {n} lugares; estes são os {len(itens)} primeiros.' if n > len(itens) else ''
    return {'resumo': resumo, 'blocos': [{'tipo': 'lugares', 'itens': itens}], 'origem': 'mapa'}


async def diagramar(llm, pergunta: str, parte: dict) -> dict:
    """Devolve a parte com `componentes`, quando der. Qualquer falha deixa a parte como veio."""
    lugares = lugares_da_navegacao(parte)
    if lugares:
        return parte | {'componentes': lugares}
    if not vale_diagramar(parte):
        return parte
    texto = parte.get('resposta') or ''
    componentes = None
    if llm and llm.ativo:
        try:
            bruto = await asyncio.wait_for(llm.completar(
                [{'role': 'system', 'content': DIAGRAMADOR},
                 {'role': 'user', 'content': f'Pergunta: {pergunta}\n\nRESPOSTA:\n{texto[:5000]}'}], 700), PRAZO_S)
            achado = re.search(r'\{.*\}', bruto, re.S)
            dados = json.loads(achado.group(0)) if achado else None
            componentes = conferir(dados, texto) if isinstance(dados, dict) else None
        except Exception as exc:  # LLM fora ou JSON torto: tenta o leitor fixo
            log.info('Componentes sem LLM: %s', type(exc).__name__)
    componentes = componentes or disciplinas_do_texto(texto)
    return parte | {'componentes': componentes} if componentes else parte
