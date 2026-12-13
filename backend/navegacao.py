"""Intenções espaciais do Milton e contrato de destinos do inventário do RAG."""
import re
import unicodedata
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class LocalNavegacao(BaseModel):
    model_config = ConfigDict(extra='ignore', strict=True)
    predio_id: str = Field(pattern=r'^[a-z0-9-]{1,60}$')
    predio: str = Field(max_length=100)
    ambiente_id: str = Field(pattern=r'^[A-Za-z0-9-]{1,24}$')
    nome: str = Field(max_length=120)
    andar: int = Field(ge=-5, le=40)
    andar_nome: str = Field(max_length=40)
    categoria: str = Field(max_length=30)
    fonte_n: int = Field(ge=1, le=20)


class PlanoNavegacao(BaseModel):
    model_config = ConfigDict(extra='ignore', strict=True)
    operacao: Literal['listar', 'contar', 'proximidade', 'rota']
    locais: list[LocalNavegacao] = Field(max_length=300)
    total: int = Field(ge=0, le=300)
    acessivel: bool = False
    procura: str = Field(default='', max_length=40)


# Tipos de lugar do campus. `categoria` filtra pela categoria da planta; `nome`, por uma palavra do nome do
# ambiente ("Cantina", "Platéia"). `perto`: pedido sem prédio citado é o mais perto ("onde fica a cantina?"
# quer a mais perto, não a lista); `vontade`: a frase sozinha já é o pedido ("quero cagar", "tô com fome de
# salgado"). `procura` é como o Milton fala dele ("Pra eu achar a cantina mais perto…").
TIPOS = [
    # "Quero cagar", "tô apertado": é banheiro, e o que a pessoa quer é o mais perto dela.
    {'padrao': r'\b(cagar|mijar|xixi|fazer coco|fazer (?:o )?(?:numero|n) ?(?:1|2|um|dois)|'
               r'(?:to|tou|estou|ta|t[aô]) apertad[oa]|banheiro\w*|sanitario\w*|wc)\b',
     'categoria': 'banheiro', 'procura': 'o banheiro', 'perto': True, 'vontade': True},
    {'padrao': r'\b(cantinas?|lanchonetes?|lanchar|lanche|cafezinho|salgad[oa]s?)\b', 'nome': 'cantina',
     'procura': 'a cantina', 'perto': True, 'vontade': True},
    {'padrao': r'\b(refeitorio|bandejao|restaurante universitario|ru)\b', 'nome': 'refeitorio',
     'procura': 'o RU', 'perto': True},
    {'padrao': r'\b(bibliotecas?)\b', 'nome': 'biblioteca', 'procura': 'a biblioteca', 'perto': True},
    {'padrao': r'\b(secretarias?)\b', 'nome': 'secretaria', 'procura': 'a secretaria', 'perto': True},
    {'padrao': r'\b(auditorios?|plateia)\b', 'nome': 'plateia', 'procura': 'o auditório', 'perto': True},
    {'padrao': r'\b(saa)\b', 'nome': 'saa', 'procura': 'o SAA', 'perto': True},
    {'padrao': r'\b(sou)\b', 'nome': 'sou', 'procura': 'o SOU', 'perto': True},
    {'padrao': r'\b(elevador\w*|plataforma elevatoria)\b', 'categoria': 'elevador', 'procura': 'o elevador', 'perto': True},
    {'padrao': r'\b(escada\w*)\b', 'categoria': 'escada', 'procura': 'a escada', 'perto': True},
    {'padrao': r'\b(rampa\w*)\b', 'categoria': 'rampa', 'procura': 'a rampa', 'perto': True},
    # Laboratório e sala costumam vir com nome ("lab de hardware", "sala I10"): o nome decide, não a distância.
    {'padrao': r'\b(laboratorio\w*|labs?)\b', 'categoria': 'laboratorio', 'procura': 'o laboratório'},
    {'padrao': r'\b(salas?)\b', 'categoria': 'sala', 'procura': 'a sala'},
]
PREDIOS = r'\b(uac|ued|ldtea)\b'

# Palavras de lugar que a pessoa erra digitando no celular ("saboratorio", "banhero", "biblioteka").
LUGARES_COMUNS = ('laboratorio', 'laboratorios', 'banheiro', 'banheiros', 'biblioteca', 'auditorio', 'secretaria',
                  'cantina', 'lanchonete', 'elevador', 'escada', 'refeitorio', 'bandejao', 'estacionamento', 'bebedouro')


def _distancia(a: str, b: str) -> int:
    linha = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        anterior, linha[0] = linha[0], i
        for j, cb in enumerate(b, 1):
            anterior, linha[j] = linha[j], min(linha[j] + 1, linha[j - 1] + 1, anterior + (ca != cb))
    return linha[-1]


def corrigir_lugares(pergunta: str) -> str:
    """Troca a palavra de lugar digitada errado pela certa: 1 letra de diferença de 7 a 9 letras, 2 a partir de 10.
    Palavras curtas ficam ("escala" não vira "escada", "barbeiro" não vira "banheiro")."""
    def troca(m: re.Match) -> str:
        palavra = m.group()
        base = ''.join(c for c in unicodedata.normalize('NFKD', palavra.lower()) if not unicodedata.combining(c))
        if len(base) < 7 or base in LUGARES_COMUNS:
            return palavra
        limite = 2 if len(base) >= 10 else 1
        perto = min(LUGARES_COMUNS, key=lambda x: _distancia(base, x))
        return perto if _distancia(base, perto) <= limite and base[-2:] != 'ar' else palavra
    return re.sub(r'[^\W\d_]+', troca, pergunta)


def pedido_navegacao(pergunta: str) -> dict | None:
    t = ''.join(c for c in unicodedata.normalize('NFKD', pergunta.casefold())
                if not unicodedata.combining(c))
    perto = bool(re.search(r'\b(mais perto|mais proxim[oa]|perto de mim|aqui perto|proxim[oa] de mim)\b', t))
    contar = bool(re.search(r'\b(quantos|quantas|quantidade|numero de|total de)\b', t))
    rota = bool(re.search(r'\b(como chego|como chegar|como (?:eu )?vou|me lev[ae]|trac\w*|rota|caminho|ir ate|ir pr[ao]|ir ao|ir na|ir no)\b', t))
    localizar = bool(re.search(r'\b(onde fica|onde ficam|onde tem|onde encontro|onde e|onde acho|cade|localiz\w*)\b', t))
    destino = re.sub(r'\b(?:estou|to|saindo|partindo)\s+(?:no|na|da|do)\s+(?:sala\s+)?[a-z0-9-]+', '', t)
    tipo = next((x for x in TIPOS if re.search(x['padrao'], destino)), None)
    categoria = tipo and tipo.get('categoria')
    codigo = re.search(r'\b(?:i\d{1,2}|s\d{1,2}|[ts]-\d{3})\b', destino)
    # Tipo de lugar sem prédio citado: o mais perto ("onde fica o banheiro?", "quero mijar", "como chego no RU").
    if (tipo and tipo.get('perto') and not codigo and not contar and not re.search(PREDIOS, destino)
            and (perto or rota or localizar or tipo.get('vontade'))):
        perto = True
    if not (perto or contar or rota or localizar) or not (tipo or codigo):
        return None
    pedido = {'operacao': 'proximidade' if perto else 'contar' if contar else 'rota' if rota else 'listar',
              'acessivel': bool(re.search(r'\b(sem escadas|cadeir\w*|acessivel)\b', t))}
    if tipo and not codigo:
        pedido['procura'] = tipo['procura']
    # "Estou na UAC" informa origem, não restringe os destinos a essa unidade.
    predio = re.search(PREDIOS, destino)
    if predio:
        pedido['predio_id'] = predio.group(1)
    if re.search(r'\bterreo\b', destino):
        pedido['andar'] = 0
    elif re.search(r'\b(superior|primeiro andar|1[oº]? andar)\b', destino):
        pedido['andar'] = 1
    if codigo:
        pedido['nome'] = codigo.group().upper()
    elif tipo and tipo.get('nome'):
        pedido['nome'] = tipo['nome']
    elif categoria == 'banheiro':
        pedido['categoria'] = categoria
        genero = re.search(r'\b(feminin[oa]|masculin[oa])\b', t)
        if genero:
            pedido['nome'] = genero.group()[:-1] + 'o'
    elif categoria in ('escada', 'elevador', 'rampa') or contar or perto:
        pedido['categoria'] = categoria
    else:
        nome = re.sub(r'^.*?\b(?:como chego|como chegar|onde fica|onde ficam|onde encontro|me leve|me leva|ir ate)\b', '', destino)
        nome = re.sub(r'\b(?:no|na|do|da|ao|a|o|em|predio|terreo|superior|uac|ued|ldtea|por favor)\b', ' ', nome)
        pedido['nome'] = re.sub(r'\s+', ' ', nome).strip(' ?.!')[:200]
    return pedido


def navegacao_pelo_mapa(pedido: dict, ambientes: list[dict]) -> dict | None:
    """Destinos do mapa atual, sem pedir à LLM para decidir proximidade."""
    locais = []
    for a in ambientes:
        if pedido.get('predio_id') and a['predio_id'] != pedido['predio_id']:
            continue
        if pedido.get('andar') is not None and a['nivel'] != pedido['andar']:
            continue
        if pedido.get('categoria') and a['categoria'] != pedido['categoria']:
            continue
        # vestiário dos funcionários do RU está na planta como banheiro, mas não é de quem pergunta
        if a['categoria'] == 'banheiro' and {'funcionario', 'funcionarios'} & a.get('termos', set()):
            continue
        if pedido.get('nome'):
            texto = ''.join(c for c in unicodedata.normalize('NFKD', pedido['nome'].casefold())
                            if not unicodedata.combining(c))
            codigo = re.sub(r'[^a-z0-9]', '', texto)
            palavras = {('laboratorio' if t in {'lab', 'labs'} else t)
                        for t in re.findall(r'[a-z0-9]+', texto) if t not in {'de', 'da', 'do', 'a', 'o'}}
            if codigo != a['codigo'] and not palavras <= a['termos']:
                continue
        locais.append(a)
    if not locais or len(locais) > 300:
        return None
    fontes, numeros, destinos = [], {}, []
    for a in locais:
        unidade = (a['predio_id'], a['nivel'])
        if unidade not in numeros:
            n = len(fontes) + 1
            numeros[unidade] = n
            fontes.append({'n': n, 'doc_id': f"planta-{a['predio_id']}-{a['nivel']}",
                'titulo': f"Mapa interno, {a['predio']}, {a['andar']}",
                'orgao': 'Grupo 09, mapeamento da FCTE', 'pagina': None,
                'url': f"/#{a['predio_id']}/{a['id']}"})
        destinos.append({'predio_id': a['predio_id'], 'predio': a['predio'], 'ambiente_id': a['id'],
            'nome': a['nome'], 'andar': a['nivel'], 'andar_nome': a['andar'],
            'categoria': a['categoria'], 'fonte_n': numeros[unidade]})
    refs = ' '.join(f'[{f["n"]}]' for f in fontes)
    return {'grupo': 'grupo09', 'dominio': 'mapa', 'rotulo': 'Mapa da FCTE',
            'status': 'answered', 'encontrou_base': True, 'fontes': fontes,
            'resposta': f'O mapa registra **{len(destinos)}** ambientes para esse pedido. {refs}',
            'backend': 'inventario_mapa_local',
            'navegacao': {'operacao': pedido['operacao'], 'total': len(destinos),
                          'acessivel': pedido.get('acessivel', False), 'procura': pedido.get('procura', ''), 'locais': destinos}}
