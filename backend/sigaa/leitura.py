"""Leitores das telas do SIGAA usadas na importação.

Adaptados do `sigaa_client` do Followw (MIT, ver LICENSE nesta pasta): `private/classrooms.py`
(turmas e mapa de frequências), `private/profile.py` (curso e entrada), `private/transcript.py`
e `private/documents.py` (histórico), `utils/jsf.py` (postbacks do JSF).

Só sai daqui o que o app usa: curso, semestre de entrada, turmas (código, nome, turma, horário,
sala), datas de falta/presença e códigos aprovados. Nome, matrícula, IRA, notas e foto ficam
de fora: nem são lidos para fora das funções.
"""
from __future__ import annotations

import re
from datetime import date
from io import BytesIO
from urllib.parse import urljoin

from bs4 import BeautifulSoup, Tag

from .cliente import SIGAA, SigaaIndisponivel
from .texto import chave, codigo_horario, limpo, visivel

TURMAS = '/sigaa/portais/discente/turmas.jsf'
PORTAL = '/sigaa/portais/discente/discente.jsf'
TURMA_VIRTUAL = '/sigaa/ava/index.jsf'
VIEWSTATE = 'javax.faces.ViewState'
ID_TURMA = 'frontEndIdTurma'
MENU_DISCENTE = 'menu:form_menu_discente'
ACAO_HISTORICO = 'menu_form_menu_discente_discente_menu:A]#{ portalDiscente.historico }'

_PARAMS = re.compile(r"'([^']+)'\s*:\s*'([^']*)'")
_SEMESTRE = re.compile(r'^\d{4}\.\d$')
_CODIGO = re.compile(r'^[A-Z]{2,4}\d{3,4}$')
_CONTEXTO = re.compile(r'var nomeTurma\s*=\s*"(.*?)";')
_CONTEXTO_CODIGO = re.compile(r'Turma:\s*(?P<codigo>\w+)')
_FALTAS = re.compile(r'(\d+)\s*Falta', re.IGNORECASE)
_DATA = re.compile(r'(\d{2})/(\d{2})/(\d{4})')
_HORARIO = re.compile(r'^([2-7]+)([MTN])([1-7]+)$')

# Horários da UnB, como em scripts/oferta_salas.py: (início, fim) de cada aula, por turno.
SLOTS = {
    'M': ['08:00-08:55', '08:55-09:50', '10:00-10:55', '10:55-11:50', '12:00-12:55'],
    'T': ['12:55-13:50', '14:00-14:55', '14:55-15:50', '16:00-16:55', '16:55-17:50', '18:00-18:55'],
    'N': ['19:00-19:50', '19:50-20:40', '20:50-21:40', '21:40-22:30'],
}
DIAS = {'2': 'seg', '3': 'ter', '4': 'qua', '5': 'qui', '6': 'sex', '7': 'sab'}
# Situações do histórico que contam como "já cursei" no fluxo.
APROVADO = frozenset({'APR', 'APRN', 'CUMP', 'DISP', 'INCORP'})
_LINHA_HISTORICO = re.compile(
    r'(?P<codigo>\b[A-Z]{2,4}\d{3,4}\b).*?\s(?P<sit>APRN|APR|CUMP|DISP|INCORP|REPMF|REPF|REPN|REP|TRANC|CANC|MATR|TRANS)\s*$')
_MATRICULA_PDF = re.compile(r'Matr[íi]cula\s*:\s*(\d+)', re.IGNORECASE)


def _sopa(html: str) -> BeautifulSoup:
    return BeautifulSoup(html, 'html.parser')


# ---------- JSF ----------

def parametros(link: Tag) -> dict[str, str]:
    return dict(_PARAMS.findall(link.get('onclick') or ''))


def viewstate(sopa: BeautifulSoup | Tag) -> str:
    campo = sopa.find('input', attrs={'name': VIEWSTATE})
    if not isinstance(campo, Tag) or not campo.get('value'):
        raise SigaaIndisponivel('ViewState ausente')
    return str(campo['value'])


def postback(form: Tag, params: dict[str, str], estado: str) -> tuple[str, dict[str, str]]:
    nome = form.get('name') or form.get('id')
    if not nome:
        raise SigaaIndisponivel('form sem nome')
    return urljoin(SIGAA, str(form.get('action') or '')), {str(nome): str(nome), **params, VIEWSTATE: estado}


def _campos_do_form(form: Tag) -> dict[str, str]:
    campos: dict[str, str] = {}
    for campo in form.find_all('input'):
        nome, tipo = campo.get('name'), str(campo.get('type') or 'text').lower()
        if not nome or campo.has_attr('disabled') or tipo in {'submit', 'image', 'button', 'reset', 'file'}:
            continue
        if tipo in ('checkbox', 'radio') and campo.get('checked') is None:
            continue
        campos[str(nome)] = str(campo.get('value') or '')
    return campos


# ---------- perfil (portal do discente) ----------

def perfil(html: str) -> dict:
    """Curso, entrada e % integralizado do bloco de perfil. Nome, matrícula, IRA etc. são ignorados."""
    bloco = _sopa(html).select_one('#perfil-docente')
    if bloco is None:
        return {'curso': None, 'entrada': None, 'integralizacao': None, 'formado': False}
    campos: dict[str, str] = {}
    for linha in bloco.select('table tr'):
        celulas = linha.find_all('td', recursive=False)
        if len(celulas) == 2:
            campos[limpo(celulas[0]).rstrip(':').strip().lower()] = limpo(celulas[1])
    curso = (campos.get('curso') or '').partition('/')[0].strip() or None
    entrada = campos.get('entrada') or ''
    pct = re.search(r'(\d{1,3})\s*%\s*Integralizado', limpo(bloco), re.IGNORECASE)
    integralizacao = min(100, int(pct.group(1))) if pct else None
    status = chave(campos.get('status') or campos.get('situação') or campos.get('situacao') or '')
    formado = integralizacao == 100 or any(p in status for p in ('formado', 'concluido', 'graduado', 'egresso'))
    return {'curso': curso[:120] if curso else None, 'entrada': entrada if re.fullmatch(r'\d{4}\.[1-4]', entrada) else None,
            'integralizacao': integralizacao, 'formado': formado}


def periodo_de_hoje(hoje: date | None = None) -> str:
    """Semestre letivo pela data: janeiro a julho = .1, agosto a dezembro = .2."""
    hoje = hoje or date.today()
    return f'{hoje.year}.{1 if hoje.month <= 7 else 2}'


def semestre_do_curso(entrada: str | None, atual: str | None) -> int | None:
    """2023.1 -> 2026.2 = 8º semestre. Períodos de verão (.3/.4) não contam."""
    if not entrada or not atual:
        return None
    (a0, p0), (a1, p1) = (map(int, x.split('.')) for x in (entrada, atual))
    n = (a1 - a0) * 2 + min(p1, 2) - min(p0, 2) + 1
    return n if 1 <= n <= 20 else None


# ---------- turmas ----------

def _linhas_historico(sopa: BeautifulSoup) -> list[tuple[Tag, Tag, str]]:
    tabela = sopa.find('table', class_='listagem')
    if not isinstance(tabela, Tag):
        return []
    linhas, semestre = [], ''
    for linha in tabela.find_all('tr'):
        periodo = linha.find('td', class_='periodo')
        if periodo is not None:
            semestre = limpo(periodo)
            continue
        link = linha.find('a', title='Acessar Turma Virtual')
        if isinstance(link, Tag) and ID_TURMA in parametros(link):
            linhas.append((linha, link, semestre))
    return linhas


def turmas_do_historico(html: str) -> dict[str, dict]:
    """turmas.jsf: todas as turmas, com código, número e horário, por semestre."""
    saida = {}
    for linha, link, semestre in _linhas_historico(_sopa(html)):
        celulas = linha.find_all('td')
        if len(celulas) < 4:
            continue
        codigo, _, nome = limpo(celulas[0]).partition(' - ')
        saida[parametros(link)[ID_TURMA]] = {
            'codigo': codigo.strip(), 'nome': nome.strip() or codigo.strip(), 'turma': limpo(celulas[1]),
            'semestre': semestre, 'horario': codigo_horario(limpo(celulas[3])), 'local': None}
    return saida


def turmas_do_portal(html: str) -> dict[str, dict]:
    """discente.jsf: as turmas do semestre atual, com o local."""
    sopa = _sopa(html)
    ancora = sopa.select_one('form[id^=form_acessarTurmaVirtual]')
    tabela = ancora.find_parent('table') if ancora is not None else None
    if not isinstance(tabela, Tag):
        return {}
    saida, semestre = {}, ''
    for linha in tabela.find_all('tr'):
        celulas = linha.find_all('td')
        if len(celulas) == 1 and _SEMESTRE.match(limpo(celulas[0])):
            semestre = limpo(celulas[0])
            continue
        descricao = linha.find('td', class_='descricao')
        link = descricao.find('a') if isinstance(descricao, Tag) else None
        if not isinstance(link, Tag) or ID_TURMA not in parametros(link):
            continue
        local = limpo(celulas[1]) if len(celulas) > 1 else ''
        saida[parametros(link)[ID_TURMA]] = {
            'codigo': '', 'nome': limpo(link), 'turma': '', 'semestre': semestre,
            'horario': codigo_horario(visivel(celulas[2])) if len(celulas) > 2 else '',
            'local': local or None}
    return saida


def turmas_atuais(historico: dict[str, dict], portal: dict[str, dict]) -> list[dict]:
    """As do portal (semestre atual), completadas pelo histórico (código, turma)."""
    saida = []
    for id_, p in portal.items():
        h = historico.get(id_, {})
        saida.append({'id': id_, 'codigo': h.get('codigo') or p['codigo'], 'nome': h.get('nome') or p['nome'],
                      'turma': h.get('turma') or p['turma'], 'semestre': p['semestre'] or h.get('semestre', ''),
                      'horario': p['horario'] or h.get('horario', ''), 'local': p['local']})
    return saida


def encontros(horario: str) -> list[dict]:
    """`35M12` -> terça e quinta, 08:00–09:50. Aulas seguidas (até 10 min) viram um bloco."""
    aulas = []
    for parte in horario.split():
        m = _HORARIO.match(parte)
        if not m:
            continue
        dias, turno, numeros = m.groups()
        for d in dias:
            for n in numeros:
                if int(n) <= len(SLOTS[turno]):
                    ini, fim = SLOTS[turno][int(n) - 1].split('-')
                    aulas.append((int(d), ini, fim))
    blocos: list[list] = []
    minutos = lambda h: int(h[:2]) * 60 + int(h[3:])   # noqa: E731
    for d, ini, fim in sorted(set(aulas)):
        if blocos and blocos[-1][0] == d and minutos(ini) - minutos(blocos[-1][2]) <= 10:
            blocos[-1][2] = max(blocos[-1][2], fim)
        else:
            blocos.append([d, ini, fim])
    return [{'dia': DIAS[str(d)], 'inicio': i, 'fim': f} for d, i, f in blocos]


def sala(local: str | None) -> str | None:
    """`FCTE - I1` -> `I1`."""
    if not local:
        return None
    unidade, sep, resto = local.partition(' - ')
    return (resto if sep else unidade).strip()[:60] or None


# ---------- frequência (dentro da turma virtual) ----------

def pedido_entrar_na_turma(html_turmas: str, id_turma: str) -> tuple[str, dict[str, str]] | None:
    sopa = _sopa(html_turmas)
    for linha, link, _ in _linhas_historico(sopa):
        if parametros(link).get(ID_TURMA) == id_turma:
            form = link.find_parent('form') or sopa.find('form')
            if isinstance(form, Tag):
                return postback(form, parametros(link), viewstate(sopa))
    return None


def pedido_menu_da_turma(html: str, rotulo: str = 'Frequência') -> tuple[str, dict[str, str]] | None:
    sopa = _sopa(html)
    link = next((a for a in sopa.find_all('a') if limpo(a) == rotulo), None)
    form = sopa.find('form', id='formMenu')
    if not isinstance(link, Tag) or not isinstance(form, Tag):
        return None
    return postback(form, parametros(link), viewstate(sopa))


def turma_da_pagina(html: str) -> str | None:
    m = _CONTEXTO.search(html)
    c = _CONTEXTO_CODIGO.search(m.group(1)) if m else None
    return c.group('codigo') if c else None


def frequencia(html: str) -> dict | None:
    """Datas de falta e de presença. `None`: o docente ainda não lançou nada."""
    conteudo = _sopa(html).find('div', id='conteudo')
    if not isinstance(conteudo, Tag):
        raise SigaaIndisponivel('mapa de frequências não encontrado')
    if 'ainda nao foi lancada' in chave(limpo(conteudo)):
        return None
    tabela = conteudo.find('table', class_='listing')
    if not isinstance(tabela, Tag):
        raise SigaaIndisponivel('mapa de frequências sem tabela')
    faltas, presencas, horas_falta = [], [], 0
    for linha in tabela.find_all('tr'):
        celulas = linha.find_all('td')
        if len(celulas) != 2:
            continue
        d = _DATA.search(limpo(celulas[0]))
        if not d:
            continue
        dia = date(int(d[3]), int(d[2]), int(d[1])).isoformat()
        situacao = limpo(celulas[1])
        n = _FALTAS.search(situacao)
        if n and int(n.group(1)) > 0:
            faltas.append(dia)
            horas_falta += int(n.group(1))
        elif chave(situacao) == 'presente':
            presencas.append(dia)
    return {'faltas': sorted(set(faltas)), 'presencas': sorted(set(presencas)), 'horasFalta': horas_falta}


# ---------- histórico (PDF) ----------

def pedido_historico(html_portal: str) -> tuple[str, dict[str, str]]:
    form = _sopa(html_portal).find('form', id=MENU_DISCENTE)
    if not isinstance(form, Tag):
        raise SigaaIndisponivel('menu do discente não encontrado')
    campos = _campos_do_form(form)
    campos['jscook_action'] = ACAO_HISTORICO
    return urljoin(SIGAA, str(form.get('action') or '')), campos


def historico(pdf: bytes, matricula: str) -> dict[str, list[str]]:
    """Códigos aprovados e matriculados do histórico. Confere que o PDF é da própria matrícula."""
    from pypdf import PdfReader
    if b'%PDF-' not in pdf[:1024]:
        raise SigaaIndisponivel('histórico não veio em PDF')
    try:
        texto = '\n'.join(p.extract_text(extraction_mode='layout') or '' for p in PdfReader(BytesIO(pdf)).pages)
    except Exception:
        raise SigaaIndisponivel('PDF do histórico ilegível') from None
    m = _MATRICULA_PDF.search(texto)
    if m is None or m.group(1) != matricula:
        raise SigaaIndisponivel('histórico de outra matrícula')
    aprovadas, cursando = set(), set()
    for linha in texto.splitlines():
        r = _LINHA_HISTORICO.search(linha.strip())
        if not r or not _CODIGO.match(r['codigo']):
            continue
        if r['sit'] in APROVADO:
            aprovadas.add(r['codigo'])
        elif r['sit'] == 'MATR':
            cursando.add(r['codigo'])
    return {'aprovadas': sorted(aprovadas), 'cursando': sorted(cursando - aprovadas)}
