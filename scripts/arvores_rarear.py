"""Rareia as árvores do núcleo do campus para o mapa ficar legível.

Uso:
    python -m scripts.arvores_rarear        (aplica ao chao.geojson publicado)

Também roda no fim do scripts.campus_chao. Dentro do núcleo (raio RAIO_M do centro do campus):
- copas que se sobrepõem demais viram uma só: fica a maior, e a outra sai se a distância
  entre os troncos for menor que SOBREPOSICAO × a soma dos raios;
- árvore com tronco a menos de FOLGA_M de um prédio ou exterior modelado sai (a copa
  atravessava telhados e fachadas);
- as de canteiros (rotatória, ilhas do estacionamento) ficam sempre.
Fora do núcleo, o cerrado fica como está.
"""
import json
import math
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
DADOS = RAIZ / 'frontend/public/assets/data'
CENTRO = (-48.0448, -15.9897)
RAIO_M = 175.0
SOBREPOSICAO = 1.35
FOLGA_M = 1.5


def rarear(documento):
    from shapely.geometry import Point, shape
    from shapely.ops import unary_union
    from shapely.prepared import prep

    kx, ky = 111320 * math.cos(math.radians(CENTRO[1])), 110574
    m = lambda c: ((c[0] - CENTRO[0]) * kx, (c[1] - CENTRO[1]) * ky)
    feicoes = documento['features']
    canteiros = prep(unary_union([shape(f['geometry']) for f in feicoes
                                  if f['properties'].get('tipo') in ('canteiro', 'canteiro_ponta')] or [Point(0, 0).buffer(1e-9)]))
    pecas = []
    for nome, tipos in (('campus.geojson', ('predio', 'quadra')), ('exteriores.geojson', ('exterior',))):
        for f in json.loads((DADOS / nome).read_text(encoding='utf-8'))['features']:
            if f['properties'].get('tipo') in tipos and f['geometry']['type'] in ('Polygon', 'MultiPolygon') \
                    and not f['properties'].get('ao_ar_livre') and float(f['properties'].get('altura_m', 3) or 3) > 0.6:
                pecas.append(shape(f['geometry']).buffer(FOLGA_M / kx))
    bloqueio = prep(unary_union(pecas))
    arvores = [f for f in feicoes if f['properties'].get('tipo') == 'arvore']
    nucleo = [f for f in arvores if math.hypot(*m(f['geometry']['coordinates'])) <= RAIO_M
              and not canteiros.contains(Point(f['geometry']['coordinates']))]
    fora = set()
    for f in nucleo:
        if bloqueio.contains(Point(f['geometry']['coordinates'])):
            fora.add(id(f))
    ficam = []
    for f in sorted((f for f in nucleo if id(f) not in fora), key=lambda f: -f['properties'].get('raio_m', 2)):
        x, y = m(f['geometry']['coordinates']); r = f['properties'].get('raio_m', 2)
        if any(math.hypot(x - a, y - b) < SOBREPOSICAO * (r + rb) for a, b, rb in ficam):
            fora.add(id(f)); continue
        ficam.append((x, y, r))
    documento = {**documento, 'features': [f for f in feicoes if id(f) not in fora]}
    documento.setdefault('properties', {})['arvores_rareadas'] = len(fora)
    return documento


def main():
    caminho = DADOS / 'chao.geojson'
    doc = json.loads(caminho.read_text(encoding='utf-8'))
    antes = sum(1 for f in doc['features'] if f['properties'].get('tipo') == 'arvore')
    doc = rarear(doc)
    depois = sum(1 for f in doc['features'] if f['properties'].get('tipo') == 'arvore')
    caminho.write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'árvores: {antes} -> {depois}')


if __name__ == '__main__':
    main()
