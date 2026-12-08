"""Ocupação das salas da FCTE por horário, a partir da oferta pública de turmas do SIGAA.

Entrada: o arquivo curado pelo Grupo 04 (residencia-grupo-4, rag/dados/curados/
oferta_turmas_fcte_2026-2.md), que transcreve a consulta pública de turmas do SIGAA.
Saída: frontend/public/assets/data/oferta-salas.json, usado por "salas livres agora"
(frontend/src/app/salas_livres.ts).

Cada turma traz o código de horário do SIGAA (ex.: 35M12 = terça e quinta, 1º e 2º horários da
manhã), que é a forma exata; o texto por extenso só serve para conferir. Quando uma turma tem
várias salas e vários horários, todas as salas contam como ocupadas em todos os horários dela
(o SIGAA não diz qual sala vale em qual horário): é melhor esconder uma sala livre do que mandar
alguém para uma sala com aula.

Uso: python scripts/oferta_salas.py caminho/oferta_turmas_fcte_2026-2.md
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SAIDA = ROOT / 'frontend' / 'public' / 'assets' / 'data' / 'oferta-salas.json'

# Horários da UnB (início, fim) de cada aula de 55 min, por turno.
SLOTS = {
    'M': ['08:00-08:55', '08:55-09:50', '10:00-10:55', '10:55-11:50', '12:00-12:55'],
    'T': ['12:55-13:50', '14:00-14:55', '14:55-15:50', '16:00-16:55', '16:55-17:50', '18:00-18:55'],
    'N': ['19:00-19:50', '19:50-20:40', '20:50-21:40', '21:40-22:30'],
}
LINHA = re.compile(r'^(\S+) (.+?) — horário das aulas e sala em [\d.]+: (.+?) \(Horário no SIGAA: ([^)]+?)\.?\)$')
CODIGO = re.compile(r'^([2-7]+)([MTN])([1-7]+)$')
PERIODO = re.compile(r'Período letivo das turmas: (\d{2})/(\d{2})/(\d{4}) a (\d{2})/(\d{2})/(\d{4})')
COLETA = re.compile(r'Coletado em (\d{4}-\d{2}-\d{2})')


def minutos(h: str) -> int:
    a, b = h.split(':')
    return int(a) * 60 + int(b)


def encontros(codigo: str) -> list[tuple[int, int, int]]:
    """'35M12' -> [(dia, ini, fim), ...] com dia 1 = segunda (SIGAA: 2 = segunda)."""
    saida = []
    for parte in codigo.split():
        m = CODIGO.match(parte)
        if not m:
            raise ValueError(f'código de horário desconhecido: {parte!r}')
        dias, turno, aulas = m.groups()
        for d in dias:
            for a in aulas:
                ini, fim = SLOTS[turno][int(a) - 1].split('-')
                saida.append((int(d) - 1, minutos(ini), minutos(fim)))
    return saida


def juntar(lista: list[tuple[int, int, int]]) -> list[list[int]]:
    """Aulas seguidas (intervalo de até 10 min) viram um bloco só: [dia, ini, fim]."""
    blocos: list[list[int]] = []
    for d, i, f in sorted(lista):
        if blocos and blocos[-1][0] == d and i - blocos[-1][2] <= 10:
            blocos[-1][2] = max(blocos[-1][2], f)
        else:
            blocos.append([d, i, f])
    return blocos


def salas_da_turma(texto: str) -> list[str]:
    m = re.search(r'\bsalas? ([^;]+)$', texto.strip().rstrip('.'))
    return [s.strip() for s in m.group(1).split(',')] if m else []


def ler(caminho: Path) -> dict:
    texto = caminho.read_text(encoding='utf-8')
    p = PERIODO.search(texto)
    periodo = [f'{p[3]}-{p[2]}-{p[1]}', f'{p[6]}-{p[5]}-{p[4]}'] if p else None
    ocupacao: dict[str, list[tuple[int, int, int]]] = {}
    turmas = ignoradas = 0
    for linha in texto.splitlines():
        m = LINHA.match(linha.strip())
        if not m:
            continue
        _codigo, _nome, descricao, codigos = m.groups()
        partes = re.split(r';\s*(?=turma \d+:)', descricao)
        horarios = [c.strip() for c in codigos.split(',')]
        if len(partes) != len(horarios):
            ignoradas += 1
            continue
        for parte, codigo in zip(partes, horarios):
            turmas += 1
            for sala in salas_da_turma(parte):
                ocupacao.setdefault(sala.upper(), []).extend(encontros(codigo))
    return {
        'fonte': 'Consulta pública de turmas do SIGAA (FCTE, graduação), transcrita pelo Grupo 04',
        'coletado_em': (COLETA.search(texto) or [None, None])[1],
        'periodo': periodo,
        'turmas': turmas,
        'turmas_ignoradas': ignoradas,
        'salas': {s: juntar(v) for s, v in sorted(ocupacao.items())},
    }


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    dados = ler(Path(sys.argv[1]))
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f"{dados['turmas']} turmas, {len(dados['salas'])} salas, {dados['turmas_ignoradas']} ignoradas -> {SAIDA.relative_to(ROOT)}")
