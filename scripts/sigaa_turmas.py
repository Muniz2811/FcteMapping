"""Turmas da FCTE na consulta pública do SIGAA, com vagas ocupadas, docente, horário e sala.

Fonte: https://sigaa.unb.br/sigaa/public/turmas/listar.jsf (graduação, unidade 673, FCTE).
Saída: frontend/public/assets/data/turmas-sigaa.json, usado pelo "movimento" do mapa
(frontend/src/campus/movimento.ts): quantas pessoas devem estar num prédio ou numa sala agora,
que aula é e quem dá.

O formulário é JSF e só aceita a busca numa sessão aberta pela página inicial (sem ela, o SIGAA
devolve para a home): o script abre a home, depois o formulário, e manda a busca uma vez.
É a mesma consulta que qualquer pessoa faz no navegador; rode uma vez por dia, no máximo.

Turma em mais de uma sala ("FCTE - S2/I9"): o SIGAA não diz qual sala vale em qual dia, então a
turma fica com as duas salas e o app diz isso ("84 alunos, entre S2 e I9") em vez de inventar a
divisão; no prédio ela conta uma vez só.

Uso: python scripts/sigaa_turmas.py [ano] [periodo]
"""
from datetime import date
import html
import http.cookiejar
import json
from pathlib import Path
import re
import sys
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
SAIDA = ROOT / 'frontend' / 'public' / 'assets' / 'data' / 'turmas-sigaa.json'
BASE = 'https://sigaa.unb.br/sigaa/public'
FORM = f'{BASE}/turmas/listar.jsf'
UNIDADE_FCTE = '673'   # CAMPUS UNB GAMA: FACULDADE DE CIÊNCIAS E TECNOLOGIAS EM ENGENHARIA
CABECALHOS = {'User-Agent': 'Mozilla/5.0 (compatible; Kampi/1.0; mapa do campus FCTE)', 'Accept-Language': 'pt-BR,pt;q=0.9'}

# Horários da UnB (início, fim) de cada aula, por turno (o mesmo de scripts/oferta_salas.py).
SLOTS = {
    'M': ['08:00-08:55', '08:55-09:50', '10:00-10:55', '10:55-11:50', '12:00-12:55'],
    'T': ['12:55-13:50', '14:00-14:55', '14:55-15:50', '16:00-16:55', '16:55-17:50', '18:00-18:55'],
    'N': ['19:00-19:50', '19:50-20:40', '20:50-21:40', '21:40-22:30'],
}


def minutos(h: str) -> int:
    a, b = h.split(':')
    return int(a) * 60 + int(b)


def encontros(codigo: str) -> list[list[int]]:
    """'24T23 35M12' -> [[dia, ini, fim], ...] com dia 1 = segunda (SIGAA: 2 = segunda); aulas seguidas viram um bloco."""
    lista = []
    for parte in codigo.split():
        m = re.fullmatch(r'([2-7]+)([MTN])([1-7]+)', parte)
        if not m:
            continue
        for d in m[1]:
            for a in m[3]:
                if int(a) <= len(SLOTS[m[2]]):
                    ini, fim = SLOTS[m[2]][int(a) - 1].split('-')
                    lista.append((int(d) - 1, minutos(ini), minutos(fim)))
    blocos: list[list[int]] = []
    for d, i, f in sorted(lista):
        if blocos and blocos[-1][0] == d and i - blocos[-1][2] <= 10:
            blocos[-1][2] = max(blocos[-1][2], f)
        else:
            blocos.append([d, i, f])
    return blocos


def texto(fragmento: str) -> str:
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', fragmento))).strip()


DIAS = {'segunda': 1, 'terca': 2, 'terça': 2, 'quarta': 3, 'quinta': 4, 'sexta': 5, 'sabado': 6, 'sábado': 6}


def salas(local: str) -> tuple[list[str], dict[str, list[int]]]:
    """'FCTE - S2/I9' -> ['S2', 'I9']. 'LDS(segunda)/I1(sexta)' diz o dia de cada sala; outras notas
    entre parênteses ('S10 (120 Vagas)') e o 'Salas ' da frente saem."""
    nomes, dias = [], {}
    for parte in re.sub(r'^FCTE\s*-\s*', '', local, flags=re.I).split('/'):
        dia = None
        for nota in re.findall(r'\(([^)]*)\)', parte):
            dia = DIAS.get(nota.strip().lower(), dia)
        nome = re.sub(r'^Salas?\s+(?=[IS]\d)', '', re.sub(r'\s*\([^)]*\)', '', parte)).strip()
        if not nome:
            continue
        if nome not in nomes:
            nomes.append(nome)
        if dia:
            dias.setdefault(nome, []).append(dia)
    return nomes, dias


def ler_tabela(pagina: str) -> list[dict]:
    corpo = pagina[pagina.find('class="listagem"'):]
    turmas, disciplina = [], {'codigo': '', 'nome': ''}
    for classe, linha in re.findall(r'<tr\s+class="(agrupador|linhaPar|linhaImpar)"\s*>(.*?)</tr>', corpo, re.S):
        if classe == 'agrupador':
            m = re.search(r'class="tituloDisciplina">([^<]+)<', linha)
            cod, _, nome = texto(m[1]).partition(' - ') if m else ('', '', '')
            disciplina = {'codigo': cod.strip(), 'nome': nome.strip()}
            continue
        # o horário traz um balão de ajuda (div popUp) com o texto por extenso: fica fora
        linha = re.sub(r'<span style="position: absolute;">.*?</span>', '', linha, flags=re.S)
        cel = re.findall(r'<td[^>]*>(.*?)</td>', linha, re.S)
        if len(cel) < 8:
            continue
        docentes = [re.sub(r'\s*\(\d+h\)$', '', texto(d)) for d in re.split(r'<br\s*/?>', cel[2]) if texto(d)]
        horario = re.sub(r'\(.*?\)', '', texto(cel[3])).strip()
        turmas.append({**disciplina, 'turma': texto(cel[0]), 'docentes': docentes, 'horario': horario,
                       'encontros': encontros(horario), 'vagas': int(texto(cel[5]) or 0),
                       'ocupadas': int(texto(cel[6]) or 0), 'salas': salas(texto(cel[7]))[0],
                       **({'dias_da_sala': salas(texto(cel[7]))[1]} if salas(texto(cel[7]))[1] else {})})
    return turmas


def buscar(ano: str, periodo: str) -> list[dict]:
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    abrir = lambda url, dados=None, extra=None: op.open(urllib.request.Request(url, data=dados, headers=CABECALHOS | (extra or {})), timeout=180)
    abrir(f'{BASE}/home.jsf').read()   # abre a sessão (sem ela a busca volta para a home)
    form = abrir(FORM).read().decode('iso-8859-1')
    vs = re.search(r'name="javax.faces.ViewState"[^>]*value="([^"]*)"', form)[1]
    botao = re.search(r'<input type="submit" name="([^"]+)" value="Buscar"', form)[1]
    dados = urllib.parse.urlencode([
        ('formTurma', 'formTurma'), ('formTurma:inputNivel', 'G'), ('formTurma:inputDepto', UNIDADE_FCTE),
        ('formTurma:inputAno', ano), ('formTurma:inputPeriodo', periodo), (botao, 'Buscar'), ('javax.faces.ViewState', vs),
    ]).encode()
    resposta = abrir(FORM, dados, {'Referer': FORM, 'Content-Type': 'application/x-www-form-urlencoded'})
    pagina = resposta.read().decode('iso-8859-1')
    turmas = ler_tabela(pagina)
    if not turmas:
        raise SystemExit(f'A busca não trouxe turmas (voltou em {resposta.geturl()}); o formulário do SIGAA mudou?')
    return turmas


def main() -> None:
    hoje = date.today()
    ano = sys.argv[1] if len(sys.argv) > 1 else str(hoje.year)
    periodo = sys.argv[2] if len(sys.argv) > 2 else ('2' if hoje.month >= 7 else '1')
    turmas = buscar(ano, periodo)
    SAIDA.write_text(json.dumps({
        'fonte': 'Consulta pública de turmas do SIGAA (sigaa.unb.br/sigaa/public/turmas/listar.jsf), FCTE, graduação',
        'coletado_em': hoje.isoformat(), 'ano': int(ano), 'periodo': int(periodo), 'turmas': turmas,
    }, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{len(turmas)} turmas, {sum(t["ocupadas"] for t in turmas)} vagas ocupadas -> {SAIDA.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
