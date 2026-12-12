"""Movimento de um prédio pelas turmas do SIGAA, para o Milton contar como ele é (assistente.py).

Mesma fonte e mesma conta da ficha do mapa (frontend/src/campus/movimento.ts): turmas da FCTE na
consulta pública do SIGAA (turmas-sigaa.json), com sala, horário e vagas ocupadas. Uma sala do
SIGAA é do prédio quando a planta tem um ambiente com o mesmo nome (na UAC, "I1".."I10" e
"S1".."S10"); o que não casa com a planta fica de fora, sem chute. Os números são de matrícula,
não de quem foi: o texto diz "matriculados" e "cerca de".
"""
from __future__ import annotations

from datetime import date, datetime
import json
from pathlib import Path
import re
import unicodedata
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
CAMINHOS = (ROOT / 'frontend' / 'public' / 'assets' / 'data' / 'turmas-sigaa.json',
            ROOT / 'frontend' / 'dist' / 'assets' / 'data' / 'turmas-sigaa.json')
# Semestre 2026.2 da UnB (o mesmo de movimento.ts).
PERIODO = (date(2026, 8, 10), date(2026, 12, 14))
FUSO = ZoneInfo('America/Sao_Paulo')
_cache: dict = {}


def _chave(nome: str) -> str:
    t = unicodedata.normalize('NFKD', nome or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]', '', t)


def turmas() -> list[dict]:
    for p in CAMINHOS:
        try:
            m = p.stat().st_mtime
        except OSError:
            continue
        if _cache.get('p') != (p, m):
            _cache['p'], _cache['t'] = (p, m), json.loads(p.read_text(encoding='utf-8')).get('turmas') or []
        return _cache['t']
    return []


def _aprox(n: float) -> int:
    return int(round(n / 10) * 10) if n >= 20 else int(round(n))


def resumo_predio(doc: dict, lista: list[dict] | None = None, agora: datetime | None = None) -> dict:
    """O que o Milton conta de um prédio: o que tem nele e como está o movimento.

    {'tipos': {'sala': 27, ...}, 'andares': [...], 'aulas': None | {
        'turmas': n, 'mais_cheia': {'nome', 'turmas', 'alunos'}, 'agora': {'alunos', 'salas'} | None,
        'pico': {'hora', 'alunos'} | None, 'calma': {'hora'} | None}}
    """
    agora = (agora or datetime.now(FUSO)).astimezone(FUSO)
    ambientes = [f['properties'] for f in doc.get('features', []) if (f.get('properties') or {}).get('tipo') == 'ambiente']
    tipos: dict[str, int] = {}
    for a in ambientes:
        tipos[a.get('categoria') or 'outro'] = tipos.get(a.get('categoria') or 'outro', 0) + 1
    nomes = {_chave(a.get('nome') or ''): a.get('nome') for a in ambientes if a.get('nome')}
    out = {'tipos': tipos, 'andares': [a['nome'] for a in doc['properties'].get('andares', [])], 'aulas': None}

    do_predio = []
    for t in turmas() if lista is None else lista:
        salas = [nomes[_chave(s)] for s in t.get('salas') or [] if _chave(s) in nomes]
        if salas:
            do_predio.append((t, salas))
    if not do_predio:
        return out

    por_sala: dict[str, dict] = {}
    for t, salas in do_predio:
        for s in salas:
            x = por_sala.setdefault(s, {'turmas': 0, 'alunos': 0})
            x['turmas'] += 1
            x['alunos'] += t.get('ocupadas') or 0
    nome, mais = max(por_sala.items(), key=lambda kv: (kv[1]['alunos'], kv[1]['turmas']))
    aulas: dict = {'turmas': len(do_predio), 'salas_com_aula': len(por_sala),
                   'mais_cheia': {'nome': nome, 'turmas': mais['turmas'], 'alunos': _aprox(mais['alunos'])},
                   'agora': None, 'pico': None, 'calma': None}

    # Hoje: só no semestre e de segunda a sábado (dia 1 = segunda, como no SIGAA).
    dia = agora.isoweekday()
    if PERIODO[0] <= agora.date() <= PERIODO[1] and dia <= 6:
        def em_aula(minuto: int) -> tuple[int, int]:
            alunos, salas = 0, set()
            for t, ss in do_predio:
                if any(d == dia and ini <= minuto < fim for d, ini, fim in t.get('encontros') or []):
                    alunos += t.get('ocupadas') or 0
                    salas.update(ss)
            return alunos, len(salas)
        m = agora.hour * 60 + agora.minute
        alunos, salas = em_aula(m)
        if alunos:
            aulas['agora'] = {'alunos': _aprox(alunos), 'salas': salas}
        horas = [(h, em_aula(h * 60 + 30)[0]) for h in range(7, 23)]
        com_aula = [x for x in horas if x[1]]
        if com_aula:
            h, n = max(com_aula, key=lambda x: x[1])
            aulas['pico'] = {'hora': h, 'alunos': _aprox(n)}
            # a hora mais calma ainda pela frente, entre 8h e 18h (pra estudar sem fila no corredor)
            futuras = [x for x in horas if 8 <= x[0] <= 18 and x[0] > agora.hour]
            if futuras:
                aulas['calma'] = {'hora': min(futuras, key=lambda x: x[1])[0]}
    out['aulas'] = aulas
    return out


def _n(n: int, um: str, varios: str) -> str:
    return f'{n} {um if n == 1 else varios}'


def texto_predio(nome: str, titulo: str, r: dict) -> str:
    """Resposta do Milton sobre um prédio, em tom de conversa, só com o que os dados dizem."""
    tipos = r['tipos']
    tem = [s for s in (
        _n(tipos['sala'], 'sala de aula', 'salas de aula') if tipos.get('sala') else '',
        _n(tipos['laboratorio'], 'laboratório', 'laboratórios') if tipos.get('laboratorio') else '',
        _n(tipos['banheiro'], 'banheiro', 'banheiros') if tipos.get('banheiro') else '',
        'elevador' if tipos.get('elevador') else '',
        'espaço de convivência' if tipos.get('convivencia') else '',
    ) if s]
    andares = ' e no '.join(r['andares']) if len(r['andares']) <= 2 else ', '.join(r['andares'])
    quem = f'**{nome}**' + (f' ({titulo})' if titulo else '')
    linhas = [f"A {quem} tem {', '.join(tem[:-1]) + ' e ' + tem[-1] if len(tem) > 1 else tem[0]}, espalhados no {andares}."
              if tem else f'A {quem} já está no mapa, mas ainda sem salas desenhadas.']
    a = r.get('aulas')
    if a:
        mc = a['mais_cheia']
        linhas.append(f"A sala mais disputada é a **{mc['nome']}**: {_n(mc['turmas'], 'turma', 'turmas')} na semana, "
                      f"cerca de {mc['alunos']} matriculados passando por lá.")
        if a['agora']:
            linhas.append(f"Agora tem cerca de {a['agora']['alunos']} alunos em aula, em {_n(a['agora']['salas'], 'sala', 'salas')}.")
        elif a['pico']:
            linhas.append('Agora tá tranquila, sem aula rolando.')
        if a['pico']:
            dica = f" Quer estudar com calma? Lá pelas {a['calma']['hora']}h costuma esvaziar." if a.get('calma') and a['calma']['hora'] != a['pico']['hora'] else ''
            linhas.append(f"Hoje o pico é por volta das {a['pico']['hora']}h, com uns {a['pico']['alunos']} alunos.{dica}")
    return ' '.join(linhas)
