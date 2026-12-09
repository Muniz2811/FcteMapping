"""Helpers de texto do HTML do SIGAA (adaptados de `sigaa_client/utils/parsing.py`, Followw, MIT)."""
import re
import unicodedata

from bs4 import BeautifulSoup, Tag

_PERIODO_DATAS = re.compile(r'\s*\([^)]*\)\s*')


def limpo(no: Tag | None) -> str:
    return ' '.join(no.get_text(' ', strip=True).split()) if no is not None else ''


def visivel(no: Tag) -> str:
    """Texto da célula sem os balões de ajuda (.popUp) que o SIGAA embute."""
    copia = BeautifulSoup(str(no), 'html.parser')
    for balao in copia.select('.popUp'):
        balao.decompose()
    return limpo(copia)


def chave(valor: str) -> str:
    """Sem acento, minúsculo e com espaços colapsados, para comparar rótulos."""
    n = unicodedata.normalize('NFKD', valor.casefold())
    return ' '.join(''.join(c for c in n if not unicodedata.combining(c)).split())


def codigo_horario(valor: str) -> str:
    """`35M5 35T1 (10/08/2026 - 14/12/2026)` -> `35M5 35T1`."""
    return _PERIODO_DATAS.sub(' ', valor).strip()
