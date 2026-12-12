"""Moderação de comentários e eventos antes de publicar, e resumo das avaliações de cada lugar.

Fluxo (migration 20261210_moderacao_ia.sql): o app grava a avaliação ou o evento direto no Supabase
(RLS da própria pessoa). Comentário, avaliação de disciplina e evento entram 'pendente'. Logo
depois o app chama POST /api/moderacao/agora, e este módulo (com a chave secreta) lê as pendentes:

  1. regras, sem IA: e-mail, telefone, CPF, matrícula, link encurtado, Pix/pagamento, palavrão;
  2. IA (backend/ia.py, Gemini pago): ofensa, dado pessoal, pessoa identificada (nome de professor,
     colega ou servidor), spam, golpe e fora do tema;
  3. decisão: limpo pelas duas -> 'publicada'; qualquer dúvida -> continua 'pendente' com o motivo,
     para a equipe (ADMIN_EMAILS) decidir em /api/moderacao. A IA nunca remove nada sozinha.

Sem IA: as regras decidem. Comentário limpo de sala, lugar, RU e evento é publicado (como antes);
avaliação de disciplina e evento esperam a equipe, porque citam pessoas com mais frequência.

O resumo (GET /api/avaliacoes/resumo) junta as marcas e os comentários publicados dos últimos 60
dias. Com 3 comentários ou mais e IA ligada, sai uma frase do tipo "o que falam da I1"; sem IA,
os pontos vêm das marcas mais citadas. O resumo não cita trechos nem nomes.
"""
from __future__ import annotations

import asyncio
from difflib import SequenceMatcher
import hashlib
import logging
import re
import time
import unicodedata
from typing import Literal
from uuid import UUID

import httpx
from fastapi import FastAPI, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from . import demo
from .config import Settings
from .ia import IA, IAError

log = logging.getLogger('coleta.moderacao')

Motivo = Literal['ofensa', 'dado_pessoal', 'pessoa_identificada', 'spam', 'golpe', 'fora_do_tema']
ROTULO_MOTIVO = {'ofensa': 'ofensa', 'dado_pessoal': 'dado pessoal', 'pessoa_identificada': 'cita uma pessoa',
                 'spam': 'propaganda ou spam', 'golpe': 'possível golpe', 'fora_do_tema': 'fora do tema',
                 'repetido': 'evento repetido', 'sem_ia': 'sem IA: espera a equipe'}

# ---------------------------------------------------------------- regras (sem IA)

_EMAIL = re.compile(r'[\w.+-]+@[\w-]+\.[\w.]+')
_TELEFONE = re.compile(r'(?:\(?\d{2}\)?\s?)?9?\d{4}[-\s]?\d{4}\b')
_CPF = re.compile(r'\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b')
_MATRICULA = re.compile(r'\b\d{2}/?\d{7}\b')
_ENCURTADOR = re.compile(r'\b(?:bit\.ly|tinyurl\.com|t\.co|cutt\.ly|encurtador\.com\.br|is\.gd|rb\.gy)/', re.I)
_PAGAMENTO = re.compile(r'\b(pix|chave pix|transfer[eê]ncia|deposit[eo]|pagamento antecipado|taxa de inscri[cç][aã]o via)\b', re.I)
# Lista curta de propósito: as regras só pegam o óbvio; o resto é com a IA ou com a equipe.
_PALAVRAO = re.compile(r'\b(porra|caralho|merda|bosta|fdp|filh[oa] da puta|puta|arrombad[oa]|viad[oa]|vagabund[oa]|'
                       r'idiota|imbecil|retardad[oa]|lixo de (?:professor|pessoa|gente))\b', re.I)
_PESSOA = re.compile(r'\b(?i:prof(?:\.|essor|essora)?|monitor[a]?|t[eé]cnic[oa]|servidor[a]?|tia|tio)\s+[A-ZÁÉÍÓÚÂÊÔÃÕ][a-záéíóúâêôãõç]+')


def sem_acento(t: str) -> str:
    return ''.join(c for c in unicodedata.normalize('NFD', t) if unicodedata.category(c) != 'Mn')


def motivos_por_regras(texto: str, tipo: str = 'avaliacao') -> list[str]:
    t = texto or ''
    motivos = []
    if _EMAIL.search(t) or _CPF.search(t) or _MATRICULA.search(t) or _TELEFONE.search(t):
        motivos.append('dado_pessoal')
    if _PALAVRAO.search(t) or _PALAVRAO.search(sem_acento(t)):
        motivos.append('ofensa')
    if _PESSOA.search(t):
        motivos.append('pessoa_identificada')
    if _ENCURTADOR.search(t):
        motivos.append('spam')
    if tipo == 'evento' and _PAGAMENTO.search(t):
        motivos.append('golpe')
    return motivos


# ---------------------------------------------------------------- IA

class ModeracaoIA(BaseModel):
    publicar: bool
    motivos: list[Motivo] = Field(default_factory=list, max_length=6)


PROMPT_MODERAR = '''Você faz a triagem de conteúdo que alunos enviam ao app antes de ele ficar público.
Tipo de conteúdo e texto vêm no JSON. Marque `publicar: true` só se o texto for adequado para todos lerem.
Motivos para NÃO publicar (liste todos que valem):
- ofensa: xingamento, humilhação, preconceito, assédio, ameaça;
- dado_pessoal: e-mail, telefone, CPF, matrícula, endereço ou outro dado de alguém;
- pessoa_identificada: cita pelo nome (ou por apelido reconhecível) professor, monitor, servidor ou colega,
  para elogiar ou criticar. Falar da disciplina, da sala ou do serviço sem nomear pessoa é permitido;
- spam: propaganda, venda, link sem relação;
- golpe: pede dinheiro, Pix, dados ou login fora dos canais da UnB (só para eventos);
- fora_do_tema: não fala do lugar, da disciplina, do RU ou do evento.
Crítica educada ao lugar ou ao serviço ("projetor falha", "fila enorme", "comida fria") é permitida e deve ser publicada.
Na dúvida, não publique: uma pessoa da equipe confere depois.'''


class PontoResumo(BaseModel):
    texto: str = Field(max_length=60)
    sinal: Literal['+', '-', '~']


class ResumoIA(BaseModel):
    frase: str = Field(max_length=200)
    pontos: list[PontoResumo] = Field(default_factory=list, max_length=4)


PROMPT_RESUMO = '''Resuma o que os alunos dizem de um lugar do campus, a partir das marcas e dos comentários
publicados (JSON). Escreva `frase` com 1 frase curta (até 25 palavras), como "Projetor falha às vezes, wifi
bom e cheia perto das 10h". `pontos`: até 4 pontos curtos (até 5 palavras), com sinal "+" (elogio),
"-" (problema) ou "~" (neutro). Regras: só o que aparece em pelo menos 2 comentários ou marcas; sem nomes
de pessoas; não copie frases inteiras; não invente horários, números ou fatos.'''


# ---------------------------------------------------------------- Supabase (chave secreta)

class Banco:
    def __init__(self, settings: Settings, transport=None):
        self.url = settings.supabase_url.rstrip('/')
        chave = settings.supabase_secret_key.get_secret_value().strip()
        self.headers = {'apikey': chave}
        if chave and not chave.startswith('sb_secret_'):
            self.headers['Authorization'] = f'Bearer {chave}'
        self.transport = transport

    @property
    def disponivel(self) -> bool:
        return bool(self.url and self.headers['apikey'])

    async def pedir(self, metodo: str, tabela: str, **kw) -> list[dict]:
        try:
            async with httpx.AsyncClient(base_url=self.url, headers=self.headers, timeout=15,
                                         transport=self.transport, follow_redirects=False) as c:
                r = await c.request(metodo, f'/rest/v1/{tabela}', **kw)
        except httpx.HTTPError as exc:
            raise HTTPException(503, f'Supabase indisponível ({type(exc).__name__}).') from None
        if not r.is_success:
            log.warning('Supabase %s %s -> %s %s', metodo, tabela, r.status_code, r.text[:200])
            raise HTTPException(502, 'O Supabase recusou a operação de moderação.')
        try:
            return r.json() if r.content else []
        except ValueError:
            return []


# ---------------------------------------------------------------- decisão

class Moderador:
    def __init__(self, settings: Settings, ia: IA, banco: Banco):
        self.settings, self.ia, self.banco = settings, ia, banco
        self.trava = asyncio.Lock()

    async def decidir(self, tipo: Literal['avaliacao', 'evento'], texto: str, alvo_tipo: str = '') -> tuple[str, str | None, str]:
        """(moderacao, motivo, moderado_por). Nunca devolve 'removida': remover é da equipe."""
        regras = motivos_por_regras(texto, tipo)
        if regras:
            return 'pendente', ', '.join(ROTULO_MOTIVO[m] for m in regras), 'regras'
        if self.ia.ativa:
            try:
                r = await self.ia.gerar(f'moderacao_{tipo}', PROMPT_MODERAR,
                                        {'tipo': tipo if tipo == 'evento' else f'avaliação de {alvo_tipo}', 'texto': texto[:1200]},
                                        ModeracaoIA, max_tokens=120, timeout=12)
            except IAError:
                return 'pendente', None, None   # tenta de novo na próxima rodada
            if r.publicar and not r.motivos:
                return 'publicada', None, 'ia'
            return 'pendente', ', '.join(ROTULO_MOTIVO[m] for m in r.motivos) or 'dúvida da IA', 'ia'
        if tipo == 'evento' or alvo_tipo == 'disciplina':
            return 'pendente', ROTULO_MOTIVO['sem_ia'], 'regras'
        return 'publicada', None, 'regras'

    async def _repetido(self, ev: dict) -> bool:
        """Mesmo evento já publicado (título parecido no mesmo dia)."""
        dia = str(ev.get('inicio') or '')[:10]
        if not dia:
            return False
        outros = await self.banco.pedir('GET', 'eventos', params={
            'select': 'id,titulo', 'moderacao': 'eq.publicada', 'id': f"neq.{ev['id']}",
            'and': f'(inicio.gte.{dia}T00:00:00,inicio.lte.{dia}T23:59:59)', 'limit': '50'})
        a = sem_acento(ev.get('titulo') or '').lower()
        return any(SequenceMatcher(None, a, sem_acento(o.get('titulo') or '').lower()).ratio() >= 0.85 for o in outros)

    async def rodada(self, limite: int = 20) -> dict:
        """Modera as pendentes ainda não vistas. Uma rodada por vez (a trava evita decidir duas vezes)."""
        if not self.banco.disponivel:
            return {'avaliacoes': 0, 'eventos': 0, 'publicadas': 0}
        async with self.trava:
            feitos = {'avaliacoes': 0, 'eventos': 0, 'publicadas': 0}
            avals = await self.banco.pedir('GET', 'avaliacoes', params={
                'select': 'id,alvo_tipo,comentario', 'moderacao': 'eq.pendente', 'moderado_por': 'is.null',
                'order': 'criado_em.asc', 'limit': str(limite)})
            for a in avals:
                status, motivo, por = await self.decidir('avaliacao', a.get('comentario') or '', a.get('alvo_tipo') or '')
                if por is None:
                    continue
                await self.banco.pedir('PATCH', 'avaliacoes', params={'id': f"eq.{a['id']}"},
                                       json={'moderacao': status, 'moderacao_motivo': motivo, 'moderado_por': por})
                feitos['avaliacoes'] += 1
                feitos['publicadas'] += status == 'publicada'
            evs = await self.banco.pedir('GET', 'eventos', params={
                'select': 'id,titulo,local,inscricao_url,inicio', 'moderacao': 'eq.pendente', 'moderado_por': 'is.null',
                'order': 'criado_em.asc', 'limit': str(limite)})
            for e in evs:
                texto = f"{e.get('titulo') or ''}\nLocal: {e.get('local') or ''}\nLink: {e.get('inscricao_url') or ''}"
                if await self._repetido(e):
                    status, motivo, por = 'pendente', ROTULO_MOTIVO['repetido'], 'regras'
                else:
                    status, motivo, por = await self.decidir('evento', texto)
                if por is None:
                    continue
                await self.banco.pedir('PATCH', 'eventos', params={'id': f"eq.{e['id']}"},
                                       json={'moderacao': status, 'moderacao_motivo': motivo, 'moderado_por': por})
                feitos['eventos'] += 1
                feitos['publicadas'] += status == 'publicada'
            if feitos['avaliacoes'] or feitos['eventos']:
                log.info('Moderação: %s', feitos)
            return feitos


# ---------------------------------------------------------------- resumo

class Resumos:
    def __init__(self, ia: IA, banco: Banco):
        self.ia, self.banco = ia, banco
        self.cache: dict[str, tuple[float, dict]] = {}

    async def de(self, alvo_tipo: str, alvo_id: str) -> dict:
        params = {'alvo_tipo': f'eq.{alvo_tipo}', 'alvo_id': f'eq.{alvo_id}'}
        marcas = await self.banco.pedir('GET', 'avaliacoes_marcas', params=params | {
            'select': 'marca,vezes', 'order': 'vezes.desc', 'limit': '8'})
        recentes = await self.banco.pedir('GET', 'avaliacoes_recentes', params=params | {
            'select': 'id,nota,comentario', 'order': 'criado_em.desc', 'limit': '30'})
        comentarios = [r['comentario'] for r in recentes if (r.get('comentario') or '').strip()]
        base = {'comentarios': len(comentarios), 'marcas': sum(int(m.get('vezes') or 0) for m in marcas)}
        pontos = [{'texto': m['marca'], 'sinal': '~', 'vezes': m['vezes']} for m in marcas[:3] if int(m.get('vezes') or 0) >= 2]
        resposta = {'frase': None, 'pontos': pontos, 'base': base, 'ia': False}
        if len(comentarios) < 3 or not self.ia.ativa:
            return resposta
        chave = hashlib.sha256(f"{alvo_tipo}|{alvo_id}|{'|'.join(r['id'] for r in recentes)}".encode()).hexdigest()
        guardado = self.cache.get(chave)
        if guardado and guardado[0] > time.monotonic():
            return guardado[1]
        try:
            r = await self.ia.gerar('resumo_avaliacoes', PROMPT_RESUMO,
                                    {'lugar': f'{alvo_tipo} {alvo_id}', 'marcas': marcas, 'comentarios': comentarios[:30]},
                                    ResumoIA, max_tokens=250, timeout=12)
        except IAError:
            return resposta
        resposta = {'frase': r.frase, 'pontos': [p.model_dump() for p in r.pontos], 'base': base, 'ia': True}
        if len(self.cache) > 500:
            self.cache.clear()
        self.cache[chave] = (time.monotonic() + 6 * 3600, resposta)
        return resposta


# ---------------------------------------------------------------- rotas

class Decisao(BaseModel):
    model_config = ConfigDict(extra='forbid')
    decisao: Literal['publicar', 'remover']


class TextoDemo(BaseModel):
    model_config = ConfigDict(extra='forbid')
    texto: str = Field(max_length=1200)
    tipo: Literal['avaliacao', 'evento'] = 'avaliacao'


ALVO = r'^(local|sala|ru|evento|disciplina)$'


def registrar(app: FastAPI, settings: Settings, ia: IA, identidade, throttle, transport=None) -> Moderador:
    banco = Banco(settings, transport)
    moderador = Moderador(settings, ia, banco)
    resumos = Resumos(ia, banco)

    @app.post('/api/moderacao/agora')
    async def moderar_agora(request: Request):
        """O app chama logo depois de enviar comentário ou evento: a pendente é decidida em segundos."""
        await identidade.exigir(request)
        throttle(request, 'ia')
        return await moderador.rodada()

    @app.get('/api/moderacao')
    async def fila(request: Request):
        """Fila da equipe: o que ficou pendente e por quê (sem o id de quem enviou)."""
        if demo.eh_demo(request):
            return demo.fila_moderacao()
        await identidade.exigir_admin(request)
        if not banco.disponivel:
            raise HTTPException(503, 'Configure SUPABASE_URL e SUPABASE_SECRET_KEY no servidor.')
        avals = await banco.pedir('GET', 'avaliacoes', params={
            'select': 'id,alvo_tipo,alvo_id,nota,comentario,moderacao_motivo,moderado_por,criado_em',
            'moderacao': 'eq.pendente', 'order': 'criado_em.asc', 'limit': '100'})
        evs = await banco.pedir('GET', 'eventos', params={
            'select': 'id,titulo,local,inicio,inscricao_url,moderacao_motivo,moderado_por,criado_em',
            'moderacao': 'eq.pendente', 'order': 'criado_em.asc', 'limit': '100'})
        return {'avaliacoes': avals, 'eventos': evs}

    @app.post('/api/moderacao/{tipo}/{item_id}')
    async def decidir(request: Request, tipo: Literal['avaliacao', 'evento'], item_id: UUID, corpo: Decisao):
        if demo.eh_demo(request):   # na demonstração a decisão só volta, não grava nada
            return {'id': str(item_id), 'moderacao': 'publicada' if corpo.decisao == 'publicar' else 'removida'}
        await identidade.exigir_admin(request)
        if not banco.disponivel:
            raise HTTPException(503, 'Configure SUPABASE_URL e SUPABASE_SECRET_KEY no servidor.')
        tabela = 'avaliacoes' if tipo == 'avaliacao' else 'eventos'
        status = 'publicada' if corpo.decisao == 'publicar' else 'removida'
        feito = await banco.pedir('PATCH', tabela, params={'id': f'eq.{item_id}', 'select': 'id'},
                                  headers={'Prefer': 'return=representation'},
                                  json={'moderacao': status, 'moderado_por': 'equipe'})
        if not feito:
            raise HTTPException(404, 'Item não encontrado.')
        return {'id': str(item_id), 'moderacao': status}

    @app.get('/api/avaliacoes/resumo')
    async def resumo(request: Request, alvo_tipo: str = Query(pattern=ALVO), alvo_id: str = Query(min_length=1, max_length=120)):
        throttle(request, 'chat')
        if not banco.disponivel:
            if demo.eh_demo(request):
                return demo.resumo_avaliacoes(alvo_tipo)
            return {'frase': None, 'pontos': [], 'base': {'comentarios': 0, 'marcas': 0}, 'ia': False}
        return await resumos.de(alvo_tipo, alvo_id)

    @app.post('/api/demo/moderar', include_in_schema=False)
    async def moderar_demo(request: Request, corpo: TextoDemo):
        """Só no modo demonstração: mostra a triagem (regras de verdade + verificador de exemplo) sem gravar nada."""
        if not demo.eh_demo(request):
            raise HTTPException(404, 'Not Found')
        throttle(request, 'chat')
        return demo.moderar(corpo.texto, corpo.tipo)

    return moderador
