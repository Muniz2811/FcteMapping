"""Mapas internos dos prédios (salas, banheiros, escadas por andar), editáveis no app.

Cada prédio é um GeoJSON FeatureCollection. As propriedades do topo dizem o nome,
os andares e onde fica a imagem de fundo (planta) de cada andar. Os prédios de
config/plantas/predios.json aparecem desde o início; uma edição salva no servidor
passa a valer no lugar deles.

Duas pessoas editando o mesmo prédio: quem salvar por último recebe 409 e precisa
recarregar, em vez de apagar sem saber o trabalho da outra.
"""
from contextlib import contextmanager
from datetime import datetime, timezone
from io import BytesIO
import json
from pathlib import Path
import re
import copy
import gzip
import hashlib
import sqlite3
import threading
import time
import unicodedata

from fastapi import FastAPI, HTTPException, Request, Response
from PIL import Image, ImageOps
from pydantic import BaseModel, ConfigDict, Field, field_validator
from starlette.concurrency import run_in_threadpool

from .cloud_store import StoreError

ROOT = Path(__file__).resolve().parents[1]
CATEGORIAS = ('sala', 'laboratorio', 'banheiro', 'escada', 'elevador', 'rampa', 'convivencia', 'servico',
              'circulacao', 'jardim', 'patio', 'outro')
# Categorias dos mapas gerados (config/plantas) também valem: uma categoria nova vinda
# de lá não pode impedir o editor de salvar o prédio. Preenchido por carregar_iniciais.
CATEGORIAS_EXTRAS: set[str] = set()
ID_PREDIO = r'^[a-z0-9][a-z0-9-]{0,59}$'
# Mesmo número que o editor e o 3D aguentam; os mapas gerados passam de 3 mil feições.
MAX_FEICOES = 20000
MAX_FUNDO = 4096  # maior lado da imagem de fundo, em pixels
MAX_FUNDO_BYTES = 25 * 1024 * 1024


def agora():
    return datetime.now(timezone.utc).isoformat(timespec='seconds')


def slug(texto: str) -> str:
    base = unicodedata.normalize('NFKD', texto).encode('ascii', 'ignore').decode().lower()
    # Nome só com símbolos ou emoji: código estável derivado do nome, não "predio" para todos.
    return (re.sub(r'[^a-z0-9]+', '-', base).strip('-')[:60]
            or 'predio-' + hashlib.sha1(texto.strip().encode()).hexdigest()[:8])


def id_valido(pid: str) -> bool:
    # fullmatch: re.match com $ aceitaria "ued\n".
    return re.fullmatch(ID_PREDIO[1:-1], pid) is not None


def categoria_conhecida(v: str | None) -> str | None:
    if v is not None and v not in CATEGORIAS and v not in CATEGORIAS_EXTRAS:
        raise ValueError(f'Categoria desconhecida: {v}.')
    return v


# ---------------------------------------------------------------- modelo

# allow_inf_nan=False em tudo que vira número salvo: um NaN gravado faria o
# GET do prédio falhar (JSON não representa NaN) para todo mundo, até alguém corrigir.
class Andar(BaseModel):
    model_config = ConfigDict(extra='forbid')
    nivel: int = Field(ge=-5, le=40)
    nome: str = Field(min_length=1, max_length=40)
    codigo: str = Field(pattern=r'^[A-Z0-9]{1,3}$')


class Fundo(BaseModel):
    """Onde a imagem da planta fica no mapa: centro, largura real e giro."""
    model_config = ConfigDict(extra='forbid', allow_inf_nan=False)
    centro: tuple[float, float]
    largura_m: float = Field(gt=1, le=3000)
    proporcao: float = Field(gt=0.01, le=100)  # altura / largura da imagem
    rotacao: float = Field(ge=-360, le=360)
    opacidade: float = Field(default=0.6, ge=0, le=1)
    versao: int = Field(default=1, ge=1)

    @field_validator('centro')
    @classmethod
    def lonlat(cls, v):
        if not (-180 <= v[0] <= 180 and -90 <= v[1] <= 90):
            raise ValueError('Centro fora do mapa.')
        return v


class Geometria(BaseModel):
    model_config = ConfigDict(extra='forbid', allow_inf_nan=False)
    type: str = Field(pattern=r'^Polygon$')
    coordinates: list[list[tuple[float, float]]] = Field(min_length=1, max_length=40)

    @field_validator('coordinates')
    @classmethod
    def aneis(cls, aneis):
        for anel in aneis:
            if not 4 <= len(anel) <= 600:
                raise ValueError('Polígono com número de pontos inválido.')
            if any(not (-180 <= x <= 180 and -90 <= y <= 90) for x, y in anel):
                raise ValueError('Ponto fora do mapa.')
        return aneis


class Propriedades(BaseModel):
    model_config = ConfigDict(extra='forbid', allow_inf_nan=False)
    # parede/divisoria/porta/janela/guarda: arquitetura gerada da planta, só para o 3D.
    tipo: str = Field(pattern=r'^(ambiente|piso|parede|divisoria|porta|janela|guarda|pilar|degrau|rampa_trecho|elemento_3d)$')
    andar: int = Field(ge=-5, le=40)
    id: str | None = Field(default=None, pattern=r'^[A-Za-z0-9-]{1,24}$')
    nome: str | None = Field(default=None, max_length=120)
    categoria: str | None = None
    area_m2: float | None = Field(default=None, ge=0, le=1_000_000)
    rotulo: tuple[float, float] | None = None
    codigos_anteriores: list[str] | None = Field(default=None, max_length=20)
    nomeado: bool | None = None
    auto: bool | None = None  # piso calculado sozinho pelo editor
    subida: float | None = Field(default=None, ge=0, le=1)  # degrau: fração da altura da escada

    andar_origem: int | None = Field(default=None, ge=-5, le=40)
    base_subida: float | None = Field(default=None, ge=0, le=1)
    altura_escada: float | None = Field(default=None, gt=0, le=20)
    parte_escada: str | None = Field(default=None, max_length=30)
    rampa_id: str | None = Field(default=None, max_length=40)
    base_m: float | None = Field(default=None, ge=-20, le=60)
    altura_m: float | None = Field(default=None, ge=-20, le=60)
    cor_hex: str | None = Field(default=None, pattern=r'^#[0-9a-fA-F]{6}$')
    modelo_id: str | None = Field(default=None, max_length=40)
    ambiente_id: str | None = Field(default=None, pattern=r'^[A-Za-z0-9-]{1,24}$')
    altura_estimada: bool | None = None
    observacao_modelo: str | None = Field(default=None, max_length=500)
    # Rotas: acesso externo do prédio (ambiente) e porta tirada do desenho do PDF (scripts/portas_do_pdf.py).
    entrada: bool | None = None
    entrada_unica: bool | None = None
    externa: bool | None = None
    origem: str | None = Field(default=None, max_length=20)
    largura_m: float | None = Field(default=None, gt=0, le=10)
    ambientes: list[str] | None = Field(default=None, max_length=4)

    @field_validator('categoria')
    @classmethod
    def categoria_valida(cls, v):
        return categoria_conhecida(v)


class Feicao(BaseModel):
    model_config = ConfigDict(extra='forbid')
    type: str = Field(pattern=r'^Feature$')
    id: str | None = Field(default=None, max_length=24)
    properties: Propriedades
    geometry: Geometria


class PlantaInput(BaseModel):
    """O que o editor envia ao salvar. `versao` é a que ele recebeu ao abrir."""
    model_config = ConfigDict(extra='forbid', allow_inf_nan=False)
    versao: int = Field(ge=0)
    nome: str = Field(min_length=1, max_length=100)
    titulo: str = Field(default='', max_length=160)
    andares: list[Andar] = Field(min_length=1, max_length=30)
    fundos: dict[str, Fundo] = Field(default_factory=dict)
    # Giro do prédio no mapa (graus, horário): alinha a grade de desenho e a câmera do 3D.
    grade: float = Field(default=0, ge=-360, le=360)
    # Distância entre os pisos (m), lida dos níveis da planta: empilha os andares no 3D.
    pe_direito: float | None = Field(default=None, gt=1, le=20)
    # Origem visual elevada para representar rebaixos sem alturas negativas no renderizador.
    referencia_vertical_m: float = Field(default=0, ge=0, le=20)
    features: list[Feicao] = Field(max_length=MAX_FEICOES)

    @field_validator('andares')
    @classmethod
    def andares_unicos(cls, andares):
        if len({a.nivel for a in andares}) != len(andares) or len({a.codigo for a in andares}) != len(andares):
            raise ValueError('Cada andar precisa de nível e código diferentes.')
        return sorted(andares, key=lambda a: a.nivel)

    @field_validator('fundos')
    @classmethod
    def fundos_por_nivel(cls, fundos):
        # A chave é o nível do andar ("0", "-1"); outra coisa quebraria o salvamento.
        if any(not re.fullmatch(r'-?\d{1,2}', k) for k in fundos):
            raise ValueError('Planta de fundo com andar inválido.')
        return fundos


class AmbienteEdit(BaseModel):
    """Correção rápida feita no próprio mapa: nome e/ou tipo de uma sala."""
    model_config = ConfigDict(extra='forbid')
    nome: str | None = Field(default=None, min_length=1, max_length=120)
    categoria: str | None = None

    @field_validator('categoria')
    @classmethod
    def categoria_valida(cls, v):
        return categoria_conhecida(v)


class NovaPlanta(BaseModel):
    model_config = ConfigDict(extra='forbid')
    nome: str = Field(min_length=1, max_length=100)
    titulo: str = Field(default='', max_length=160)
    andares: list[Andar] = Field(default_factory=lambda: [Andar(nivel=0, nome='Térreo', codigo='T')],
                                 min_length=1, max_length=30)


def documento(pid: str, entrada: PlantaInput, versao: int, autor: str | None) -> dict:
    ids = [f.properties.id for f in entrada.features if f.properties.tipo == 'ambiente']
    if None in ids or len(set(ids)) != len(ids):
        raise HTTPException(422, 'Cada ambiente precisa de um código único.')
    niveis = {a.nivel for a in entrada.andares}
    if any(f.properties.andar not in niveis for f in entrada.features):
        raise HTTPException(422, 'Há ambiente em um andar que não existe mais.')
    return {
        'type': 'FeatureCollection',
        'properties': {
            'id': pid, 'nome': entrada.nome.strip(), 'titulo': entrada.titulo.strip(),
            'andares': [a.model_dump() for a in entrada.andares],
            'fundos': {k: v.model_dump() for k, v in entrada.fundos.items() if int(k) in niveis},
            'grade': entrada.grade,
            **({'pe_direito': entrada.pe_direito} if entrada.pe_direito else {}),
            'referencia_vertical_m': entrada.referencia_vertical_m,
            'versao': versao, 'atualizado_em': agora(), 'atualizado_por': autor,
        },
        'features': [f.model_dump(exclude_none=True) for f in entrada.features],
    }


def preparar_fundo(dados: bytes) -> tuple[bytes, float]:
    """Reencoda a imagem (sem metadados) e devolve (jpeg, altura/largura)."""
    try:
        with Image.open(BytesIO(dados)) as img:
            # Planta escaneada grande passa; bomba de descompressão (PNG minúsculo que
            # abre em gigapixels) é recusada antes de ocupar a memória do servidor.
            if img.width * img.height > 80_000_000:
                raise ValueError('imagem grande demais')
            img.load()
            img = ImageOps.exif_transpose(img)
            if img.mode in ('RGBA', 'LA', 'P', 'PA'):
                fundo = Image.new('RGB', img.size, 'white')
                fundo.paste(img.convert('RGBA'), mask=img.convert('RGBA').split()[-1])
                img = fundo
            img = img.convert('RGB')
            img.thumbnail((MAX_FUNDO, MAX_FUNDO))
            saida = BytesIO()
            img.save(saida, 'JPEG', quality=88, optimize=True)
            return saida.getvalue(), img.height / img.width
    except (OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(422, 'Não foi possível ler a imagem. Use PNG, JPEG ou WebP (PDF é convertido no editor).') from None


# ---------------------------------------------------------------- prédios iniciais

def carregar_iniciais(caminho: Path) -> dict[str, dict]:
    """Prédios de config/plantas/predios.json, já no formato do servidor (versão 0)."""
    try:
        lista = json.loads(caminho.read_text(encoding='utf-8'))['predios']
    except (OSError, ValueError, KeyError):
        return {}
    iniciais = {}
    for item in lista:
        doc = {'type': 'FeatureCollection', 'properties': {}, 'features': []}
        if item.get('geojson'):
            try:
                doc = json.loads((ROOT / item['geojson']).read_text(encoding='utf-8'))
            except (OSError, ValueError):
                pass
        props = doc.get('properties') or {}
        CATEGORIAS_EXTRAS.update(c for f in doc.get('features') or ()
                                 if isinstance(c := (f.get('properties') or {}).get('categoria'), str)
                                 and re.fullmatch(r'[a-z_]{1,30}', c))
        andares = item.get('andares') or props.get('andares') or [{'nivel': 0, 'nome': 'Térreo', 'codigo': 'T'}]
        doc['properties'] = {
            'id': item['id'], 'nome': item['nome'], 'titulo': item.get('titulo', ''),
            'andares': [{k: a[k] for k in ('nivel', 'nome', 'codigo')} for a in andares],
            'fundos': {}, 'versao': 0, 'atualizado_em': None, 'atualizado_por': None,
            **({'pe_direito': props['pe_direito']} if props.get('pe_direito') else {}),
            'referencia_vertical_m': props.get('referencia_vertical_m', 0),
        }
        iniciais[item['id']] = doc
    return iniciais


def resumo(doc: dict) -> dict:
    p = doc['properties']
    return {'id': p['id'], 'nome': p['nome'], 'titulo': p.get('titulo', ''), 'andares': p['andares'],
            'versao': p.get('versao', 0), 'atualizado_em': p.get('atualizado_em'),
            'ambientes': sum(1 for f in doc['features'] if f['properties'].get('tipo') == 'ambiente'),
            'fundos': sorted(int(k) for k in (p.get('fundos') or {}))}


# ---------------------------------------------------------------- armazenamento

class PlantaStoreSQLite:
    def __init__(self, directory: Path):
        self.directory = directory

    @contextmanager
    def connect(self):
        self.directory.mkdir(parents=True, exist_ok=True)
        db = sqlite3.connect(self.directory / 'plantas.sqlite3', timeout=15)
        try:
            with db:
                db.execute('CREATE TABLE IF NOT EXISTS plantas (id TEXT PRIMARY KEY, doc TEXT NOT NULL, versao INTEGER NOT NULL)')
                db.execute('CREATE TABLE IF NOT EXISTS fundos (planta TEXT NOT NULL, nivel INTEGER NOT NULL, '
                           'imagem BLOB NOT NULL, PRIMARY KEY (planta, nivel))')
                yield db
        finally:
            db.close()

    def listar(self) -> list[dict]:
        with self.connect() as db:
            return [json.loads(r[0]) for r in db.execute('SELECT doc FROM plantas')]

    def obter(self, pid: str) -> dict | None:
        with self.connect() as db:
            row = db.execute('SELECT doc FROM plantas WHERE id = ?', (pid,)).fetchone()
        return json.loads(row[0]) if row else None

    def salvar(self, doc: dict, esperada: int) -> bool:
        """Grava se a versão no servidor ainda for `esperada`. False = alguém salvou antes."""
        pid, versao = doc['properties']['id'], doc['properties']['versao']
        texto = json.dumps(doc, ensure_ascii=False, separators=(',', ':'))
        with self.connect() as db:
            if esperada == 0:
                try:
                    db.execute('INSERT INTO plantas (id, doc, versao) VALUES (?, ?, ?)', (pid, texto, versao))
                    return True
                except sqlite3.IntegrityError:
                    return False
            return db.execute('UPDATE plantas SET doc = ?, versao = ? WHERE id = ? AND versao = ?',
                              (texto, versao, pid, esperada)).rowcount > 0

    def fundo(self, pid: str, nivel: int) -> bytes | None:
        with self.connect() as db:
            row = db.execute('SELECT imagem FROM fundos WHERE planta = ? AND nivel = ?', (pid, nivel)).fetchone()
        return row[0] if row else None

    def salvar_fundo(self, pid: str, nivel: int, imagem: bytes):
        with self.connect() as db:
            db.execute('INSERT OR REPLACE INTO fundos (planta, nivel, imagem) VALUES (?, ?, ?)', (pid, nivel, imagem))

    def apagar_fundo(self, pid: str, nivel: int):
        with self.connect() as db:
            db.execute('DELETE FROM fundos WHERE planta = ? AND nivel = ?', (pid, nivel))


class PlantaStoreSupabase:
    """Tabela public.plantas (supabase/setup.sql) e imagens no mesmo bucket privado das fotos."""

    def __init__(self, cloud):
        self.cloud = cloud  # SupabaseStore: reaproveita cliente, chave e mensagens de erro

    def listar(self) -> list[dict]:
        resposta = self.cloud.request('GET', '/rest/v1/plantas', params={'select': 'doc'})
        return [r['doc'] for r in self.cloud.json(resposta)]

    def obter(self, pid: str) -> dict | None:
        resposta = self.cloud.request('GET', '/rest/v1/plantas', params={'id': f'eq.{pid}', 'select': 'doc', 'limit': 1})
        linhas = self.cloud.json(resposta)
        return linhas[0]['doc'] if linhas else None

    def salvar(self, doc: dict, esperada: int) -> bool:
        pid, versao = doc['properties']['id'], doc['properties']['versao']
        if esperada == 0:
            resposta = self.cloud.request('POST', '/rest/v1/plantas', params={'on_conflict': 'id'},
                                          headers={'Prefer': 'resolution=ignore-duplicates,return=representation'},
                                          json={'id': pid, 'doc': doc, 'versao': versao})
        else:
            resposta = self.cloud.request('PATCH', '/rest/v1/plantas',
                                          params={'id': f'eq.{pid}', 'versao': f'eq.{esperada}'},
                                          headers={'Prefer': 'return=representation'},
                                          json={'doc': doc, 'versao': versao})
        return bool(self.cloud.json(resposta))

    def caminho(self, pid: str, nivel: int) -> str:
        return f'plantas/{pid}/{nivel}.jpg'

    def fundo(self, pid: str, nivel: int) -> bytes | None:
        resposta = self.cloud.request('GET', f'/storage/v1/object/{self.cloud.bucket}/{self.caminho(pid, nivel)}',
                                      allow_missing=True)
        return resposta.content if resposta is not None else None

    def salvar_fundo(self, pid: str, nivel: int, imagem: bytes):
        self.cloud.request('POST', f'/storage/v1/object/{self.cloud.bucket}/{self.caminho(pid, nivel)}',
                           content=imagem, headers={'Content-Type': 'image/jpeg', 'x-upsert': 'true'})

    def apagar_fundo(self, pid: str, nivel: int):
        self.cloud.remove_object(self.caminho(pid, nivel))


def get_planta_store(settings, record_store):
    if settings.storage_provider == 'supabase':
        return PlantaStoreSupabase(record_store)
    return PlantaStoreSQLite(settings.data_dir)


# ---------------------------------------------------------------- rotas

VALIDADE_PLANTAS = 600  # segundos: uma correção feita direto no banco aparece em até 10 min


class Pacote:
    """JSON pronto para enviar: corpo, versão comprimida e ETag, calculados uma vez."""

    def __init__(self, dados):
        self.corpo = json.dumps(dados, ensure_ascii=False, separators=(',', ':')).encode()
        self.gz = gzip.compress(self.corpo, 6, mtime=0)
        self.etag = f'W/"{hashlib.sha1(self.corpo).hexdigest()[:16]}"'

    def responder(self, request: Request) -> Response:
        cabecalhos = {'ETag': self.etag, 'Cache-Control': 'no-cache', 'Vary': 'Accept-Encoding'}
        if self.etag in request.headers.get('if-none-match', ''):
            return Response(status_code=304, headers=cabecalhos)
        if 'gzip' in request.headers.get('accept-encoding', ''):
            return Response(self.gz, media_type='application/json', headers=cabecalhos | {'Content-Encoding': 'gzip'})
        return Response(self.corpo, media_type='application/json', headers=cabecalhos)


def registrar(app: FastAPI, store, iniciais: dict[str, dict], autor=None):
    """Só leitura. As plantas vêm de config/plantas (e do que já estiver salvo no banco): o editor
    aberto (/planta/editar) e as rotas de escrita foram retirados, porque qualquer pessoa na
    internet podia criar, sobrescrever e apagar prédios. Mudanças agora vão pelo repositório."""
    trava = threading.Lock()

    # O mapa pede a lista e as 17 plantas de uma vez a cada abertura. Cada pedido ia sozinho ao Supabase e
    # remontava o GeoJSON (~1,5 s cada no Render gratuito), e a fila travava até os arquivos do app. Como
    # agora é só leitura, uma consulta traz todas e elas ficam prontas (já comprimidas) na memória.
    guardado: dict = {'ate': 0.0, 'lista': None, 'docs': {}}

    def todas() -> dict:
        if guardado['ate'] > time.monotonic():
            return guardado
        with trava:
            if guardado['ate'] > time.monotonic():
                return guardado
            prazo = VALIDADE_PLANTAS
            try:
                docs = {d['properties']['id']: d for d in store.listar()}
            except StoreError:
                if guardado['lista'] is not None:  # banco fora: segue com o que já tinha
                    guardado['ate'] = time.monotonic() + 30
                    return guardado
                docs, prazo = {}, 30
            juntas = {**iniciais, **docs}
            ordem = list(iniciais) + sorted(k for k in juntas if k not in iniciais)
            # As respostas prontas entram antes do prazo: quem lê sem a trava nunca vê o cache pela metade.
            guardado['docs'] = {k: Pacote(d) for k, d in juntas.items()}
            guardado['lista'] = Pacote([resumo(juntas[k]) for k in ordem])
            guardado['ate'] = time.monotonic() + prazo
            return guardado

    @app.get('/api/plantas')
    def listar_plantas(request: Request):
        return todas()['lista'].responder(request)

    @app.get('/api/plantas/{pid}')
    def obter_planta(pid: str, request: Request):
        pacote = todas()['docs'].get(pid) if id_valido(pid) else None
        if pacote is None:
            raise HTTPException(404, 'Prédio não encontrado.')
        return pacote.responder(request)

    @app.get('/api/plantas/{pid}/fundos/{nivel}')
    def obter_fundo(pid: str, nivel: int):
        if not id_valido(pid):
            raise HTTPException(404, 'Prédio não encontrado.')
        try:
            imagem = store.fundo(pid, nivel)
        except StoreError:
            imagem = None
        if imagem is None:
            raise HTTPException(404, 'Este andar não tem planta de fundo.')
        return Response(imagem, media_type='image/jpeg', headers={'Cache-Control': 'private, max-age=60'})

    return todas  # o main aquece o cache quando o servidor sobe
