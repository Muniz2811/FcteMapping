"""Sugestões do dia pela IA do app (POST /api/agenda/sugestoes).

O app acha os vãos da grade por regras (frontend app/agenda.ts): café antes da primeira aula, almoço, estudo
numa sala vazia, jantar, evento. Aqui a IA recebe essas sugestões e os dados que o app juntou (grade, trajeto
de casa, cardápio do RU, notas das avaliações, eventos, salas vazias, clima), decide o que vale mostrar e
escreve o porquê de cada uma. A grade é dado da pessoa: vai só à IA paga ou local (ia.py), nunca ao LLM
":free" do chat. Texto com número ou horário que não está nos dados é descartado e fica o das regras.
"""
from __future__ import annotations
import json
import logging
import re
from datetime import date
from typing import Literal

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from .ia import IA, IAError

log = logging.getLogger('coleta.agenda')

Hora = Field(pattern=r'^\d{2}:\d{2}$')
Fonte = Literal['grade', 'casa', 'cardapio', 'avaliacoes', 'eventos', 'salas', 'clima']


class _Estrito(BaseModel):
    model_config = ConfigDict(extra='forbid')


class SugestaoIn(_Estrito):
    id: str = Field(max_length=60)
    tipo: Literal['cafe', 'almoco', 'jantar', 'estudo', 'evento']
    inicio: str = Hora
    fim: str | None = Field(default=None, pattern=r'^\d{2}:\d{2}$')
    titulo: str = Field(max_length=120)
    texto: str = Field(max_length=240)


class AulaIn(_Estrito):
    nome: str = Field(max_length=120)
    inicio: str = Hora
    fim: str = Hora
    local: str = Field(default='', max_length=120)


class RefeicaoIn(_Estrito):
    nome: str = Field(max_length=40)
    inicio: str = Hora
    fim: str = Hora
    prato: str | None = Field(default=None, max_length=200)


class NotaIn(_Estrito):
    refeicao: str = Field(max_length=40)
    nota: float = Field(ge=0, le=5)
    total: int = Field(ge=0, le=100000)


class EventoIn(_Estrito):
    titulo: str = Field(max_length=160)
    hora: str = Hora
    local: str = Field(default='', max_length=160)


class SalaIn(_Estrito):
    nome: str = Field(max_length=80)
    ate: str | None = Field(default=None, pattern=r'^\d{2}:\d{2}$')


class CasaIn(_Estrito):
    como: str = Field(max_length=60)
    ida_min: int = Field(ge=0, le=600)
    volta_min: int = Field(ge=0, le=600)


class FatosIn(_Estrito):
    aulas: list[AulaIn] = Field(default_factory=list, max_length=15)
    casa: CasaIn | None = None
    refeicoes: list[RefeicaoIn] = Field(default_factory=list, max_length=3)
    notas: list[NotaIn] = Field(default_factory=list, max_length=3)
    eventos: list[EventoIn] = Field(default_factory=list, max_length=10)
    salas_livres: list[SalaIn] = Field(default_factory=list, max_length=10)
    clima: str | None = Field(default=None, max_length=120)


class SugestoesInput(_Estrito):
    data: date
    sugestoes: list[SugestaoIn] = Field(min_length=1, max_length=12)
    fatos: FatosIn


class ItemSaida(BaseModel):
    id: str
    mostrar: bool
    texto: str = Field(max_length=200)
    fontes: list[Fonte] = Field(default_factory=list, max_length=7)


class SugestoesSaida(BaseModel):
    sugestoes: list[ItemSaida] = Field(max_length=12)


PROMPT = '''Você é o guia do app e revisa as sugestões que o app montou, por regras, para o dia de um estudante.
Recebe {"data", "sugestoes": [{id, tipo, inicio, fim, titulo, texto, aula_antes, aula_depois, prato, nota}], "fatos": {aulas,
casa, refeicoes, notas, eventos, salas_livres, clima}}. aula_antes é a aula que acaba antes da sugestão e
aula_depois a que começa depois dela (null: não tem); se citar aula, use só essas, com "depois de" e "antes de".
Numa refeição, prato e nota são DELA: não use a nota de outra refeição; sem nota, não fale de nota. Para CADA sugestão devolva {id, mostrar, texto, fontes}:
- mostrar: false só se a sugestão bate com o horário de uma aula, se a refeição não está nos fatos, ou se
  repete outra sugestão; senão true.
- texto: uma frase curta (até 120 caracteres), amigável, dizendo POR QUE faz sentido hoje, com o dado
  concreto dos fatos: o nome do prato, a nota (ex.: "nota 4,3 em 17 avaliações"), a aula seguinte, o
  tempo de ônibus, a sala e até que horas fica vazia, o clima. Nada de adjetivo vago ("gostoso", "ótimo").
  Não fale de fila, preço, lotação ou qualquer coisa que não esteja nos fatos. Hora como 13h ou 13h30.
- fontes: os grupos de fatos que você usou: grade, casa, cardapio, avaliacoes, eventos, salas, clima.
Exemplo de item: {"id": "jantar", "mostrar": true, "texto": "Macarrão ao sugo, nota 4,3 em 17 avaliações, e você
chega em casa já jantado.", "fontes": ["cardapio", "avaliacoes", "casa"]}.
Devolva {"sugestoes": [...]} com os mesmos ids, na mesma ordem.'''

FONTE_DO_GRUPO = {'grade': 'aulas', 'casa': 'casa', 'cardapio': 'refeicoes', 'avaliacoes': 'notas',
                  'eventos': 'eventos', 'salas': 'salas_livres', 'clima': 'clima'}


# O app não manda dado de fila, preço nem lotação: frase que fala disso foi inventada.
SEM_DADO = re.compile(r'\bfilas?\b|pre[cç]o|r\$|\bbarat|\bcar[oa]\b|lotad|cheio|movimentad|gostos|delicios|[oó]tim[oa]', re.I)


def _numeros(texto: str) -> set[str]:
    return {n.lstrip('0') or '0' for n in re.findall(r'\d+', texto)}


REFEICAO = {'cafe': 'caf', 'almoco': 'almo', 'jantar': 'jant'}


def _min(hora: str) -> int:
    h, m = hora.split(':')
    return int(h) * 60 + int(m)


def com_vizinhas(entrada: SugestoesInput) -> dict:
    """O que vai à IA: cada sugestão com a aula que acaba antes e a que começa depois (o modelo errava a ordem)."""
    dados = entrada.model_dump(mode='json')
    aulas = sorted(entrada.fatos.aulas, key=lambda a: _min(a.inicio))
    for s in dados['sugestoes']:
        ini = _min(s['inicio'])
        # a refeição da sugestão leva o seu prato e a sua nota (o modelo trocava a nota do jantar pela do almoço)
        chave = REFEICAO.get(s['tipo'])
        if chave:
            s['prato'] = next((r.prato for r in entrada.fatos.refeicoes if r.nome.lower().startswith(chave)), None)
            nota = next((n for n in entrada.fatos.notas if n.refeicao.lower().startswith(chave)), None)
            s['nota'] = f"{nota.nota:.1f}".replace('.', ',') + f" em {nota.total} avaliações" if nota else None
        s['aula_antes'] = next((a.nome for a in reversed(aulas) if _min(a.fim) <= ini), None)
        s['aula_depois'] = next((a.nome for a in aulas if _min(a.inicio) >= ini), None)
    return dados


# "13h", "13h30", "13:30" no texto: a hora inteira tem de estar nos dados (só o "19" de 19:30 não vale).
HORA = re.compile(r'\b(\d{1,2})\s*(?:h|:)\s*(\d{2})?\b', re.I)


def _horas(texto: str) -> set[str]:
    return {f'{int(h):02d}:{m or "00"}' for h, m in HORA.findall(texto)}


def _nota_de_outra(texto: str, sugestao: dict, entrada: SugestoesInput) -> bool:
    propria = sugestao.get('nota') or ''
    for n in entrada.fatos.notas:
        valor = f'{n.nota:.1f}'
        if (valor in texto or valor.replace('.', ',') in texto) and valor.replace('.', ',') not in propria:
            return True
    return False


def _aula_fora_do_lugar(texto: str, sugestao: dict, aulas: list[str]) -> bool:
    """Cita aula que não é a vizinha, ou diz "antes de" a anterior / "depois de" a seguinte."""
    baixo = texto.lower()
    for nome in aulas:
        i = baixo.find(nome.lower())
        if i < 0:
            continue
        if nome not in (sugestao['aula_antes'], sugestao['aula_depois']):
            return True
        trecho = baixo[max(0, i - 25):i]
        if 'antes' in trecho and nome != sugestao['aula_depois'] or 'depois' in trecho and nome != sugestao['aula_antes']:
            return True
    return False


def _pode_esconder(s: dict, entrada: SugestoesInput) -> bool:
    """A IA só esconde o que o app confirma: bate com uma aula, ou a refeição não está no cardápio do dia."""
    ini, fim = _min(s['inicio']), _min(s['fim'] or s['inicio'])
    if any(_min(a.inicio) < max(fim, ini + 1) and ini < _min(a.fim) for a in entrada.fatos.aulas):
        return True
    chave = REFEICAO.get(s['tipo'])
    return bool(chave) and not any(r.nome.lower().startswith(chave) for r in entrada.fatos.refeicoes)


def conferir(saida: SugestoesSaida, entrada: SugestoesInput) -> list[dict]:
    """Só fica o texto da IA cujos números (horas, minutos, notas) aparecem nos dados; fontes só as que existem."""
    dados = com_vizinhas(entrada)
    bruto = json.dumps(dados, ensure_ascii=False)
    permitidos, horas = _numeros(bruto), set(re.findall(r'\d{2}:\d{2}', bruto))
    pedidas = {s['id']: s for s in dados['sugestoes']}
    aulas = [a.nome for a in entrada.fatos.aulas]
    fatos = dados['fatos']
    feitas = []
    for item in saida.sugestoes:
        if item.id not in pedidas or any(f['id'] == item.id for f in feitas):
            continue
        texto = ' '.join(item.texto.split())
        if (not texto or not _numeros(texto) <= permitidos or not _horas(texto) <= horas or SEM_DADO.search(texto)
                or _aula_fora_do_lugar(texto, pedidas[item.id], aulas) or _nota_de_outra(texto, pedidas[item.id], entrada)):
            log.info('Sugestão %s: texto da IA descartado (número ou assunto fora dos dados)', item.id)
            texto = ''
        fontes = [f for f in dict.fromkeys(item.fontes) if fatos.get(FONTE_DO_GRUPO[f])]
        mostrar = item.mostrar or not _pode_esconder(pedidas[item.id], entrada)
        feitas.append({'id': item.id, 'mostrar': mostrar, 'texto': texto, 'fontes': fontes, 'texto_da_ia': bool(texto)})
    return feitas


def estrategia(modelo: str, fatos: FatosIn) -> list[dict]:
    dados = [nome for nome, tem in (
        ('sua grade (guardada no celular)', fatos.aulas), ('o trajeto de casa (Perfil)', fatos.casa),
        ('o cardápio do RU (RUmo, Grupo 04)', fatos.refeicoes), ('as notas das avaliações (Kampi)', fatos.notas),
        ('os eventos publicados (Kampi)', fatos.eventos), ('as salas vazias (oferta do SIGAA)', fatos.salas_livres),
        ('a previsão do tempo', fatos.clima)) if tem]
    return [
        {'etapa': 'Achar os vãos', 'como': 'Regras do app cruzaram a grade com os horários do RU, as salas vazias e os eventos',
         'detalhe': 'Sem IA nesta etapa', 'ia': False},
        {'etapa': 'Juntar os dados', 'como': f"Foram para a IA: {', '.join(dados)}" if dados else 'Só as sugestões', 'detalhe': '', 'ia': False},
        {'etapa': 'Decidir e explicar', 'como': 'A IA do Kampi escreveu o porquê de cada sugestão e pode tirar a que bate com uma aula ou com refeição que não tem',
         'detalhe': f'Modelo {modelo}. A grade só vai à IA paga ou local, nunca a um LLM gratuito', 'ia': True},
        {'etapa': 'Conferir', 'como': 'Hora ou número fora dos dados, ou frase sobre fila, preço ou lotação (o app não tem esses dados), descarta o texto da IA; fica o das regras',
         'detalhe': 'Sem IA nesta etapa', 'ia': False},
    ]


def registrar(app: FastAPI, ia: IA, throttle) -> None:
    @app.post('/api/agenda/sugestoes')
    async def sugestoes_do_dia(request: Request, entrada: SugestoesInput):
        """Sem IA, lenta ou fora do esquema: 204 e o app mantém as sugestões das regras."""
        throttle(request, 'chat')
        if not ia.ativa:
            return JSONResponse(None, status_code=204)
        try:
            saida = await ia.gerar('sugestoes_do_dia', PROMPT, com_vizinhas(entrada), SugestoesSaida, max_tokens=900, timeout=25)
        except IAError as exc:
            log.info('Sugestões do dia sem IA: %s', exc)
            return JSONResponse(None, status_code=204)
        return {'sugestoes': conferir(saida, entrada), 'modelo': ia.modelo, 'estrategia': estrategia(ia.modelo, entrada.fatos)}
