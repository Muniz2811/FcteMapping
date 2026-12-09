"""Importação do SIGAA: entra, copia o que o app usa, sai. Nada é gravado.

Ordem: login no CAS -> portal (curso, entrada, turmas de agora com sala) -> turmas.jsf (código e
turma) -> histórico em PDF (códigos aprovados, para o fluxo) -> faltas de cada turma, se pedidas
-> logout. Cada parte opcional que falhar vira um aviso; só o login e as turmas são obrigatórios.
"""
from __future__ import annotations

import asyncio
import logging

from pydantic import SecretStr

from . import leitura as L
from .cliente import Sessao, SigaaIndisponivel

log = logging.getLogger('coleta.sigaa')
PRAZO_TOTAL_S = 75


async def _faltas_da_turma(sessao: Sessao, turma: dict) -> dict | None:
    pagina = (await sessao.get(L.TURMAS)).text
    entrar = L.pedido_entrar_na_turma(pagina, turma['id'])
    if entrar is None:
        return None
    await sessao.post(*entrar)
    virtual = (await sessao.get(L.TURMA_VIRTUAL)).text
    menu = L.pedido_menu_da_turma(virtual)
    if menu is None:
        return None
    tela = (await sessao.post(*menu)).text
    atual = L.turma_da_pagina(tela)
    if atual and turma['codigo'] and atual != turma['codigo']:
        return None   # a sessão abriu outra turma: melhor sem faltas que faltas trocadas
    return L.frequencia(tela)


async def _ler(sessao: Sessao, matricula: str, senha: SecretStr, com_faltas: bool, com_historico: bool) -> dict:
    await sessao.entrar(matricula, senha)
    portal = (await sessao.get(L.PORTAL)).text
    lista = (await sessao.get(L.TURMAS)).text
    perfil = L.perfil(portal)
    atuais = L.turmas_atuais(L.turmas_do_historico(lista), L.turmas_do_portal(portal))
    semestres = sorted({t['semestre'] for t in atuais if L._SEMESTRE.match(t['semestre'] or '')})
    semestre = semestres[-1] if semestres else None
    avisos: list[dict] = []

    fluxo = None
    if com_historico:
        try:
            pdf = (await sessao.post(*L.pedido_historico(portal))).content
            fluxo = L.historico(pdf, matricula)
        except SigaaIndisponivel as e:
            log.info('sigaa: histórico não lido (%s)', e)
            avisos.append({'codigo': 'historico_indisponivel', 'mensagem': 'Não consegui ler seu histórico agora: marque no Fluxo as disciplinas que já cursou.'})

    turmas = []
    for t in atuais:
        if not L._CODIGO.match(t['codigo'] or ''):
            avisos.append({'codigo': 'turma_sem_codigo', 'mensagem': f"Não achei o código de {t['nome'][:80]}: adicione à mão."})
            continue
        freq = None
        if com_faltas:
            try:
                freq = await _faltas_da_turma(sessao, t)
            except SigaaIndisponivel as e:
                log.info('sigaa: faltas não lidas (%s)', e)
        sala = L.sala(t['local'])
        turmas.append({
            'codigoComponente': t['codigo'], 'nomeComponente': t['nome'][:200], 'turma': (t['turma'] or '')[:20] or None,
            'situacaoOriginal': 'MATRICULADO', 'encontros': L.encontros(t['horario'] or ''),
            'localTextoOriginal': (t['local'] or '')[:120] or None,
            'locaisDeclarados': [{'textoOriginal': t['local'][:80], 'codigo': sala}] if t['local'] else [],
            'localizacoes': [], 'pendencias': [], 'frequencia': freq,
        })
    if com_faltas and turmas and not any(t['frequencia'] for t in turmas):
        avisos.append({'codigo': 'faltas_indisponiveis', 'mensagem': 'Os professores ainda não lançaram frequência, ou não consegui ler.'})
    return {
        'grade': {'semestre': semestre, 'origem': 'sigaa', 'turmas': turmas, 'pendencias': avisos},
        # Formado não tem semestre; sem turma agora (trancou, só TCC), conta pela data de hoje.
        'perfil': {'curso': perfil['curso'], 'formado': perfil['formado'], 'integralizacao': perfil['integralizacao'],
                   'semestre': None if perfil['formado'] else L.semestre_do_curso(perfil['entrada'], semestre or L.periodo_de_hoje())},
        'fluxo': fluxo,
    }


async def importar(matricula: str, senha: SecretStr, *, com_faltas: bool, com_historico: bool, transport=None) -> dict:
    """Levanta SenhaInvalida ou SigaaIndisponivel; o logout acontece em qualquer caso."""
    try:
        async with asyncio.timeout(PRAZO_TOTAL_S), Sessao(transport) as sessao:
            return await _ler(sessao, matricula, senha, com_faltas, com_historico)
    except TimeoutError:
        raise SigaaIndisponivel('tempo esgotado') from None
