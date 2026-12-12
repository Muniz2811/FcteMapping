"""Trajeto de casa até a FCTE pelo Google Maps: busca de endereço e tempo de viagem com trânsito.

- GET /api/trajeto/enderecos?q=: sugestões de endereço (Places API, Autocomplete New), com
  preferência para o DF e o entorno. Devolve o id do lugar, o nome e a região.
- POST /api/trajeto/tempos: tempo de porta a porta de cada viagem pedida (Routes API,
  computeRoutes). Carro, carona e moto usam o trânsito previsto para o horário (TRAFFIC_AWARE);
  ônibus usa o transporte público, chegando no horário da aula (ida) ou saindo no fim dela (volta).

O endereço só passa por aqui a caminho do Google: o servidor não guarda nada (o aparelho guarda o
lugar escolhido). Sem GOOGLE_MAPS_API_KEY as rotas respondem 503 e o app volta ao tempo digitado;
com a demonstração ligada (X-Kampi-Demo), respondem com dados de exemplo.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import logging
import time
from typing import Literal

from fastapi import FastAPI, HTTPException, Query, Request
import httpx
from pydantic import BaseModel, Field

from . import demo

log = logging.getLogger('coleta.trajeto')

URL_AUTOCOMPLETE = 'https://places.googleapis.com/v1/places:autocomplete'
URL_ROTAS = 'https://routes.googleapis.com/directions/v2:computeRoutes'
# Entrada norte da FCTE (a mesma do link do Google Maps em app/casa.ts).
CAMPUS = {'latitude': -15.9893, 'longitude': -48.0445}
# Viés da busca: Brasília e entorno (raio de 50 km a partir do centro do DF).
CENTRO_DF = {'latitude': -15.83, 'longitude': -48.0}
MODO_GOOGLE: dict[str, str] = {'onibus': 'TRANSIT', 'carro': 'DRIVE', 'carona': 'DRIVE', 'moto': 'TWO_WHEELER',
                               'bicicleta': 'BICYCLE', 'a-pe': 'WALK'}
COM_TRANSITO = {'DRIVE', 'TWO_WHEELER'}
# Ida de carro: o Google só aceita a hora de saída; sai este tanto antes da aula e mede.
ANTECEDENCIA_IDA = timedelta(minutes=45)
CACHE_S = 6 * 3600

Modo = Literal['onibus', 'carro', 'carona', 'moto', 'bicicleta', 'a-pe']


class Viagem(BaseModel):
    id: str = Field(min_length=1, max_length=20, pattern=r'^[a-z0-9-]+$')
    sentido: Literal['ida', 'volta']
    # ida: a hora de chegar no campus; volta: a hora de sair dele
    quando: datetime


class PedidoTempos(BaseModel):
    lugar: str = Field(min_length=1, max_length=300)
    modo: Modo
    viagens: list[Viagem] = Field(min_length=1, max_length=12)


def _segundos(duracao: str | None) -> int | None:
    """"1234s" (Routes API) -> 1234."""
    if not duracao or not duracao.endswith('s'):
        return None
    try:
        return int(float(duracao[:-1]))
    except ValueError:
        return None


def corpo_rota(lugar: str, modo: str, viagem: Viagem, agora: datetime) -> dict:
    """Pedido do computeRoutes para uma viagem (ida: casa -> campus; volta: campus -> casa)."""
    casa = {'placeId': lugar}
    campus = {'location': {'latLng': CAMPUS}}
    viagem_modo = MODO_GOOGLE[modo]
    corpo: dict = {'origin': casa if viagem.sentido == 'ida' else campus,
                   'destination': campus if viagem.sentido == 'ida' else casa,
                   'travelMode': viagem_modo, 'languageCode': 'pt-BR', 'units': 'METRIC'}
    quando = viagem.quando if viagem.quando.tzinfo else viagem.quando.replace(tzinfo=timezone.utc)
    if viagem_modo == 'TRANSIT':
        corpo['arrivalTime' if viagem.sentido == 'ida' else 'departureTime'] = quando.isoformat()
    elif viagem_modo in COM_TRANSITO:
        saida = quando - ANTECEDENCIA_IDA if viagem.sentido == 'ida' else quando
        # o trânsito previsto só vale para o futuro: no passado, a próxima semana no mesmo horário
        while saida <= agora:
            saida += timedelta(days=7)
        corpo['routingPreference'] = 'TRAFFIC_AWARE'
        corpo['departureTime'] = saida.isoformat()
    return corpo


def sugestoes(resposta: dict) -> list[dict]:
    out = []
    for s in resposta.get('suggestions') or []:
        p = s.get('placePrediction') or {}
        fmt = p.get('structuredFormat') or {}
        nome = (fmt.get('mainText') or {}).get('text') or (p.get('text') or {}).get('text')
        if p.get('placeId') and nome:
            out.append({'id': p['placeId'], 'nome': nome, 'regiao': (fmt.get('secondaryText') or {}).get('text') or ''})
    return out[:6]


def registrar(app: FastAPI, settings, throttle, transport: httpx.AsyncBaseTransport | None = None):
    chave = settings.google_maps_api_key.get_secret_value()
    cache: dict[tuple, tuple[float, dict]] = {}

    def exigir_chave(request: Request) -> bool:
        """True: usar o Google. False: demonstração (dados de exemplo). Sem os dois: 503."""
        if chave:
            return True
        if demo.eh_demo(request):
            return False
        raise HTTPException(503, 'O Google Maps não está ligado neste servidor. Digite o tempo da viagem.')

    @app.get('/api/trajeto/enderecos')
    async def enderecos(request: Request, q: str = Query(min_length=3, max_length=120), sessao: str = Query('', max_length=64)):
        throttle(request, 'trajeto')
        if not exigir_chave(request):
            return {'sugestoes': demo.enderecos(q)}
        corpo = {'input': q, 'languageCode': 'pt-BR', 'regionCode': 'br', 'includedRegionCodes': ['br'],
                 'locationBias': {'circle': {'center': CENTRO_DF, 'radius': 50000.0}}}
        if sessao:
            corpo['sessionToken'] = sessao
        try:
            async with httpx.AsyncClient(timeout=8, transport=transport) as c:
                r = await c.post(URL_AUTOCOMPLETE, json=corpo, headers={'X-Goog-Api-Key': chave})
            r.raise_for_status()
        except httpx.HTTPError as e:
            log.warning('Autocomplete do Google falhou: %s', type(e).__name__)
            raise HTTPException(502, 'Não consegui buscar o endereço agora.') from None
        return {'sugestoes': sugestoes(r.json())}

    @app.post('/api/trajeto/tempos')
    async def tempos(request: Request, pedido: PedidoTempos):
        throttle(request, 'trajeto')
        if not exigir_chave(request):
            return {'tempos': [demo.tempo_viagem(pedido.modo, v.sentido, v.quando) | {'id': v.id} for v in pedido.viagens],
                    'fonte': 'exemplo'}
        agora = datetime.now(timezone.utc)
        out = []
        async with httpx.AsyncClient(timeout=10, transport=transport) as c:
            for v in pedido.viagens:
                corpo = corpo_rota(pedido.lugar, pedido.modo, v, agora)
                k = (pedido.lugar, pedido.modo, v.sentido, v.quando.weekday(), v.quando.hour, v.quando.minute // 15)
                guardado = cache.get(k)
                if guardado and time.monotonic() - guardado[0] < CACHE_S:
                    out.append(guardado[1] | {'id': v.id})
                    continue
                try:
                    r = await c.post(URL_ROTAS, json=corpo, headers={'X-Goog-Api-Key': chave,
                                                                    'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters'})
                    r.raise_for_status()
                except httpx.HTTPError as e:
                    log.warning('Routes do Google falhou: %s', type(e).__name__)
                    raise HTTPException(502, 'Não consegui calcular a viagem agora.') from None
                rotas = r.json().get('routes') or []
                seg = _segundos(rotas[0].get('duration')) if rotas else None
                if seg is None:
                    out.append({'id': v.id, 'minutos': None, 'metros': None})
                    continue
                item = {'minutos': max(1, round(seg / 60)), 'metros': rotas[0].get('distanceMeters'),
                        'transito': MODO_GOOGLE[pedido.modo] in COM_TRANSITO}
                cache[k] = (time.monotonic(), item)
                out.append(item | {'id': v.id})
        return {'tempos': out, 'fonte': 'google'}
