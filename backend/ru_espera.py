"""Tempo de espera do RU: uma simulação da fila, minuto a minuto, desde a abertura da refeição.

Quem chega na fila vem de três fontes:
- o SIGAA: quem sai de aula perto da refeição (matriculados x a fração que costuma ir ao RU),
  chegando de 3 a 12 minutos depois do fim da aula;
- o app: quem está com o app aberto e perto do RU manda só "chegando em N min" ou "no RU".
  A conta é feita no aparelho; aqui não chega coordenada nenhuma, só esse estado, com um
  código sorteado no aparelho (troca todo dia) para não contar a mesma pessoa duas vezes.
  Cada aviso some sozinho em 20 minutos e nada disso é gravado em disco;
- os votos "Fila rápida/longa" das avaliações: quando existe voto recente, a fila simulada
  é acertada para o que a galera viu naquela hora.

A fila anda SERVICO_POR_MIN pessoas por minuto. É estimativa: os números saem daqui e o app
sempre mostra "estimativa".
"""
from __future__ import annotations

import math
import time
from datetime import date, datetime, timedelta
from typing import Literal

from fastapi import FastAPI, Query, Request
from pydantic import BaseModel, Field

from . import demo, movimento
from .ru import FUSO, carregar_unidade, refeicao_da_vez
from .ru_ia import JANELA_FILA_MIN

PASSO_SERIE = 15                                      # minutos de cada barra do gráfico da refeição
SERVICO_POR_MIN = 8                                   # pessoas servidas por minuto (a calibrar com os votos)
FRACAO_RU = {'desjejum': 0.08, 'almoco': 0.35, 'jantar': 0.2}
FILA_DO_VOTO = {'curta': 12, 'dividida': 40, 'longa': 90}
PESO_APP = 1                                          # cada aviso do app vale uma pessoa a mais na conta
VALIDADE_S = 20 * 60
MAX_PRESENCAS = 5000


class Presenca(BaseModel):
    codigo: str = Field(pattern=r'^[a-f0-9]{16,40}$')
    estado: Literal['chegando', 'no_ru', 'saiu']
    em_min: int = Field(0, ge=0, le=30)


def chegadas_sigaa(turmas: list[dict], dia: date, inicio: int, fim: int, refeicao: str) -> dict[int, float]:
    """Minuto do dia -> pessoas que chegam ao RU vindas de aula (espalhadas de 3 a 12 min depois)."""
    if not (movimento.PERIODO[0] <= dia <= movimento.PERIODO[1]):
        return {}
    wd = dia.isoweekday()
    fracao = FRACAO_RU.get(refeicao, 0.2)
    saida: dict[int, float] = {}
    for t in turmas:
        alunos = t.get('ocupadas') or 0
        for d, _ini, fim_aula in t.get('encontros') or []:
            if d != wd or not (inicio - 15 <= fim_aula <= fim - 10):
                continue
            por_min = alunos * fracao / 10
            for m in range(fim_aula + 3, fim_aula + 13):
                saida[m] = saida.get(m, 0) + por_min
    return saida


def simular(inicio: int, fim: int, agora: int, chegadas: dict[int, float], app: list[tuple[str, int]],
            voto: tuple[str, int] | None, servico: float = SERVICO_POR_MIN, consultar: int | None = None) -> dict:
    """Simula a fila de `inicio` até 30 min depois de `agora` e devolve a espera agora e a previsão."""
    extra: dict[int, float] = {}
    no_ru = 0
    for estado, em in app:
        if estado == 'chegando':
            extra[agora + em] = extra.get(agora + em, 0) + PESO_APP
        elif estado == 'no_ru':
            no_ru += 1
    fila = 0.0
    por_min: dict[int, float] = {}
    voto_min = agora - voto[1] if voto else None
    for m in range(inicio, max(fim, max(agora, inicio) + max(31, (consultar or 0) + 1))):
        if m < fim:
            fila += chegadas.get(m, 0) + extra.get(m, 0)
        if voto_min is not None and m == voto_min:
            fila = float(FILA_DO_VOTO.get(voto[0], fila))
        if m == agora and no_ru:
            fila = max(fila, no_ru * PESO_APP * 0.5)      # metade de quem está lá costuma estar na fila
        fila = max(0.0, fila - servico)
        por_min[m] = fila
    espera = lambda m: int(math.ceil(por_min.get(m, 0) / servico)) if m < fim else None
    previsao = [{'daqui': d, 'hora': f'{(agora + d) // 60:02d}:{(agora + d) % 60:02d}', 'espera': espera(agora + d)}
                for d in range(0, 31, 5) if agora + d < fim]
    abertos = [m for m in por_min if inicio <= m < fim]
    pico = max(abertos, key=lambda m: por_min[m], default=None)
    # a refeição inteira em faixas de 15 min (o maior tempo de cada faixa): os horários de mais gente
    serie = [{'hora': f'{m // 60:02d}:{m % 60:02d}', 'inicio': m - inicio,
              'espera': int(math.ceil(max(por_min.get(x, 0) for x in range(m, min(fim, m + PASSO_SERIE))) / servico))}
             for m in range(inicio, fim, PASSO_SERIE)]
    return {'serie': serie, 'espera': espera(agora) if inicio <= agora < fim else None, 'pessoas': int(round(por_min.get(agora, 0))),
            'previsao': previsao,
            'pico': {'hora': f'{pico // 60:02d}:{pico % 60:02d}', 'espera': espera(pico)} if pico is not None else None,
            **({'espera_em': espera(agora + consultar)} if consultar is not None else {})}


def registrar(app: FastAPI, settings, throttle, banco):
    unidade = carregar_unidade(settings.ru_config_path)
    presencas: dict[str, tuple[str, int, float, float]] = {}   # código -> (estado, em_min, quando, expira)

    def vivas(agora_s: float) -> list[tuple[str, int]]:
        for k in [k for k, v in presencas.items() if v[3] < agora_s]:
            presencas.pop(k, None)
        # "chegando em N" vira "chegando em N - minutos que já passaram"
        return [(e, max(0, em - int((agora_s - q) // 60))) for e, em, q, _ in presencas.values()]

    @app.post('/api/ru/presenca', status_code=204)
    async def presenca(request: Request, p: Presenca):
        throttle(request, 'ru_espera')
        agora_s = time.time()
        if p.estado == 'saiu':
            presencas.pop(p.codigo, None)
            return
        if len(presencas) >= MAX_PRESENCAS and p.codigo not in presencas:
            vivas(agora_s)
            if len(presencas) >= MAX_PRESENCAS:
                return
        presencas[p.codigo] = (p.estado, p.em_min, agora_s, agora_s + VALIDADE_S)

    @app.get('/api/ru/espera')
    async def espera(request: Request, chego_em: int | None = Query(None, ge=0, le=120),
                     refeicao: str | None = Query(None, pattern=r'^(desjejum|almoco|jantar)$')):
        throttle(request, 'ru_espera')
        agora = datetime.now(FUSO)
        exemplo = demo.eh_demo(request)
        pedida = next((x for x in unidade.refeicoes if x.id == refeicao), None)
        if exemplo:   # na demonstração, sempre segunda-feira, 65 min depois de abrir, com gente chegando
            seg = date(2026, 12, 7)
            r0 = pedida or next(x for x in unidade.refeicoes if x.id == 'almoco')
            agora = datetime.combine(seg, r0.inicio, FUSO) + timedelta(minutes=65)
        dia, r, sit = refeicao_da_vez(agora, unidade.refeicoes)
        if pedida and pedida.id != r.id:   # outra refeição que não a da vez: só a prévia de como deve ficar
            r, sit = pedida, {'estado': 'outra'}
        inicio, fim = r.inicio.hour * 60 + r.inicio.minute, r.fim.hour * 60 + r.fim.minute
        base = {'refeicao': r.id, 'aberto': sit['estado'] == 'aberto', 'estimativa': True}
        if dia != agora.date() or sit['estado'] != 'aberto':
            # fechado: mostra como deve ficar na abertura (só com o SIGAA)
            res = simular(inicio, fim, inicio, chegadas_sigaa(movimento.turmas(), dia, inicio, fim, r.id), [], None,
                          consultar=fim - inicio - 1)
            return base | {'espera': None, 'pico': res['pico'], 'serie': res['serie'], 'previsao': [], 'chegando': 0, 'no_ru': 0, 'votos': 0}
        m = agora.hour * 60 + agora.minute
        app_lista = vivas(time.time())
        if exemplo:
            app_lista = app_lista + [('chegando', d) for d in (2, 3, 3, 5, 6, 8, 9, 12)] + [('no_ru', 0)] * 6
        voto = None
        votos = 0
        if banco.disponivel and not exemplo:
            from .ru_ia import estimar_fila
            desde = (agora - timedelta(minutes=JANELA_FILA_MIN)).isoformat()
            linhas = await banco.pedir('GET', 'avaliacoes', params={
                'select': 'marcas,criado_em', 'alvo_tipo': 'eq.ru', 'moderacao': 'eq.publicada',
                'criado_em': f'gte.{desde}', 'order': 'criado_em.desc', 'limit': '200'})
            f = estimar_fila(linhas, agora)
            if f['nivel'] != 'sem_dados':
                voto, votos = (f['nivel'], f['minutos']), f['votos']
        res = simular(inicio, fim, m, chegadas_sigaa(movimento.turmas(), dia, inicio, fim, r.id), app_lista, voto,
                      consultar=chego_em)
        out = base | {k: v for k, v in res.items() if k != 'espera_em'} | {
            'chegando': sum(1 for e, _ in app_lista if e == 'chegando'),
            'no_ru': sum(1 for e, _ in app_lista if e == 'no_ru'), 'votos': votos}
        if chego_em is not None:
            alvo = m + chego_em
            out['se_sair_agora'] = {'chega': f'{alvo // 60:02d}:{alvo % 60:02d}', 'espera': res.get('espera_em')}
        return out
