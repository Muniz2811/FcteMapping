"""Viaduto da DF-480 ao lado do campus em 3D: as alças que passam por cima da rodovia.

Uso:
    python -m scripts.modelos_viaduto [--saida frontend/public/assets/data/viaduto.geojson]

Lê config/viaduto.json (geometria das vias do OpenStreetMap). As vias com bridge=yes ficam na
altura do tabuleiro; as rampas descem até o chão ao longo das vias ligadas a elas, por
`rampa_m` metros (aterro). Saem peças para fill-extrusion (base_m/altura_m/cor_hex). As peças da
rampa levam também a altura de cada canto (bases_m/topos_m, na ordem do anel): o mapa 3D
desenha a subida e o talude inclinados, contínuos; o MapLibre usa a média (base_m/altura_m).
- tabuleiro: faixas curtas ao longo da via, cada uma na altura daquele trecho;
- defensa: mureta tipo New Jersey dos dois lados (90 cm acima do pavimento);
- pilar: pilares sob o trecho em ponte, a cada `vao_pilares_m`;
- encontro: muro de contenção nas pontas da ponte (onde o aterro termina).
A rodovia que passa por baixo continua desenhada no chão pelo campus.geojson.
"""
import argparse
import json
import math
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]

COR = {'guarda': '#aeb5ba', 'tabuleiro': '#6b7078', 'viga': '#cfccc4', 'defensa': '#d7d4cc', 'pilar': '#c4c0b6', 'encontro': '#bdb8ad', 'faixa': '#f0e6c8',
       'letreiro': '#1e7a3e', 'aterro': '#93a56b', 'talude': '#a8735a'}


def conversor(lat0, lon0):
    kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
    return (lambda lon, lat: ((lon - lon0) * kx, (lat - lat0) * ky)), (lambda x, y: [round(lon0 + x / kx, 7), round(lat0 + y / ky, 7)])


def perfil(vias, cfg, paraM):
    """Altura (m) de cada vértice de cada via: ponte no alto, rampa descendo pelas vizinhas."""
    H, rampa = cfg['altura_tabuleiro_m'], cfg['rampa_m']
    pontos = {}  # vértice (arredondado) -> altura
    chave = lambda c: (round(c[0], 7), round(c[1], 7))
    alt = {v['osm']: [0.0] * len(v['coords']) for v in vias}
    for v in vias:
        if v['tags'].get('bridge'):
            alt[v['osm']] = [H] * len(v['coords'])
            for c in v['coords']:
                pontos[chave(c)] = H
    # Propaga a descida a partir de todo vértice que já tem altura (ponta da ponte), nos dois
    # sentidos de cada via ligada: a alça pode encostar no meio de uma via longa, não só na ponta.
    for _ in range(4):
        for v in vias:
            if v['tags'].get('bridge') or v['tags'].get('highway') in ('primary', 'busway'):
                continue
            cs = v['coords']
            m = [paraM(*c) for c in cs]
            acum = [0.0]
            for i in range(1, len(m)):
                acum.append(acum[-1] + math.dist(m[i - 1], m[i]))
            fontes = [(j, pontos[chave(c)]) for j, c in enumerate(cs) if pontos.get(chave(c), 0) > 0]
            novo = list(alt[v['osm']])
            for j, h in fontes:
                for i in range(len(cs)):
                    novo[i] = max(novo[i], h - H * abs(acum[i] - acum[j]) / rampa)
            novo = [max(0.0, h) for h in novo]
            alt[v['osm']] = novo
            for c, h in zip(cs, novo):
                if h > pontos.get(chave(c), 0):
                    pontos[chave(c)] = h
    return alt


def faixa(a, b, largura, deM, desloc=0.0):
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy) or 1
    nx, ny = -dy / L, dx / L
    w = largura / 2
    o = desloc
    cantos = [(a[0] + nx * (o - w), a[1] + ny * (o - w)), (b[0] + nx * (o - w), b[1] + ny * (o - w)),
              (b[0] + nx * (o + w), b[1] + ny * (o + w)), (a[0] + nx * (o + w), a[1] + ny * (o + w))]
    anel = [deM(*c) for c in cantos]
    return [anel + [anel[0]]]


def suavizar(m, hs, voltas=3, passo=5.0):
    """Arredonda a linha (x, y) e a altura junto (Chaikin, pontas fixas) e refaz a cada `passo` m."""
    pts = [(x, y, h) for (x, y), h in zip(m, hs)]
    for _ in range(voltas):
        if len(pts) < 3:
            break
        novo = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            novo.append(tuple(a[j] * .75 + b[j] * .25 for j in range(3)))
            novo.append(tuple(a[j] * .25 + b[j] * .75 for j in range(3)))
        novo.append(pts[-1])
        pts = novo
    # Refaz por comprimento (não por trecho): o Chaikin deixa muitos trechos curtos.
    acum = [0.0]
    for a, b in zip(pts, pts[1:]):
        acum.append(acum[-1] + math.dist(a[:2], b[:2]))
    total = acum[-1]
    n = max(1, math.ceil(total / passo))
    saida, j = [], 0
    for k in range(n + 1):
        s = total * k / n
        while j < len(pts) - 2 and acum[j + 1] < s:
            j += 1
        t = (s - acum[j]) / ((acum[j + 1] - acum[j]) or 1)
        saida.append(tuple(pts[j][i] + (pts[j + 1][i] - pts[j][i]) * t for i in range(3)))
    return [(p[0], p[1]) for p in saida], [p[2] for p in saida]


def normais(m):
    """Normal à esquerda em cada vértice, média dos dois trechos e esticada na dobra (meia-esquadria)."""
    seg = []
    for a, b in zip(m, m[1:]):
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1
        seg.append((-dy / L, dx / L))
    ns = []
    for i in range(len(m)):
        n1, n2 = seg[max(0, i - 1)], seg[min(len(seg) - 1, i)]
        nx, ny = n1[0] + n2[0], n1[1] + n2[1]
        L = math.hypot(nx, ny) or 1
        nx, ny = nx / L, ny / L
        k = 1 / max(.5, nx * n1[0] + ny * n1[1])
        ns.append((nx * k, ny * k))
    return ns


def faixa_curva(na, nb, deM):
    """Como faixa(), mas com a normal de cada ponta: peças seguidas dividem a aresta."""
    def f(a, b, largura, _deM=None, desloc=0.0):
        w = largura / 2
        cantos = [(a[0] + na[0] * (desloc - w), a[1] + na[1] * (desloc - w)), (b[0] + nb[0] * (desloc - w), b[1] + nb[1] * (desloc - w)),
                  (b[0] + nb[0] * (desloc + w), b[1] + nb[1] * (desloc + w)), (a[0] + na[0] * (desloc + w), a[1] + na[1] * (desloc + w))]
        anel = [deM(*c) for c in cantos]
        return [anel + [anel[0]]]
    return f


def quad_curvo(na, nb, deM):
    def f(a, b, off_a, off_b, off_a2, off_b2):
        cantos = [(a[0] + na[0] * off_a, a[1] + na[1] * off_a), (b[0] + nb[0] * off_b, b[1] + nb[1] * off_b),
                  (b[0] + nb[0] * off_b2, b[1] + nb[1] * off_b2), (a[0] + na[0] * off_a2, a[1] + na[1] * off_a2)]
        anel = [deM(*c) for c in cantos]
        return [anel + [anel[0]]]
    return f


def gerar(cfg):
    vias = cfg['vias']
    todos = [c for v in vias for c in v['coords']]
    lat0 = sum(c[1] for c in todos) / len(todos)
    lon0 = sum(c[0] for c in todos) / len(todos)
    paraM, deM = conversor(lat0, lon0)
    alt = perfil(vias, cfg, paraM)
    esp, larg, vao = cfg['espessura_m'], cfg['largura_m'], cfg['vao_pilares_m']
    feats = []

    def peca(tipo, aneis, base, topo, cantos=None, **extra):
        """cantos: (bases, topos) por vértice do anel, para peças inclinadas."""
        props = {'tipo': tipo, 'base_m': round(base, 2), 'altura_m': round(max(topo, base + 0.05), 2), 'cor_hex': COR[tipo], **extra}
        if cantos:
            bs, ts = cantos
            props['bases_m'] = [round(max(0.0, b), 2) for b in bs]
            props['topos_m'] = [round(max(t, b), 2) for b, t in zip(bs, ts)]
        feats.append({'type': 'Feature', 'properties': props, 'geometry': {'type': 'Polygon', 'coordinates': aneis}})

    def ab(ha, hb):
        # faixa(): cantos na ordem [a-esq, b-esq, b-dir, a-dir]
        return [ha, hb, hb, ha]

    def quad(a, b, off_a, off_b, off_a2, off_b2):
        """Quadrilátero entre dois deslocamentos laterais que podem mudar de a para b (talude).
        Ordem: [a-interno, b-interno, b-externo, a-externo]."""
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1
        nx, ny = -dy / L, dx / L
        cantos = [(a[0] + nx * off_a, a[1] + ny * off_a), (b[0] + nx * off_b, b[1] + ny * off_b),
                  (b[0] + nx * off_b2, b[1] + ny * off_b2), (a[0] + nx * off_a2, a[1] + ny * off_a2)]
        anel = [deM(*c) for c in cantos]
        return [anel + [anel[0]]]

    # Pista de cada via (em metros): onde duas alças se juntam, a mureta de uma não pode
    # atravessar o asfalto da outra (antes saíam paredes no meio da pista nas junções).
    from shapely.geometry import LineString, Point
    pistas = {}
    for v in vias:
        if v['tags'].get('highway') in ('primary', 'busway') or max(alt[v['osm']]) <= 0.05:
            continue
        pistas[v['osm']] = LineString([paraM(*c) for c in v['coords']]).buffer(larg / 2 - 0.5, cap_style=2)

    def sobre_outra_pista(osm, ponto):
        pt = Point(ponto)
        return any(o != osm and g.contains(pt) for o, g in pistas.items())

    for v in vias:
        if v['tags'].get('highway') in ('primary', 'busway'):
            continue
        hs = alt[v['osm']]
        if max(hs) <= 0.05:
            continue
        m0 = [paraM(*c) for c in v['coords']]
        # Curva suave (08/12): o OSM dá a alça em poucos vértices, e cada trecho reto virava uma
        # caixa; nas curvas sobravam cunhas abertas por fora e caixas sobrepostas por dentro. Agora
        # a linha (com a altura junto) é arredondada (Chaikin), refeita a cada ~5 m, e cada peça usa
        # a normal média do vértice: peças vizinhas dividem a mesma aresta, sem fresta nem dobra.
        m, hs = suavizar(m0, hs)
        ns = normais(m)
        for i in range(1, len(m)):
            for k in (i,):  # um pedaço por trecho (a linha já vem refeita a cada ~5 m)
                p, q = m[i - 1], m[i]
                fx, qd = faixa_curva(ns[i - 1], ns[i], deM), quad_curvo(ns[i - 1], ns[i], deM)
                ha, hb = hs[i - 1], hs[i]
                h = (ha + hb) / 2
                if max(ha, hb) <= 0.05:
                    continue
                ponte = bool(v['tags'].get('bridge'))
                if ponte:
                    # Tabuleiro: pavimento escuro em cima, viga de concreto clara embaixo (a face que se vê da rodovia).
                    peca('viga', fx(p, q, larg + 0.3, deM), h - esp, h - 0.12, (ab(ha - esp, hb - esp), ab(ha - 0.12, hb - 0.12)), osm=v['osm'])
                    peca('tabuleiro', fx(p, q, larg, deM), h - 0.12, h, (ab(ha - 0.12, hb - 0.12), ab(ha, hb)), osm=v['osm'])
                else:
                    # Rampa em aterro: pavimento por cima de um núcleo de terra e, dos dois lados, um
                    # talude de grama inclinado (~1:1,5) do pé da pista até o chão.
                    peca('tabuleiro', fx(p, q, larg, deM), max(0.0, h - 0.25), h, (ab(max(0.0, ha - 0.25), max(0.0, hb - 0.25)), ab(ha, hb)), osm=v['osm'])
                    ta, tb = max(0.0, ha - 0.25), max(0.0, hb - 0.25)
                    if max(ta, tb) > 0.05:
                        peca('aterro', fx(p, q, larg, deM), 0, h - 0.25, ([0, 0, 0, 0], ab(ta, tb)))
                        aba_a, aba_b = 1.5 * ta + 0.3, 1.5 * tb + 0.3
                        for lado in (-1, 1):
                            # talude do lado em que outra alça encosta: ficaria por cima da pista dela
                            mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
                            ddx, ddy = q[0] - p[0], q[1] - p[1]
                            LL = math.hypot(ddx, ddy) or 1
                            if sobre_outra_pista(v['osm'], (mx - ddy / LL * lado * (larg / 2 + 1.0), my + ddx / LL * lado * (larg / 2 + 1.0))):
                                continue
                            peca('aterro', qd(p, q, lado * larg / 2, lado * larg / 2, lado * (larg / 2 + aba_a), lado * (larg / 2 + aba_b)),
                                 0, h - 0.25, ([0, 0, 0, 0], [ta, tb, 0, 0]))
                dx_, dy_ = q[0] - p[0], q[1] - p[1]
                L_ = math.hypot(dx_, dy_) or 1
                for lado in (-1, 1):
                    meio = ((p[0] + q[0]) / 2 - dy_ / L_ * lado * (larg / 2 - 0.2), (p[1] + q[1]) / 2 + dx_ / L_ * lado * (larg / 2 - 0.2))
                    if sobre_outra_pista(v['osm'], meio):
                        continue
                    peca('defensa', fx(p, q, 0.4, deM, lado * (larg / 2 - 0.2)), h, h + 0.9, (ab(ha, hb), ab(ha + 0.9, hb + 0.9)))
                    # Nas alças em aterro alto, guard-rail metálico sobre a mureta (vídeo 3, 7:24).
                    if not ponte and h > 2.0:
                        peca('guarda', fx(p, q, 0.12, deM, lado * (larg / 2 - 0.2)), h + 0.9, h + 1.25, (ab(ha + 0.9, hb + 0.9), ab(ha + 1.25, hb + 1.25)))
                # Faixa pintada no meio (tracejada): só um pedaço sim, outro não.
                if k % 2 == 0:
                    peca('faixa', fx(p, q, 0.15, deM), h, h + 0.02, (ab(ha, hb), ab(ha + 0.02, hb + 0.02)))
        if v['tags'].get('bridge'):
            from shapely.geometry import LineString
            linha = LineString(m)
            # Pilares-parede onde a ponte passa sobre os canteiros: entre as pistas e o corredor do BRT.
            eixos = [LineString([paraM(*c) for c in w['coords']]) for w in vias if w['tags'].get('highway') in ('primary', 'busway')]
            cruz = sorted({round(linha.project(x), 1) for e_ in eixos for x in [linha.intersection(e_)]
                           if not x.is_empty and x.geom_type == 'Point'})
            apoios = [(cruz[i] + cruz[i + 1]) / 2 for i in range(len(cruz) - 1) if cruz[i + 1] - cruz[i] > 4]
            if not apoios:
                apoios = [linha.length / 3, 2 * linha.length / 3]
            for s_ in apoios:
                c = linha.interpolate(s_)
                a_, b_ = linha.interpolate(max(0, s_ - 0.75)), linha.interpolate(min(linha.length, s_ + 0.75))
                peca('pilar', faixa((a_.x, a_.y), (b_.x, b_.y), larg - 1.0, deM), 0, cfg['altura_tabuleiro_m'] - esp)
            # Encontros: muro de concreto nas pontas, uma rampa inclinada (alto junto à ponte, chão
            # 4 m para fora), no lugar dos quatro degraus de antes.
            H0 = cfg['altura_tabuleiro_m'] - esp
            for a, b in ((m[0], m[1]), (m[-1], m[-2])):
                dx, dy = b[0] - a[0], b[1] - a[1]
                L = math.hypot(dx, dy) or 1
                p2 = (a[0] - dx / L * 4.2, a[1] - dy / L * 4.2)
                peca('encontro', faixa(a, p2, larg + 1.6, deM), 0, H0 / 2, ([0, 0, 0, 0], ab(H0, 0.0)))
    # Letreiro de boas-vindas: na face externa de cada alça, centrado onde ela cruza a rodovia.
    letreiros = []
    cfg_l = cfg.get('letreiro')
    if cfg_l:
        from shapely.geometry import LineString
        rodovias = [LineString([paraM(*c) for c in v['coords']]) for v in vias if v['tags'].get('highway') == 'primary']
        pontes = [v for v in vias if v['tags'].get('bridge')]
        centro_par = None
        if len(pontes) >= 2:
            ms = [[paraM(*c) for c in v['coords']] for v in pontes]
            centro_par = (sum(p[0] for m in ms for p in m) / sum(len(m) for m in ms), sum(p[1] for m in ms for p in m) / sum(len(m) for m in ms))
        for v in pontes:
            m = [paraM(*c) for c in v['coords']]
            linha = LineString(m)
            cruz = [linha.intersection(r) for r in rodovias]
            cruz = [c for c in cruz if not c.is_empty and c.geom_type == 'Point']
            ponto = cruz[0] if cruz else linha.interpolate(0.5, normalized=True)
            s0 = linha.project(ponto)
            a_, b_ = linha.interpolate(max(0, s0 - 1)), linha.interpolate(min(linha.length, s0 + 1))
            dx, dy = b_.x - a_.x, b_.y - a_.y
            L = math.hypot(dx, dy) or 1
            nx, ny = -dy / L, dx / L
            # Lado de fora: longe da outra alça (o par fica lado a lado).
            if centro_par and (nx * (centro_par[0] - ponto.x) + ny * (centro_par[1] - ponto.y)) > 0:
                nx, ny = -nx, -ny
            # Só a face sudoeste (a nordeste, na foto do Street View, não tem letreiro).
            if cfg_l.get('faces') == 'sudoeste' and (nx + ny) > 0:
                continue
            off = larg / 2 + 0.25
            meio = (ponto.x + nx * off, ponto.y + ny * off)
            h = cfg['altura_tabuleiro_m']
            comp = cfg_l['comprimento_m']
            a2 = (meio[0] - dx / L * comp / 2, meio[1] - dy / L * comp / 2)
            b2 = (meio[0] + dx / L * comp / 2, meio[1] + dy / L * comp / 2)
            peca('letreiro', faixa(a2, b2, 0.3, deM), h - esp - 0.2, h - esp - 0.2 + cfg_l['altura_m'] + 0.9)
            letreiros.append({'lngLat': deM(*meio), 'altura_m': round(h + 0.2, 2), 'texto': cfg_l['texto'],
                              'cor_fundo': cfg_l['cor_fundo'], 'cor_texto': cfg_l['cor_texto']})
    return {'type': 'FeatureCollection', 'properties': {'fonte': '© colaboradores do OpenStreetMap (ODbL); alturas estimadas', 'letreiros': letreiros},
            'features': feats}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--config', default=str(RAIZ / 'config/viaduto.json'))
    ap.add_argument('--saida', default=str(RAIZ / 'frontend/public/assets/data/viaduto.geojson'))
    args = ap.parse_args()
    geo = gerar(json.loads(Path(args.config).read_text(encoding='utf-8')))
    Path(args.saida).write_text(json.dumps(geo, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    cont = {}
    for f in geo['features']:
        cont[f['properties']['tipo']] = cont.get(f['properties']['tipo'], 0) + 1
    print(cont, 'altura máx', max(f['properties']['altura_m'] for f in geo['features']))


if __name__ == '__main__':
    main()
