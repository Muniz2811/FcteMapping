"""RU com IA: foto da bandeja conferida com o cardápio do dia e estimativa da fila.

- POST /api/ru/bandeja: a pessoa fotografa a bandeja. O Gemini diz quais itens DO CARDÁPIO DE HOJE
  aparecem e se a porção parece pequena, normal ou grande. A resposta só usa nomes que estão no
  cardápio (o resto é descartado) e vira sugestão de marcas para a avaliação, que a pessoa confere.
  A foto passa pelo borrador de rostos e não é guardada.
- GET /api/ru/fila: conta as marcas "Fila rápida" e "Fila longa" das avaliações do RU dos últimos
  40 minutos. É estimativa da galera, não medição; sem marcas recentes, diz que não sabe.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from pydantic import BaseModel, Field

from . import demo
from .ia import IA, IAError

JANELA_FILA_MIN = 40


class BandejaIA(BaseModel):
    legivel: bool
    itens: list[str] = Field(default_factory=list, max_length=12)
    porcao: Literal['pequena', 'normal', 'grande', 'nao_sei'] = 'nao_sei'


PROMPT_BANDEJA = '''A foto é de uma bandeja ou prato do Restaurante Universitário (RU) da UnB Gama.
O cardápio de hoje tem estes itens (use EXATAMENTE estes nomes): {itens}.
- itens: só os nomes do cardápio que aparecem na foto; não invente prato fora da lista;
- porcao: pequena, normal ou grande comparando com uma refeição comum de RU; nao_sei se não der para ver;
- legivel: false se a foto não mostrar comida.
Ignore pessoas, mãos e objetos pessoais.'''


def conferir_bandeja(lido: BandejaIA, cardapio: list[dict]) -> dict:
    nomes = {i['nome'].casefold(): i['nome'] for i in cardapio}
    vistos = list(dict.fromkeys(nomes[n.casefold()] for n in lido.itens if n.casefold() in nomes))
    marcas = {'pequena': ['Porção pequena'], 'grande': ['Porção boa'], 'normal': ['Porção boa']}.get(lido.porcao, [])
    return {'itens': vistos if lido.legivel else [], 'porcao': lido.porcao if lido.legivel else 'nao_sei',
            'marcas_sugeridas': marcas if lido.legivel else [],
            'faltou': [i['nome'] for i in cardapio if i['nome'] not in vistos and i.get('categoria') == 'principal'] if lido.legivel else []}


def estimar_fila(avaliacoes: list[dict], agora: datetime) -> dict:
    """Marcas "Fila rápida"/"Fila longa" recentes -> curta, longa, dividida ou sem_dados."""
    corte = agora - timedelta(minutes=JANELA_FILA_MIN)
    rapida = longa = 0
    ultimo = None
    for a in avaliacoes:
        try:
            quando = datetime.fromisoformat(str(a.get('criado_em')).replace('Z', '+00:00'))
        except ValueError:
            continue
        if quando < corte:
            continue
        marcas = a.get('marcas') or []
        if 'Fila rápida' in marcas:
            rapida += 1
        elif 'Fila longa' in marcas or 'Fila grande' in marcas:   # a folha rápida usa "Fila grande"
            longa += 1
        else:
            continue
        ultimo = max(ultimo or quando, quando)
    total = rapida + longa
    if not total:
        return {'nivel': 'sem_dados', 'votos': 0, 'texto': 'Ninguém contou da fila nos últimos 40 minutos.'}
    minutos = int((agora - ultimo).total_seconds() // 60)
    nivel = 'curta' if rapida >= 2 * longa else 'longa' if longa >= 2 * rapida else 'dividida'
    texto = {'curta': 'Fila andando rápido', 'longa': 'Fila grande', 'dividida': 'Opiniões divididas sobre a fila'}[nivel]
    return {'nivel': nivel, 'votos': total, 'minutos': minutos,
            'texto': f"{texto}, segundo {total} {'pessoa' if total == 1 else 'pessoas'} (última há {minutos} min)."}


def registrar(app: FastAPI, ia: IA, identidade, throttle, preparar, banco):
    @app.post('/api/ru/bandeja')
    async def bandeja(request: Request, imagem: UploadFile = File(...), consentimento: bool = Form(False)):
        from .visao_app import exemplo_da_demo
        if await exemplo_da_demo(request, ia, identidade):
            await imagem.close()
            cardapio_agora = getattr(app.state, 'ru_cardapio_agora', None)
            return demo.bandeja((await cardapio_agora(request))['itens'] if cardapio_agora else [])
        try:
            await identidade.exigir(request)
            throttle(request, 'ia')
            if not consentimento:
                raise HTTPException(400, 'Confirme o envio da foto para a IA (consentimento=true).')
            if not ia.ativa:
                raise HTTPException(503, 'A leitura por IA não está ligada neste servidor.')
            foto = await preparar(imagem)
        finally:
            await imagem.close()
        cardapio_agora = getattr(app.state, 'ru_cardapio_agora', None)
        cardapio = (await cardapio_agora(request))['itens'] if cardapio_agora else []
        if not cardapio:
            raise HTTPException(409, 'Ainda não tenho o cardápio de hoje para comparar.')
        prompt = PROMPT_BANDEJA.format(itens='; '.join(i['nome'] for i in cardapio))
        try:
            lido = await ia.gerar('bandeja_ru', prompt, 'Quais itens do cardápio estão na bandeja?', BandejaIA, imagem=foto, max_tokens=250)
        except IAError:
            raise HTTPException(502, 'Não consegui olhar a bandeja agora.') from None
        return conferir_bandeja(lido, cardapio)

    @app.get('/api/ru/fila')
    async def fila(request: Request):
        throttle(request, 'ru')
        agora = datetime.now(timezone.utc)
        if not banco.disponivel:
            return demo.fila() if demo.eh_demo(request) else estimar_fila([], agora)
        desde = (agora - timedelta(minutes=JANELA_FILA_MIN)).isoformat()
        linhas = await banco.pedir('GET', 'avaliacoes', params={
            'select': 'marcas,criado_em', 'alvo_tipo': 'eq.ru', 'moderacao': 'eq.publicada',
            'criado_em': f'gte.{desde}', 'order': 'criado_em.desc', 'limit': '200'})
        return estimar_fila(linhas, agora)
