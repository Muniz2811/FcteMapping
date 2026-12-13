"""Roda o banco de perguntas (tests/perguntas_milton.json) contra o Milton de verdade e classifica cada resposta.

Uso: python -m scripts.avaliar_milton [--url http://localhost:8000] [--saida resultado.json] [--local local.json]

`--local` é o JSON que tests/intencao_chat_node.mjs --respostas imprime: o que o app responde sem servidor
(grade, faltas, eventos, sala livre, "seu dia"), com os dados de demonstração. O resto vai a POST /api/chat.

Classes: certa (tem o que a pergunta pede e, quando cabe, o botão), vaga (domínio certo, falta o número ou a
ação), errada (outro assunto) e sem_resposta (não encontrou, "não entendi" ou serviço fora). Perguntas com
`coberto_por` são de outra frente e ficam fora da taxa. O /api/chat aceita 30 perguntas por minuto: o script
espera entre uma e outra.
"""
from __future__ import annotations

import argparse
import json
import re
import time
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

import httpx

RAIZ = Path(__file__).resolve().parents[1]
SEM = re.compile(r'(nao peguei direitinho|nao achei esse lugar|nao encontrei|nao consegui|fora do ar|indisponivel)')
GRUPO_DA_AREA = {'ru': {'grupo04'}, 'fluxo': {'grupo04'}, 'mapa': {'grupo09', 'transporte'}}


def plano(texto: str) -> str:
    base = unicodedata.normalize('NFKD', texto or '').encode('ascii', 'ignore').decode()
    return re.sub(r'\s+', ' ', base.lower())


def classificar(q: dict, partes: list[dict]) -> tuple[str, str]:
    texto = plano('\n'.join(p.get('resposta') or '' for p in partes))
    acoes = plano(' '.join(f"{a.get('rotulo', '')} {a.get('url', '')}" for p in partes for a in p.get('acoes') or []))
    achou = any(p.get('encontrou_base') for p in partes)
    faltam = [r for r in q['precisa'] if not re.search(r, texto)]
    sem_acao = bool(q.get('acao')) and not re.search(q['acao'], acoes)
    if not partes or (not achou and not partes[0].get('escolha')):
        return 'sem_resposta', 'nada encontrado'
    if not faltam and not sem_acao:
        return 'certa', ''
    if SEM.search(texto) and faltam:
        return 'sem_resposta', 'disse que não encontrou'
    grupos = {p.get('grupo') for p in partes}
    esperados = GRUPO_DA_AREA.get(q['area'])
    if q['intencao'].startswith(('grade_', 'eventos_', 'fluxo_libera', 'fluxo_formar', 'misto_ru_aula')):
        esperados = {'assistente'}
    if esperados and not grupos & esperados:
        return 'errada', f"foi para {sorted(g for g in grupos if g)}"
    return 'vaga', ('falta ' + ', '.join(faltam) if faltam else '') + (' sem o botão' if sem_acao else '')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--url', default='http://localhost:8000')
    ap.add_argument('--saida', default=str(RAIZ / 'tests/.milton_resultado.json'))
    ap.add_argument('--local', help='respostas do app sem servidor (tests/intencao_chat_node.mjs --respostas)')
    ap.add_argument('--so', help='só as perguntas cujo id começa assim')
    args = ap.parse_args()
    banco = json.loads((RAIZ / 'tests/perguntas_milton.json').read_text())['perguntas']
    locais = json.loads(Path(args.local).read_text()) if args.local else {}
    resultados = []
    with httpx.Client(timeout=200) as cliente:
        for q in banco:
            if args.so and not q['id'].startswith(args.so):
                continue
            if q.get('coberto_por'):
                resultados.append(q | {'classe': 'outra_frente', 'motivo': q['coberto_por']})
                continue
            local = locais.get(q['id'])
            if local:
                partes, origem = local['partes'], f"app:{local['intencao']}"
            else:
                for tentativa in range(5):
                    r = cliente.post(f'{args.url}/api/chat', json={'mensagem': q['pergunta'], 'contexto': {'curso': 'Engenharia de Software'}})
                    if r.status_code != 429:
                        break
                    time.sleep(15)
                dados = r.json() if r.status_code == 200 else {'partes': []}
                partes, origem = dados.get('partes', []), f"api:{dados.get('roteamento')}"
                time.sleep(2.1)
            classe, motivo = classificar(q, partes)
            resultados.append(q | {'classe': classe, 'motivo': motivo, 'origem': origem,
                                   'grupos': [p.get('grupo') for p in partes],
                                   'resposta': '\n---\n'.join((p.get('resposta') or '')[:600] for p in partes),
                                   'acoes': [a.get('rotulo') for p in partes for a in p.get('acoes') or []]})
            print(f"{q['id']:10} {classe:12} {q['pergunta'][:55]:55} {motivo[:60]}", flush=True)
    Path(args.saida).write_text(json.dumps(resultados, ensure_ascii=False, indent=1))
    por_area: dict[str, Counter] = defaultdict(Counter)
    for r in resultados:
        por_area[r['area']][r['classe']] += 1
    for area, c in por_area.items():
        n = sum(v for k, v in c.items() if k != 'outra_frente')
        print(f"{area:8} certas {c['certa']}/{n} ({100 * c['certa'] / max(n, 1):.0f}%)  " + ' '.join(f'{k}={v}' for k, v in c.items()))


if __name__ == '__main__':
    main()
