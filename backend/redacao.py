"""Redação pelo LLM principal: dá forma às respostas dos RAGs e salva as que chegam cruas (modo extrativo).

Sem o LLM dele, o RUmo cola os trechos achados como lista ("- ## Valores das refeições [1]", "[Agente RU] ..."),
e a pessoa recebe pedaços de documento em vez de uma resposta. Aqui o LLM do chat reescreve esse material
para a pergunta, preso a ele:

- só usa o texto que o RAG devolveu (e os trechos das fontes, quando vierem);
- toda citação [n] tem de existir nas fontes; sem citação, a redação é descartada;
- todo número da redação (preço, hora, código, carga horária) tem de aparecer no material: nada novo;
- se o material não responde à pergunta, ele diz isso, e a parte vira "não encontrei" em vez de um trecho
  sobre outro assunto.

Qualquer falha (LLM fora, JSON torto, número ou citação a mais) mantém o texto do RAG, só limpo das marcas.
"""
from __future__ import annotations

import asyncio
import json
import logging
import re

from . import persona

log = logging.getLogger('coleta.redacao')

REDATOR = persona.VOZ + """
Você redige a resposta do assistente do campus FCTE/UnB (Gama) a partir de TRECHOS de documentos oficiais.
Use SOMENTE o que está nos trechos. Não acrescente fato, número, prazo, preço, código ou nome que não esteja lá.
Cite cada informação com o número [n] do trecho de onde ela veio, exatamente como aparece no material.
Formato da resposta:
- comece pela resposta direta, em uma ou duas frases;
- quando houver valores, horários ou itens por categoria, liste um por linha no formato "- **Rótulo**: valor (quem se encaixa) [n]",
  com o parêntese só se o trecho disser quem é daquela categoria (ex.: "- **Grupo I**: gratuito (estudantes da assistência estudantil) [1]");
- não escreva "conforme os trechos", "segundo a base" nem nada sobre documentos: fale direto com a pessoa;
- quando for um procedimento, use passos numerados "1. ..." ;
- no máximo 110 palavras, sem títulos com #, sem repetir a pergunta.
Se os trechos NÃO respondem à pergunta (falam de outro campus, outro assunto ou só do título), responda
{"responde": false, "texto": ""}.
Devolva SOMENTE um JSON: {"responde": true, "texto": "..."}"""

_NUMERO = re.compile(r'\d+(?:[.,]\d+)*')
_CITACAO = re.compile(r'\[(\d{1,2})\]')
_CRU = re.compile(r'^\s*-\s*#|^\s*\[Agente [^\]]+\]|^\s*-\s*\d+[ºo°]\s', re.M)


PRAZO_S = 12  # o LLM principal formata; se passar disso, fica o texto do RAG


def parece_cru(parte: dict) -> bool:
    """O RAG respondeu sem redigir: modo extrativo declarado ou marcas de trecho colado."""
    if not parte.get('encontrou_base') or parte.get('indisponivel'):
        return False
    return parte.get('backend') == 'extrativo' or bool(_CRU.search(parte.get('resposta') or ''))


def deve_redigir(parte: dict) -> bool:
    """Resposta documental de um RAG (RUmo ou Grupo 09): o LLM principal dá a forma.

    Fora: mapa e rotas (já vêm montados por regras), respostas com o prato e o que não achou base.
    """
    return (parte.get('grupo') in ('grupo04', 'grupo09') and parte.get('encontrou_base') and not parte.get('indisponivel')
            and parte.get('dominio') not in ('mapa', 'ru_funcionamento') and not parte.get('navegacao')
            and bool(parte.get('fontes')))


def limpar_cru(texto: str) -> str:
    """Sem LLM: tira as marcas que não são texto ("- ## ", "[Agente RU] pergunta") e mantém o resto."""
    linhas = []
    for linha in texto.splitlines():
        if re.match(r'^\s*\[Agente [^\]]+\]', linha):
            continue
        linha = re.sub(r'^(\s*-\s*)#+\s*', r'\1', linha)
        linhas.append(linha)
    return '\n'.join(linhas).strip()


SEM_RESUMO = ('Achei documentos sobre isso, mas não consegui resumir agora. '
              'Toca em **De onde veio** pra ler o trecho certinho, ou tenta de novo daqui a pouco.')


def despejo(texto: str) -> bool:
    """Lista de trechos colados (o modo extrativo): quase toda linha é "- … [n]". Não é resposta para mostrar."""
    linhas = [l for l in texto.splitlines() if l.strip()]
    itens = [l for l in linhas if re.match(r'^\s*-\s', l)]
    return len(itens) >= 2 and len(itens) >= 0.6 * len(linhas)


def _sem_llm(parte: dict, limpa: dict) -> dict:
    """Sem redação: texto cru que é despejo de trechos vira o aviso honesto (as fontes continuam na parte)."""
    if parece_cru(parte) and despejo(limpa['resposta']):
        return limpa | {'resposta': SEM_RESUMO, 'redigida': 'sem_resumo'}
    return limpa


def _numeros(texto: str) -> set[str]:
    return {n.replace('.', '').replace(',', '.') for n in _NUMERO.findall(texto)}


def material(parte: dict) -> str:
    trechos = [f"[{f.get('n')}] {f.get('titulo') or ''}: {f.get('trecho') or ''}".strip()
               for f in parte.get('fontes') or [] if f.get('trecho')]
    return (parte.get('resposta') or '') + ('\n\nTrechos:\n' + '\n'.join(trechos) if trechos else '')


def confere(texto: str, parte: dict) -> bool:
    numeros_fontes = {f.get('n') for f in parte.get('fontes') or []}
    citadas = {int(n) for n in _CITACAO.findall(texto)}
    if not citadas or not citadas <= numeros_fontes:
        return False
    sem_citacao = _CITACAO.sub('', texto)
    base = material(parte) + ' ' + ' '.join(str(f.get('titulo') or '') for f in parte.get('fontes') or [])
    return _numeros(sem_citacao) <= _numeros(base)


async def redigir(llm, pergunta: str, parte: dict) -> dict:
    """Devolve a parte com a resposta redigida, "não encontrei" honesto, ou o texto cru limpo."""
    limpa = parte | {'resposta': limpar_cru(parte.get('resposta') or '')}
    if not llm or not llm.ativo:
        return _sem_llm(parte, limpa)
    try:
        bruto = await asyncio.wait_for(llm.completar(
            [{'role': 'system', 'content': REDATOR},
             {'role': 'user', 'content': f'Pergunta: {pergunta}\n\nMaterial:\n{material(parte)[:6000]}'}], 500), PRAZO_S)
        achado = re.search(r'\{.*\}', bruto, re.S)
        dados = json.loads(achado.group(0)) if achado else {}
    except Exception as exc:  # LLM fora ou resposta torta: fica o texto do RAG, limpo
        log.info('Redação do RAG sem LLM: %s', type(exc).__name__)
        return _sem_llm(parte, limpa)
    if not isinstance(dados, dict):
        return _sem_llm(parte, limpa)
    if dados.get('responde') is False and parece_cru(parte):
        return parte | {'resposta': persona.SEM_DOCUMENTO, 'encontrou_base': False, 'status': 'insufficient',
                        'redigida': 'recusa'}
    texto = str(dados.get('texto') or '').strip()
    if not texto or not confere(texto, parte):
        log.info('Redação descartada: citação ou número fora do material')
        return _sem_llm(parte, limpa)
    return parte | {'resposta': texto, 'redigida': 'llm'}
