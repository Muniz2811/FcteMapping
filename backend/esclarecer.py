"""Perguntas que dependem de um detalhe que a pessoa não deu: o chat pergunta com botões em vez de chutar.

"O que vai ter amanhã no RU?" tem três respostas (café, almoço, jantar); "quais disciplinas posso cursar?" muda
com o curso. Responder tudo de uma vez enterra o que interessa; escolher por ela é inventar. Aqui sai uma parte
do assistente com `escolha`: cada botão manda a pergunta completa de volta ao chat. Sempre há "ver tudo".

Só regras, sem LLM: o detalhe que falta é objetivo (refeição, curso). O preço por grupo do RU é resolvido no
aparelho (o grupo fica guardado lá, campus/chat/PorGrupo.tsx), sem nova consulta.
"""
from __future__ import annotations

from datetime import datetime, timedelta
import re

from .ru import DIAS, hm, quando_da_pergunta, normalizar

COMIDA = r'\b(cardapio\w*|comida|comer|prato\w*|o que (?:tem|vai ter|vai ser|sera|teria)|menu|sobremesa|vegetarian\w*|vegan\w*)\b'
PRECO = r'\b(quanto|precos?|custa\w*|valor\w*|pag\w*|gratuid\w*)\b'
TUDO = r'\b(todas as refeicoes|completo|o dia todo|ver tudo)\b'
REFEICOES = r'\b(cafe da manha|desjejum|almoc\w*|jantar?|janta)\b'


def varias_refeicoes(texto: str) -> bool:
    """Cardápio de mais de uma refeição na mesma pergunta: o texto responde, o prato (de uma só) não."""
    t = normalizar(texto)
    return bool(re.search(TUDO, t)) or len(set(re.findall(REFEICOES, t))) > 1

CURSOS = ('Engenharia de Software', 'Engenharia Aeroespacial', 'Engenharia Automotiva',
          'Engenharia Eletrônica', 'Engenharia de Energia')
NOME_CURSO = r'\b(software|aeroespacial|automotiva|eletronica|energia|ppgeb|biomedica)\b'
PEDE_CURSO = (r'\b(fluxo\w*|grade curricular|curriculo|disciplinas? (?:posso|devo|tenho)|materias? (?:posso|devo|tenho)|'
              r'o que (?:posso|devo) cursar|optativas|obrigatorias|quantos (?:semestres|creditos)|carga horaria (?:do|total))\b')


def _quando(dia, hoje) -> str:
    return 'hoje' if dia == hoje else 'amanhã' if dia == hoje + timedelta(days=1) else DIAS[dia.weekday()]


def escolha_da_refeicao(pergunta: str, unidade, agora: datetime) -> dict | None:
    """Cardápio de outro dia sem dizer a refeição: oferece as refeições servidas naquele dia."""
    t = normalizar(pergunta)
    if not re.search(r'\b(ru|restaurante|bandejao|refeitorio)\b', t) and not re.search(r'\bcardapio', t):
        return None
    if not re.search(COMIDA, t) or re.search(PRECO, t) or re.search(TUDO, t):
        return None
    dia, ref = quando_da_pergunta(pergunta, agora)
    if ref or dia == agora.date():
        return None  # hoje: a refeição da vez já é a resposta certa (a tela /ru faz o mesmo)
    servidas = [r for r in unidade.refeicoes if dia.weekday() in r.dias]
    if len(servidas) < 2:
        return None  # dia sem RU ou com uma refeição só: o fluxo normal já explica
    quando = _quando(dia, agora.date())
    data = dia.strftime('%d/%m')
    # várias marcadas viram uma pergunta só: "O que tem no café da manhã e no almoço do RU amanhã (14/12)?"
    opcoes = [{'rotulo': r.nome, 'legenda': f'{hm(r.inicio)} às {hm(r.fim)}', 'valor': r.nome.lower(),
               'pergunta': f'O que tem no {r.nome.lower()} do RU {quando} ({data})?'} for r in servidas]
    rotulo = f'{quando.capitalize()} ({DIAS[dia.weekday()]})' if quando in ('hoje', 'amanhã') else quando.capitalize()
    return {'resposta': f'{rotulo} tem {len(servidas)} refeições no RU. Qual você quer ver?',
            'escolha': opcoes, 'multipla': {'modelo': f'O que tem no {{itens}} do RU {quando} ({data})?', 'juntar': ' e no '}}


# Pré-requisito e "o que vem depois" também mudam de curso; sem curso no perfil não vale um formulário, mas com ele
# o curso entra na pergunta.
USA_CURSO = PEDE_CURSO[:-3] + r'|pre.?requisitos?|prerequisitos?|vem depois|depois de)\b'


def com_curso(pergunta: str, curso: str | None) -> str:
    """Põe o curso do perfil no texto ("…em Engenharia de Software?"), só quando a pergunta depende dele.

    Vai no texto e não no contexto: o RUmo tomava "(curso: …)" do contexto por uma segunda pergunta (13/12).
    """
    t = normalizar(pergunta)
    if not curso or re.search(NOME_CURSO, t) or not re.search(USA_CURSO, t):
        return pergunta
    return f"{pergunta.strip().rstrip('?')} em {curso}?"


def escolha_do_curso(pergunta: str, curso: str | None) -> dict | None:
    """Fluxo, optativas, semestres… sem curso na pergunta nem no perfil: pergunta qual engenharia."""
    t = normalizar(pergunta)
    if curso or re.search(NOME_CURSO, t) or not re.search(PEDE_CURSO, t):
        return None
    base = pergunta.strip().rstrip('?')
    opcoes = [{'rotulo': c.replace('Engenharia ', 'Eng. '), 'pergunta': f'{base} em {c}?'} for c in CURSOS]
    return {'resposta': 'Isso muda de curso pra curso. Qual é a sua engenharia?', 'escolha': opcoes}
