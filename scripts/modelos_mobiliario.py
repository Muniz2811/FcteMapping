"""Móveis, pilares e vidros dos ambientes, em metros locais da planta.

Usado nas mesas embaixo da rampa, no salão de estudos e no hall da UAC ("mobiliario" na config, uma
regra por lugar). Os móveis são só desenho (elemento_3d): as rotas não desviam deles. Uma regra também
pode criar um ambiente que a planta não tem ("ambiente"), tirando o espaço de um jardim ("recorte_jardim").
"""
import json
import math
from pathlib import Path
import sys

PISO = .2  # topo da circulação no mapa (frontend/src/shared/ambientes.ts)


def aplicar_mobiliario(geo, regras, conv):
    for regra in regras:
        criar_ambiente(geo, regra, conv)
        mobiliar(geo, regra, conv)
    return geo


def area(pts):
    return abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(pts, pts[1:]+pts[:1]))) / 2


def criar_ambiente(geo, regra, conv):
    """O jardim encolhe (e a abertura dele na laje também); o ambiente novo ocupa o resto."""
    def anel(pts):
        return [conv(*p) for p in pts+pts[:1]]

    corte = regra.get('recorte_jardim')
    if corte:
        jardim = next(f for f in geo['features'] if f['properties'].get('id') == corte['codigo'])
        antigo, novo = jardim['geometry']['coordinates'][0], anel(corte['contorno'])
        jardim['geometry']['coordinates'] = [novo]
        jardim['properties'].update(area_m2=round(area(corte['contorno']), 1), rotulo=conv(*corte['rotulo']))
        for f in geo['features']:
            if f['properties'].get('tipo') == 'piso' and f['properties']['andar'] == regra['andar']:
                f['geometry']['coordinates'] = [novo if a == antigo else a for a in f['geometry']['coordinates']]
    amb = regra.get('ambiente')
    if amb:
        geo['features'] = [f for f in geo['features'] if f['properties'].get('id') != amb['codigo']]
        geo['features'].append({'type': 'Feature', 'id': amb['codigo'], 'properties': {
            'tipo': 'ambiente', 'id': amb['codigo'], 'nome': amb['nome'], 'categoria': amb['categoria'],
            'andar': regra['andar'], 'area_m2': round(area(amb['contorno']), 1), 'rotulo': conv(*amb['rotulo']),
            'nomeado': True, 'cor_hex': amb['cor_hex'], 'observacao_modelo': amb['observacao']},
            'geometry': {'type': 'Polygon', 'coordinates': [anel(amb['contorno'])]}})


def mobiliar(geo, regra, conv):
    modelo = regra['modelo_id']
    geo['features'] = [f for f in geo['features'] if f['properties'].get('modelo_id') != modelo]

    # Sem ambiente_id de propósito: com ele o móvel fica azul junto com o piso quando o lugar é selecionado.
    def peca(pontos, base, topo, cor):
        anel = [conv(*p) for p in pontos]
        geo['features'].append({'type': 'Feature', 'properties': {
            'tipo': 'elemento_3d', 'andar': regra['andar'], 'modelo_id': modelo,
            'categoria': 'circulacao',
            'base_m': round(PISO+base, 4), 'altura_m': round(PISO+topo, 4),
            'cor_hex': cor, 'altura_estimada': True},
            'geometry': {'type': 'Polygon', 'coordinates': [anel+[anel[0]]]}})

    def bloco(centro, graus, dx, dy, larg, prof, base, topo, cor):
        """Caixa de larg x prof, deslocada (dx, dy) do centro no eixo girado do móvel."""
        a = math.radians(graus)
        c, s = math.cos(a), math.sin(a)
        peca([(centro[0]+x*c-y*s, centro[1]+x*s+y*c) for x, y in
              [(dx-larg/2, dy-prof/2), (dx+larg/2, dy-prof/2), (dx+larg/2, dy+prof/2), (dx-larg/2, dy+prof/2)]],
             base, topo, cor)

    # Caixas avulsas: pilar retangular, estante, balcão, faixa tátil.
    for b in regra.get('blocos', []):
        bloco(b['centro'], b.get('graus', 0), 0, 0, b['larg_m'], b['prof_m'], b.get('base_m', 0), b['topo_m'], b['cor'])

    for pilar in regra.get('pilares', []):
        (x, y), r = pilar['centro'], pilar['raio_m']
        peca([(x+r*math.cos(i*math.tau/20), y+r*math.sin(i*math.tau/20)) for i in range(20)],
             pilar.get('base_m', 0), pilar['altura_m'], pilar.get('cor', '#c9bfa8'))

    cadeiras = list(regra.get('cadeiras', []))

    # Mesa quadrada de concreto escuro sobre um pé só, com um banquinho solto de cada lado.
    for mesa in regra.get('mesas', []):
        c, g = mesa['centro'], mesa.get('graus', 0)
        bloco(c, g, 0, 0, .2, .2, 0, .72, '#4b4f52')
        bloco(c, g, 0, 0, .95, .95, .72, .79, '#62676b')
        for dx, dy in [(.8, 0), (-.8, 0), (0, .8), (0, -.8)]:
            bloco(c, g, dx, dy, .15, .15, 0, .4, '#4b4f52')
            bloco(c, g, dx, dy, .38, .38, .4, .46, '#6d7276')

    # Vidro: só o caixilho preto e a faixa azul (as peças do mapa são opacas e um painel cheio
    # esconderia a sala). O topo desce em degraus curtos, acompanhando o teto inclinado.
    for v in regra.get('vidros', []):
        a, b = v['de'], v['ate']
        comp = math.dist(a, b)
        g = math.degrees(math.atan2(b[1]-a[1], b[0]-a[0]))

        def no(t, v=v, a=a, b=b):
            return (a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t), v['topo_de_m']+(v['topo_ate_m']-v['topo_de_m'])*t
        n = max(1, round(comp/.3))
        passo = abs(v['topo_ate_m']-v['topo_de_m'])/n
        for i in range(n):
            c, z = no((i+.5)/n)
            bloco(c, g, 0, 0, comp/n, .07, z-.07-passo/2, z+passo/2, '#24282b')
        meio = no(.5)[0]
        bloco(meio, g, 0, 0, comp, .07, 0, .06, '#24282b')
        bloco(meio, g, 0, 0, comp, .03, .85, 1.02, '#1f6fd0')
        for i in range(v['vaos']+1):
            c, z = no(i/v['vaos'])
            bloco(c, g, 0, 0, .07, .07, .06, z-.07, '#24282b')

    # Bancada: carteiras largas de tampo claro e pés pretos, com cadeiras dos dois lados.
    for k, mesa in enumerate(regra.get('bancadas', [])):
        c, g = mesa['centro'], mesa.get('graus', 0)
        for dx in (-.66, .66):
            for dy in (-.52, .52):
                bloco(c, g, dx, dy, .05, .05, 0, .72, '#24282b')
        bloco(c, g, 0, 0, 1.4, 1.14, .72, .76, '#e3d3b6')
        for j, (dx, dy, giro) in enumerate([(-.35, -.75, 180), (.35, -.8, 172), (-.35, .8, -6), (.35, .75, 0)]):
            a = math.radians(g)
            cadeiras.append({'centro': [c[0]+dx*math.cos(a)-dy*math.sin(a), c[1]+dx*math.sin(a)+dy*math.cos(a)],
                             'graus': g+giro, 'cor': '#2a55b8' if (k*4+j) % 5 == 3 else '#1fa58d'})

    # Cadeira escolar verde de pés brancos; o encosto fica no lado +y do giro.
    for cadeira in cadeiras:
        c, g, cor = cadeira['centro'], cadeira['graus'], cadeira.get('cor', '#1fa58d')
        for dx in (-.16, .16):
            bloco(c, g, dx, 0, .05, .42, 0, .04, cor)
            bloco(c, g, dx, 0, .04, .1, .04, .42, '#e9ecec')
            bloco(c, g, dx, .19, .03, .03, .42, .6, '#e9ecec')
        bloco(c, g, 0, 0, .4, .38, .42, .46, cor)
        bloco(c, g, 0, .2, .4, .04, .58, .84, cor)

    # Quadro de pé encostado na rampa: moldura de madeira e face clara (ou toda de madeira).
    for quadro in regra.get('quadros', []):
        c, g, larg = quadro['centro'], quadro['graus'], quadro['largura_m']
        bloco(c, g, 0, 0, larg, .05, .1, 1.75, '#9a6238')
        if quadro['tipo'] == 'branco':
            bloco(c, g, 0, -.035, larg-.12, .03, .18, 1.67, '#f1f0e9')


if __name__ == '__main__':  # python -m scripts.modelos_mobiliario <config> <geojson>
    from scripts.modelos_paisagismo import aplicar_paisagismo
    from scripts.planta_para_geojson import de_lonlat, para_lonlat
    cfg, saida = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8')), Path(sys.argv[2])
    geo = json.loads(saida.read_text(encoding='utf-8'))
    aplicar_mobiliario(geo, cfg['mobiliario'], para_lonlat(cfg['ancora']))
    # O canteiro recortado muda de plantas; as dos outros jardins ficam como estão publicadas.
    recortados = {r['recorte_jardim']['codigo'] for r in cfg['mobiliario'] if r.get('recorte_jardim')}
    if recortados:
        modelo = cfg['paisagismo'].get('modelo_id', 'uac-paisagismo')

        def fica(f):
            p = f['properties']
            return p.get('modelo_id') != modelo or p['ambiente_id'] not in recortados
        mantidas = [f for f in geo['features'] if fica(f)]
        aplicar_paisagismo(geo, cfg['paisagismo'], para_lonlat(cfg['ancora']), de_lonlat(cfg['ancora']))
        geo['features'] = mantidas+[f for f in geo['features'] if not fica(f)]
    saida.write_text(json.dumps(geo, ensure_ascii=False, separators=(',', ':')), encoding='utf-8', newline='\n')
