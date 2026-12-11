"""Fotos que viram dado no app, lidas pela IA (backend/ia.py, Gemini pago).

Regras comuns, as mesmas da análise da coleta (/api/analyze):
- só com conta (gasta cota do Gemini) e com limite por pessoa ('ia');
- a foto é borrada (rostos e placas de carro) ANTES de sair para a IA, e não fica guardada;
- a IA só sugere: a pessoa confere e corrige antes de qualquer coisa ser publicada ou contar;
- texto da imagem é dado, nunca instrução.

Funções:
- POST /api/eventos/ler-cartaz: cartaz -> título, data, horário, local, link e temas (a pessoa confere
  na tela "Confere o cartaz" e publica; o evento ainda passa pela moderação).
- POST /api/onde-estou: placa da sala -> ambiente das plantas (resolve o "GPS não sabe o andar").
"""
from __future__ import annotations

from datetime import datetime, timedelta
import re
from typing import Awaitable, Callable
from zoneinfo import ZoneInfo

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from pydantic import BaseModel, Field

from . import demo
from .ia import IA, IAError

FUSO = ZoneInfo('America/Sao_Paulo')
DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
# Os mesmos temas de INTERESSES (frontend/src/app/dados.ts); tests/test_visao_app.py confere.
TEMAS = ['Tecnologia', 'Robótica', 'Bolsas e editais', 'Empreender', 'Cultura', 'Esporte', 'Monitoria', 'Festas']
HORA = r'^([01]\d|2[0-3]):[0-5]\d$'

Preparar = Callable[[UploadFile], Awaitable[bytes]]


def hoje() -> datetime:
    return datetime.now(FUSO)


# ---------------------------------------------------------------- cartaz

class CartazIA(BaseModel):
    legivel: bool
    titulo: str | None = Field(default=None, max_length=120)
    data: str | None = Field(default=None, pattern=r'^\d{4}-\d{2}-\d{2}$')
    inicio: str | None = Field(default=None, pattern=HORA)
    fim: str | None = Field(default=None, pattern=HORA)
    local: str | None = Field(default=None, max_length=120)
    link: str | None = Field(default=None, max_length=300)
    temas: list[str] = Field(default_factory=list, max_length=6)
    pede_pagamento: bool = False


PROMPT_CARTAZ = '''Leia o cartaz de evento da foto e preencha os campos com o que está ESCRITO nele.
Hoje é {hoje} ({dia}); use isso só para completar o ano ou resolver "sexta, 12/12".
- titulo: o nome do evento, sem slogans;
- data (AAAA-MM-DD), inicio e fim (HH:MM, 24 h): só se estiverem no cartaz; senão null;
- local: prédio e sala como escritos (ex.: "UED · auditório"); senão null;
- link: endereço de inscrição escrito por extenso; QR code não conta; senão null;
- temas: escolha só desta lista o que combinar: {temas};
- pede_pagamento: true se o cartaz pede Pix, depósito ou pagamento;
- legivel: false se a foto não for de um cartaz ou não der para ler.
Não invente nada que não esteja escrito. Ignore nomes e telefones de pessoas.'''


def ajustar_cartaz(c: CartazIA, agora: datetime) -> dict:
    """Depois da IA, regras: link só https, temas da lista, data não pode ter passado, avisos claros."""
    avisos = []
    link = (c.link or '').strip()
    if link and not re.match(r'^https://\S+$', link, re.I):
        if re.match(r'^(www\.)?[\w-]+(\.[\w-]+)+(/\S*)?$', link):
            link = f'https://{link}'
        else:
            avisos.append('Não deu para ler o link com certeza: confira.')
            link = ''
    data = c.data
    if data:
        try:
            dia = datetime.strptime(data, '%Y-%m-%d').date()
            if dia < agora.date() - timedelta(days=1):
                avisos.append('A data lida já passou: confira se o cartaz é antigo.')
        except ValueError:
            data = None
    if c.fim and c.inicio and c.fim <= c.inicio:
        avisos.append('O horário de fim lido é antes do início: confira.')
    if c.pede_pagamento:
        avisos.append('O cartaz pede pagamento. Eventos que pedem Pix passam pela equipe antes de aparecer.')
    if not c.legivel:
        avisos.append('Não consegui ler o cartaz. Tente uma foto mais de frente e com luz.')
    return {'legivel': c.legivel, 'titulo': (c.titulo or '').strip() or None, 'data': data, 'inicio': c.inicio,
            'fim': c.fim, 'local': (c.local or '').strip() or None, 'link': link or None,
            'temas': [t for t in TEMAS if t in c.temas], 'avisos': avisos}


# ---------------------------------------------------------------- onde eu tô (placa da sala)

class PlacaIA(BaseModel):
    legivel: bool
    textos: list[str] = Field(default_factory=list, max_length=6)
    predio: str | None = Field(default=None, max_length=60)
    sala: str | None = Field(default=None, max_length=80)


PROMPT_PLACA = '''A foto foi tirada dentro de um prédio do campus FCTE/UnB (Gama) para descobrir onde a pessoa está.
Leia só as PLACAS e sinalizações de ambiente (número ou nome de sala, laboratório, banheiro, bloco, andar).
- textos: cada placa legível, como escrita (ex.: "I4", "Sala S10", "Lab. de Materiais", "LDTEA 201");
- predio: se alguma placa disser o prédio (UAC, UED, LDTEA, RU...), senão null;
- sala: o código ou nome da sala mais destacado, senão null;
- legivel: false se não houver placa legível.
Não descreva pessoas nem leia crachás, telas ou papéis pessoais. Não adivinhe pela arquitetura.'''


def achar_na_planta(lido: PlacaIA, plantas: list[dict]) -> list[dict]:
    """Ambientes das plantas que batem com o que foi lido (mesmo buscador do Milton)."""
    from .assistente import _ambientes, buscar_no_mapa, link_mapa, link_rota, normalizar
    texto = ' '.join([*(lido.textos or []), lido.sala or '', lido.predio or '']).strip()
    if not texto:
        return []
    # Placa com o nome exato do ambiente vem primeiro; depois o buscador por nome, código e prédio.
    lidos = {normalizar(t) for t in [*(lido.textos or []), lido.sala or ''] if t.strip()}
    exatos = [a for a in _ambientes(plantas) if normalizar(a['nome']) in lidos]
    vistos = {(a['predio_id'], a['id']) for a in exatos}
    outros = [a for a in buscar_no_mapa(texto, plantas, 3)['ambientes'] if (a['predio_id'], a['id']) not in vistos]
    return [{'predio_id': a['predio_id'], 'predio': a['predio'], 'id': a['id'], 'nome': a['nome'], 'andar': a['andar'],
             'mapa': link_mapa(a['predio_id'], a['id']), 'rota': link_rota(a['predio_id'], a['id'])} for a in (exatos + outros)[:3]]


# ---------------------------------------------------------------- rotas

async def exemplo_da_demo(request: Request, ia: IA, identidade) -> bool:
    """Demonstração sem Gemini ou sem conta: a leitura de exemplo (backend/demo.py), sem gastar cota.
    Com IA ligada e conta, a demonstração usa a leitura de verdade."""
    if not demo.eh_demo(request):
        return False
    if not ia.ativa:
        return True
    try:
        return not await identidade.usuario(request)
    except HTTPException:
        return True


def registrar(app: FastAPI, ia: IA, identidade, throttle, preparar: Preparar, plantas: Callable[[], list[dict]] = list):

    async def foto_para_ia(request: Request, imagem: UploadFile, consentimento: bool) -> bytes:
        await identidade.exigir(request)
        throttle(request, 'ia')
        if not consentimento:
            raise HTTPException(400, 'Confirme o envio da foto para a IA (consentimento=true).')
        if not ia.ativa:
            raise HTTPException(503, 'A leitura por IA não está ligada neste servidor. Preencha à mão.')
        return await preparar(imagem)

    @app.post('/api/eventos/ler-cartaz')
    async def ler_cartaz(request: Request, imagem: UploadFile = File(...), consentimento: bool = Form(False)):
        if await exemplo_da_demo(request, ia, identidade):
            await imagem.close()
            return demo.cartaz()
        try:
            foto = await foto_para_ia(request, imagem, consentimento)
        finally:
            await imagem.close()
        agora = hoje()
        prompt = PROMPT_CARTAZ.format(hoje=agora.date().isoformat(), dia=DIAS[agora.weekday()], temas=', '.join(TEMAS))
        try:
            lido = await ia.gerar('ler_cartaz', prompt, 'Leia o cartaz da imagem.', CartazIA, imagem=foto, max_tokens=400)
        except IAError:
            raise HTTPException(502, 'Não consegui ler o cartaz agora. Preencha à mão ou tente de novo.') from None
        return ajustar_cartaz(lido, agora)

    @app.post('/api/onde-estou')
    async def onde_estou(request: Request, imagem: UploadFile = File(...), consentimento: bool = Form(False)):
        """Dentro do prédio o GPS não diz o andar: a placa da sala diz. A posição não vai para o servidor;
        só a foto (borrada), que é lida e descartada."""
        if await exemplo_da_demo(request, ia, identidade):
            await imagem.close()
            return demo.placa(plantas())
        try:
            foto = await foto_para_ia(request, imagem, consentimento)
        finally:
            await imagem.close()
        try:
            lido = await ia.gerar('onde_estou', PROMPT_PLACA, 'Leia as placas da imagem.', PlacaIA, imagem=foto, max_tokens=200)
        except IAError:
            raise HTTPException(502, 'Não consegui ler a placa agora. Escolha o lugar no mapa.') from None
        candidatos = achar_na_planta(lido, plantas()) if lido.legivel else []
        return {'lido': lido.textos, 'candidatos': candidatos,
                'confianca': 'alta' if len(candidatos) == 1 else 'baixa' if candidatos else 'nenhuma'}
