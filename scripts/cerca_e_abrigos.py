"""Cerca do campus e abrigos de ônibus alinhados à rua (chao.geojson).

Uso:
    python -m scripts.cerca_e_abrigos

Roda depois do campus_chao.py (que refaz o chao.geojson inteiro) e completa duas coisas que o
mapa ignorava (pedido de 08/12):
- cerca_lote: a tela verde que contorna o lote do campus (feição "lote" do chão, da poligonal
  oficial em config/campus_poligonal.json). Abre onde a rua atravessa a divisa (asfalto do chão,
  vias e rodovias do campus.geojson) e na entrada norte, onde a guarita já desenha o trecho
  dela. Sai em trechos (LineString) com "origem": "cerca_e_abrigos"; rodar de novo refaz só eles.
- ponto_onibus: cada abrigo ganha "rumo" (graus, como o retangulo() de campus/chao3d.ts: o eixo
  x local segue a rua e o +y aponta para longe dela), para o abrigo ficar de frente para a pista.
No splat do drone (scripts/splat_campus.py) o abrigo da DF-480 e a calçada até a portaria
batem com o chão; fora do campus o splat é ralo demais para traçar a cerca, então ela segue a
poligonal (erro de posição de alguns metros, ver config/campus_poligonal.json).
"""
import json
import math
from pathlib import Path

from shapely.geometry import LineString, MultiLineString, Point, shape
import shapely
from shapely.ops import nearest_points, unary_union

RAIZ = Path(__file__).resolve().parents[1]
CHAO = RAIZ / 'frontend/public/assets/data/chao.geojson'
CAMPUS = RAIZ / 'frontend/public/assets/data/campus.geojson'
ORIGEM = 'cerca_e_abrigos'
LAT0 = -15.989
MY = 110574
MX = 111320 * math.cos(math.radians(LAT0))
LON0 = -48.0455

para_m = lambda g: shapely.transform(g, lambda a: (a - (LON0, LAT0)) * (MX, MY))
para_ll = lambda x, y: [round(LON0 + x / MX, 7), round(LAT0 + y / MY, 7)]

FOLGA_ASFALTO_M = 1.5
FOLGA_VIA_M = {'via': 5.0, 'rodovia': 8.0}
RAIO_PORTARIA_M = 28.0   # a guarita desenha 37 m de cerca própria (chao3d.ts)
TRECHO_MIN_M = 3.0
CRUZA_MAX_M = 15.0


def main():
    chao = json.loads(CHAO.read_text(encoding='utf-8'))
    campus = json.loads(CAMPUS.read_text(encoding='utf-8'))
    chao['features'] = [f for f in chao['features'] if f['properties'].get('origem') != ORIGEM]
    tipo = lambda t: [f for f in chao['features'] if f['properties'].get('tipo') == t]

    # ---- cerca do lote
    lote = para_m(shape(tipo('lote')[0]['geometry']))
    divisa = lote.exterior
    cortes = [para_m(shape(f['geometry'])).buffer(FOLGA_ASFALTO_M) for f in tipo('asfalto')]
    cortes += [para_m(shape(f['geometry'])).buffer(FOLGA_VIA_M[f['properties']['tipo']])
               for f in campus['features'] if f['properties'].get('tipo') in FOLGA_VIA_M]
    # Calçadas e caminhos que atravessam a divisa ganham um portão de pedestre. Só o que cruza:
    # calçada que corre junto da divisa (pega muitos metros dela) não apaga a cerca.
    pedestre = [para_m(shape(f['geometry'])).buffer(0.6) for f in tipo('calcada')]
    pedestre += [para_m(shape(f['geometry'])).buffer(1.2) for f in campus['features'] if f['properties'].get('tipo') == 'caminho']
    cortes += [g for g in pedestre if 0 < divisa.intersection(g).length < CRUZA_MAX_M]
    cortes += [para_m(Point(f['geometry']['coordinates'])).buffer(RAIO_PORTARIA_M) for f in tipo('guarita')]
    cerca = divisa.difference(unary_union(cortes))
    partes = list(cerca.geoms) if isinstance(cerca, MultiLineString) else [cerca]
    partes = [p for p in partes if p.length >= TRECHO_MIN_M]
    total = sum(p.length for p in partes)
    novos = [{'type': 'Feature', 'properties': {'tipo': 'cerca_lote', 'altura_m': 1.9, 'origem': ORIGEM},
              'geometry': {'type': 'LineString', 'coordinates': [para_ll(x, y) for x, y in p.coords]}} for p in partes]

    # ---- abrigos de frente para a rua
    ruas = [para_m(shape(f['geometry'])) for f in campus['features']
            if f['properties'].get('tipo') in ('via', 'rodovia') and f['geometry']['type'] == 'LineString']
    # Corredor do BRT (só no config/viaduto.json): os abrigos do terminal são dele.
    viaduto = json.loads((RAIZ / 'config/viaduto.json').read_text(encoding='utf-8'))
    ruas += [para_m(LineString(v['coords'])) for v in viaduto['vias'] if v['tags'].get('highway') == 'busway']
    abrigos = 0
    for f in tipo('ponto_onibus'):
        p = para_m(Point(f['geometry']['coordinates']))
        rua = min(ruas, key=p.distance)
        s = rua.project(p)
        a, b = rua.interpolate(max(0, s - 3)), rua.interpolate(min(rua.length, s + 3))
        ang = math.atan2(b.y - a.y, b.x - a.x)
        perto = nearest_points(rua, p)[0]
        # +y local = (-sen, cos): tem de apontar para longe da rua
        if (-math.sin(ang)) * (p.x - perto.x) + math.cos(ang) * (p.y - perto.y) < 0:
            ang += math.pi
        f['properties']['rumo'] = round(math.degrees(ang) % 360, 1)
        f['properties']['dist_rua_m'] = round(p.distance(rua), 1)
        abrigos += 1

    chao['features'] += novos
    CHAO.write_text(json.dumps(chao, ensure_ascii=False, separators=(',', ':')), encoding='utf-8', newline='\n')
    print(f'cerca: {len(novos)} trechos, {total:.0f} m de {divisa.length:.0f} m de divisa; {abrigos} abrigos alinhados')


if __name__ == '__main__':
    main()
