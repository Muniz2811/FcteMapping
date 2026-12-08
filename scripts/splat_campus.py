"""Medidas do campus tiradas do splat 3D do voo de drone (Gaussian Splatting, arquivo .ply).

Uso:
    python -m scripts.splat_campus --ply lablivre_voo-drone-campus_splat-completo_v2.ply
                                   [--saida config/splat_campus.json] [--imagens docs/splat] [--aplicar]

O .ply (cerca de 700 MB, 3 milhões de gaussianas) fica fora do Git: passe o caminho dele.
Só precisa de numpy, opencv e shapely, que já estão no requirements.

Georreferência (config/splat_georef.json): o splat sai do treino num quadro próprio, sem
escala nem norte. O eixo -y dele é o "para cima"; x e z formam o chão. A transformação
(escala, rotação e deslocamento) leva (x, z) a metros locais (leste, norte) a partir de
ORIGEM e foi ajustada em duas etapas: três prédios de referência (UED, UAC e LDTEA, centroide
do contorno do campus.geojson) e depois a sobreposição de todos os contornos de prédio com os
telhados vistos no splat. A mesma escala vale na vertical.

O que sai em config/splat_campus.json:
- arvores: cada copa (posição, raio e altura acima do chão), pelo máximo local da altura
  sobre o chão nas manchas verdes, fora dos prédios;
- predios: altura medida do telhado (mediana e p90) de cada contorno do campus.geojson,
  com a altura que o mapa usa hoje, para conferir;
- sem_contorno: volumes acima de 2,2 m que não são copa nem caem num contorno do mapa
  (prédio novo, galpão ou cobertura que falta no OSM);
- chao: grade de 5 m com a cota do chão (relativa ao chão médio da UAC) e a cobertura,
  isto é, onde o splat tem detalhe bastante para valer mais que o satélite.

--imagens grava a ortofoto (norte para cima), a altura sobre o chão e uma prancha de
conferência com contornos, copas e volumes sem contorno.
--aplicar confere as árvores do frontend/public/assets/data/chao.geojson com o splat
(conferir_arvores): dentro da cobertura, copa vista no splat fica com raio e altura medidos,
árvore que o splat não vê sai e copa que faltava entra. Arbustos (raio até 1,3 m) ficam.
"""
import argparse
import json
import math
from pathlib import Path

import cv2
import numpy as np

RAIZ = Path(__file__).resolve().parents[1]
GEOREF = RAIZ / 'config' / 'splat_georef.json'
SAIDA = RAIZ / 'config' / 'splat_campus.json'
CAMPUS = RAIZ / 'frontend' / 'public' / 'assets' / 'data' / 'campus.geojson'
CHAO = RAIZ / 'frontend' / 'public' / 'assets' / 'data' / 'chao.geojson'
EXTERIORES = RAIZ / 'frontend' / 'public' / 'assets' / 'data' / 'exteriores.geojson'
ARVORES_A_OLHO = RAIZ / 'config' / 'arvores_splat.json'
RES = 0.5           # m por pixel da grade de trabalho (o splat tem ~4 pontos opacos por m² no campus)
CAIXA_M = (-260.0, -300.0, 260.0, 220.0)  # oeste, sul, leste, norte em metros a partir da ORIGEM
OPACIDADE_MIN = 0.15
ESCALA_MAX = 0.01    # tamanho máximo da gaussiana, em unidades do splat (~3 m)
ARBUSTO_M = 1.3
COBERTURA_MIN = 0.6


# ----------------------------------------------------------------------------- quadro

class Quadro:
    """Metros locais (leste, norte) a partir de ORIGEM e a grade de pixels (linha 0 ao norte)."""

    def __init__(self, georef):
        self.lon0, self.lat0 = georef['origem']
        self.kx = 111_320 * math.cos(math.radians(self.lat0))
        self.ky = 110_574
        t = georef['transformacao']
        self.s, self.th, self.t = t['escala_m'], math.radians(t['rotacao_graus']), np.array(t['deslocamento_m'])
        self.espelho = t.get('espelho', 1)
        o, s, l, n = CAIXA_M
        self.o, self.n = o, n
        self.w, self.h = int((l - o) / RES), int((n - s) / RES)

    def en(self, x, z):
        c, s = math.cos(self.th), math.sin(self.th)
        z = z * self.espelho
        return self.s * (c * x - s * z) + self.t[0], self.s * (s * x + c * z) + self.t[1]

    def m(self, lon, lat):
        return (lon - self.lon0) * self.kx, (lat - self.lat0) * self.ky

    def ll(self, e, n):
        return [round(float(self.lon0 + e / self.kx), 7), round(float(self.lat0 + n / self.ky), 7)]

    def px(self, e, n):
        return (np.asarray(e) - self.o) / RES, (self.n - np.asarray(n)) / RES

    def de_px(self, c, r):
        return self.o + (np.asarray(c) + .5) * RES, self.n - (np.asarray(r) + .5) * RES

    def poligono_px(self, anel):
        e, n = zip(*(self.m(*p) for p in anel))
        c, r = self.px(e, n)
        return np.round(np.stack([c, r], 1) * 4).astype(np.int32)  # shift=2 no fillPoly


# ----------------------------------------------------------------------------- leitura

def ler_ply(caminho):
    with open(caminho, 'rb') as f:
        cab = b''
        while not cab.endswith(b'end_header\n'):
            linha = f.readline()
            if not linha:
                raise ValueError('cabeçalho PLY sem end_header')
            cab += linha
    linhas = cab.decode('ascii').splitlines()
    if 'format binary_little_endian 1.0' not in linhas:
        raise ValueError('esperava PLY binário little-endian')
    n = int(next(l for l in linhas if l.startswith('element vertex')).split()[-1])
    nomes = [l.split()[-1] for l in linhas if l.startswith('property')]
    if any(l.split()[1] != 'float' for l in linhas if l.startswith('property')):
        raise ValueError('esperava só propriedades float')
    return np.memmap(caminho, dtype=np.dtype([(k, '<f4') for k in nomes]), mode='r', offset=len(cab), shape=(n,))


def pontos(ply, q):
    """Gaussianas opacas e pequenas, em metros (leste, norte, cima), com cor e opacidade."""
    op = 1 / (1 + np.exp(-ply['opacity'].astype(np.float64)))
    esc = np.exp(np.maximum(np.maximum(ply['scale_0'], ply['scale_1']), ply['scale_2']).astype(np.float64))
    ok = (op > OPACIDADE_MIN) & (esc < ESCALA_MAX)
    x, y, z = (ply[k][ok].astype(np.float64) for k in 'xyz')
    e, n = q.en(x, z)
    u = -y * q.s
    cor = np.clip(.5 + .28209479 * np.stack([ply['f_dc_0'][ok], ply['f_dc_1'][ok], ply['f_dc_2'][ok]], 1), 0, 1)
    c, r = q.px(e, n)
    c, r = c.astype(np.int64), r.astype(np.int64)
    dentro = (c >= 0) & (r >= 0) & (c < q.w) & (r < q.h)
    return r[dentro] * q.w + c[dentro], u[dentro], cor[dentro], op[ok][dentro]


# ----------------------------------------------------------------------------- grades

def enesimo(idx, valor, tamanho, k, de_cima):
    """k-ésimo valor (0 = extremo) por célula, do mais alto (de_cima) ou do mais baixo.
    Célula com menos de k+1 pontos fica com o extremo; vazia, NaN. O k > 0 descarta
    gaussianas soltas (flutuantes) que o treino deixa acima e abaixo das superfícies."""
    ordem = np.lexsort((-valor if de_cima else valor, idx))
    i, v = idx[ordem], valor[ordem]
    inicio = np.r_[True, i[1:] != i[:-1]]
    pos = np.arange(len(i))
    rank = pos - np.maximum.accumulate(np.where(inicio, pos, 0))
    saida = np.full(tamanho, np.nan)
    saida[i[inicio]] = v[inicio]
    saida[i[rank == k]] = v[rank == k]
    return saida


def preencher(a):
    """NaN vira o valor do pixel válido mais perto."""
    vazio = np.isnan(a)
    if not vazio.any():
        return a
    _, rot = cv2.distanceTransformWithLabels(vazio.astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    valor = np.zeros(rot.max() + 1)
    valor[rot[~vazio]] = a[~vazio]
    return valor[rot]


def disco(raio_px):
    r = max(1, int(round(raio_px)))
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))


def mascara_predios(q, campus, folga_m=0.0):
    m = np.zeros((q.h, q.w), np.uint8)
    for f in campus['features']:
        if f['properties'].get('tipo') in ('predio', 'quadra') and f['geometry']['type'] == 'Polygon':
            cv2.fillPoly(m, [q.poligono_px(f['geometry']['coordinates'][0])], 1, shift=2)
    if folga_m:
        m = cv2.dilate(m, disco(folga_m / RES))
    return m.astype(bool)


def superficie_modelo(q, campus):
    """Altura do que o mapa 3D já desenha em cada pixel: peças do exteriores.geojson e,
    nos prédios sem exterior modelado, a extrusão do campus.geojson."""
    z = np.zeros((q.h, q.w), np.float32)
    feicoes = [f for f in campus['features'] if f['properties'].get('tipo') == 'predio']
    if EXTERIORES.exists():
        feicoes += json.loads(EXTERIORES.read_text(encoding='utf-8'))['features']
    if CHAO.exists():
        # Peças do chão que o chao3d levanta: pergolado solar e o canteiro de obras (a obra
        # mexe no terreno; o que estiver lá dentro não é prédio que falta).
        for f in json.loads(CHAO.read_text(encoding='utf-8'))['features']:
            t = f['properties'].get('tipo')
            if t in ('pergola_solar', 'area_obra'):
                feicoes.append({'properties': {'altura_m': f['properties'].get('altura_m', 3.0)}, 'geometry': f['geometry']})
    for f in feicoes:
        p, g = f['properties'], f['geometry']
        topo = p.get('altura_m', p.get('altura'))
        if not topo or g['type'] not in ('Polygon', 'MultiPolygon'):
            continue
        for aneis in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
            m = np.zeros((q.h, q.w), np.uint8)
            cv2.fillPoly(m, [q.poligono_px(aneis[0])], 1, shift=2)
            for furo in aneis[1:]:
                cv2.fillPoly(m, [q.poligono_px(furo)], 0, shift=2)
            z = np.where(m.astype(bool), np.maximum(z, topo), z)
    return z


def grades(q, idx, u, cor, op, campus):
    tam = q.w * q.h
    topo = enesimo(idx, u, tam, 1, True).reshape(q.h, q.w)
    base = enesimo(idx, u, tam, 1, False).reshape(q.h, q.w)
    cont = np.bincount(idx, minlength=tam).reshape(q.h, q.w)
    soma = np.zeros((tam, 3))
    for k in range(3):
        soma[:, k] = np.bincount(idx, weights=cor[:, k] * op, minlength=tam)
    peso = np.bincount(idx, weights=op, minlength=tam)
    rgb = (soma / np.maximum(peso, 1e-9)[:, None]).reshape(q.h, q.w, 3)

    # Cobertura: onde a maioria das células, numa janela de 6 m, tem pontos (perto do voo o
    # splat é denso; na borda sobram gaussianas esparsas que não descrevem a superfície).
    cheia = cv2.blur((cont >= 1).astype(np.float32), (int(6 / RES),) * 2)
    cobertura = cv2.morphologyEx((cheia > COBERTURA_MIN).astype(np.uint8), cv2.MORPH_OPEN, disco(4 / RES)).astype(bool)

    topo = cv2.medianBlur(preencher(topo).astype(np.float32), 3)

    # Chão: mediana dos pontos de baixo em células de 2 m (o mínimo pegava gaussianas soltas
    # abaixo do solo), sem os prédios do mapa (preenchidos pelo entorno); fechamento de 3 m
    # (tapa os buracos que sobram), abertura de 12 m (tira copas e galpões) e suavização de 4 m.
    k = int(2 / RES)
    hh, ww = q.h // k, q.w // k
    b = base[:hh * k, :ww * k].reshape(hh, k, ww, k).transpose(0, 2, 1, 3).reshape(hh, ww, k * k)
    vazio = np.isnan(b).all(axis=2)
    b = np.nanmedian(np.where(vazio[..., None], 0, b), axis=2)
    b[vazio] = np.nan
    pred = cv2.resize(mascara_predios(q, campus, 3.0).astype(np.uint8), (ww, hh), interpolation=cv2.INTER_NEAREST)
    b[pred.astype(bool)] = np.nan
    b = cv2.medianBlur(preencher(b).astype(np.float32), 5)
    b = cv2.morphologyEx(b, cv2.MORPH_CLOSE, disco(3 / (RES * k)))
    chao = cv2.morphologyEx(b, cv2.MORPH_OPEN, disco(12 / (RES * k)))
    chao = cv2.GaussianBlur(chao, (0, 0), 4 / (RES * k))
    chao = cv2.resize(chao, (q.w, q.h), interpolation=cv2.INTER_LINEAR)
    return {'topo': topo, 'chao': chao, 'altura': topo - chao, 'rgb': rgb.astype(np.float32),
            'cobertura': cobertura}


# ----------------------------------------------------------------------------- medidas

def verde(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    soma = r + g + b + 1e-6
    return (2 * g - r - b) / soma


def copas(q, G, predios):
    """Árvores: máximos locais da altura sobre o chão nas manchas verdes fora dos prédios.
    Cada pixel da copa vai para o pico mais perto; raio pela área, altura pelo p95."""
    alt = cv2.GaussianBlur(G['altura'], (0, 0), .75 / RES)
    veg = (alt > 1.8) & (cv2.GaussianBlur(verde(G['rgb']), (0, 0), .5 / RES) > .02) & ~predios & G['cobertura']
    veg = cv2.morphologyEx(veg.astype(np.uint8), cv2.MORPH_OPEN, disco(.5 / RES)).astype(bool)
    pico = (alt == cv2.dilate(alt, disco(2.0 / RES))) & veg & (alt > 2.5)
    nrot, marcas = cv2.connectedComponents(pico.astype(np.uint8))
    dist, rot = cv2.distanceTransformWithLabels((marcas == 0).astype(np.uint8), cv2.DIST_L2, 5,
                                                labelType=cv2.DIST_LABEL_CCOMP)
    # labelType CCOMP numera os componentes de zeros (os picos) na ordem da varredura.
    rot_para_pico = np.zeros(rot.max() + 1, np.int32)
    rot_para_pico[rot[marcas > 0]] = marcas[marcas > 0]
    dono = np.where(veg & (dist * RES < 7.0), rot_para_pico[rot], 0)
    area = np.bincount(dono.ravel(), minlength=nrot) * RES * RES
    arvores = []
    for k in range(1, nrot):
        if area[k] < 3.0:
            continue
        rr, cc = np.nonzero(marcas == k)
        r0, c0 = rr.mean(), cc.mean()
        cop = dono == k
        h = float(np.percentile(G['altura'][cop], 95))
        raio = math.sqrt(area[k] / math.pi)
        e, n = q.de_px(c0, r0)
        arvores.append({'ponto': q.ll(e, n), 'raio_m': round(min(9.0, max(1.0, raio)), 1),
                        'altura_m': round(min(25.0, h), 1)})
    return arvores


def arvores_a_olho(caminho=ARVORES_A_OLHO):
    """Copas que a busca pela cor verde perde (floradas brancas), marcadas na ortofoto."""
    if not caminho.exists():
        return []
    return [{'ponto': p, 'raio_m': g['raio_m'], 'altura_m': g['altura_m']}
            for g in json.loads(caminho.read_text(encoding='utf-8'))['grupos'] for p in g['pontos']]


def moda(v, passo=.25):
    """Altura mais frequente (histograma de 25 cm alisado): a laje ou o piso dominante."""
    if len(v) < 20:
        return float('nan')
    bordas = np.arange(v.min(), v.max() + passo, passo)
    if len(bordas) < 3:
        return float(np.median(v))
    h, _ = np.histogram(v, bordas)
    h = np.convolve(h, [1, 2, 3, 2, 1], 'same')
    return float(bordas[h.argmax()] + passo / 2)


def medir_predios(q, G, campus, modelo, idx, u):
    """Altura do telhado de cada contorno: moda dos pontos de cima menos a moda dos pontos
    do chão num anel de 4 a 12 m em volta (fora de prédio desenhado e de copa). Não depende
    da grade de chão, que perto de paredes e flutuantes erra 1 a 3 m."""
    verdes = cv2.GaussianBlur(verde(G['rgb']), (0, 0), 1 / RES) > .03
    livre = ~cv2.dilate((modelo > .5).astype(np.uint8), disco(2 / RES)).astype(bool) & ~verdes
    saida = []
    for f in campus['features']:
        p = f['properties']
        if p.get('tipo') not in ('predio', 'quadra') or f['geometry']['type'] != 'Polygon':
            continue
        m = np.zeros((q.h, q.w), np.uint8)
        cv2.fillPoly(m, [q.poligono_px(f['geometry']['coordinates'][0])], 1, shift=2)
        dentro = cv2.erode(m, disco(1.0 / RES)).astype(bool) & G['cobertura']
        anel = cv2.dilate(m, disco(12 / RES)).astype(bool) & ~cv2.dilate(m, disco(4 / RES)).astype(bool) & livre
        if dentro.sum() * RES * RES < 4 or anel.sum() * RES * RES < 15:
            continue
        cima = u[dentro.ravel()[idx]]
        chao = u[anel.ravel()[idx]]
        cima = cima[cima > np.median(cima)]
        chao = chao[chao < np.percentile(chao, 60)]
        z0, z1 = moda(chao), moda(cima)
        if math.isnan(z0) or math.isnan(z1):
            continue
        saida.append({'id': p.get('id'), 'predio': p.get('predio'), 'nome': p.get('nome'),
                      'altura_mapa_m': p.get('altura'),
                      'modelo_mediana_m': round(float(np.median(modelo[dentro])), 1),
                      'telhado_m': round(z1 - z0, 1),
                      'telhado_p90_m': round(float(np.percentile(cima, 90)) - z0, 1),
                      'pontos_telhado': int(len(cima)), 'pontos_chao': int(len(chao))})
    return saida


def sem_contorno(q, G, modelo, arvores_px):
    """Volumes elevados que não são copa nem estão desenhados no mapa 3D."""
    v = verde(G['rgb'])
    desenhado = cv2.dilate((modelo > 1.0).astype(np.uint8), disco(1.5 / RES)).astype(bool)
    alto = (G['altura'] > 2.2) & (cv2.GaussianBlur(v, (0, 0), 1 / RES) < .03) & G['cobertura'] & ~desenhado & ~arvores_px
    alto = cv2.morphologyEx(alto.astype(np.uint8), cv2.MORPH_OPEN, disco(1.0 / RES))
    alto = cv2.morphologyEx(alto, cv2.MORPH_CLOSE, disco(1.0 / RES))
    n, rot, est, _ = cv2.connectedComponentsWithStats(alto)
    saida = []
    for k in range(1, n):
        area = est[k, cv2.CC_STAT_AREA] * RES * RES
        if area < 20:
            continue
        cont, _ = cv2.findContours((rot == k).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        (cx, cy), (w, h), ang = cv2.minAreaRect(max(cont, key=cv2.contourArea))
        if min(w, h) * RES < 1.5:
            continue  # muro, meio-fio, alambrado: fino demais para volume
        caixa = cv2.boxPoints(((cx, cy), (w, h), ang))
        e, n_ = q.de_px(caixa[:, 0] - .5, caixa[:, 1] - .5)
        anel = [q.ll(a, b) for a, b in zip(e, n_)]
        a = G['altura'][rot == k]
        saida.append({'contorno': anel + [anel[0]], 'area_m2': round(float(area)),
                      'lados_m': sorted([round(float(w * RES), 1), round(float(h * RES), 1)]),
                      'altura_mediana_m': round(float(np.median(a)), 1),
                      'altura_p90_m': round(float(np.percentile(a, 90)), 1),
                      'preenchimento': round(float((rot == k).sum() / max(1.0, w * h)), 2)})
    return sorted(saida, key=lambda s: -s['area_m2'])


def grade_chao(q, G, campus, passo_m=5.0):
    """Cota do chão a cada 5 m, relativa à mediana do chão em volta da UAC."""
    uac = next(f for f in campus['features'] if f['properties'].get('predio') == 'uac')
    m = np.zeros((q.h, q.w), np.uint8)
    cv2.fillPoly(m, [q.poligono_px(uac['geometry']['coordinates'][0])], 1, shift=2)
    anel = cv2.dilate(m, disco(8 / RES)).astype(bool) & ~cv2.dilate(m, disco(2 / RES)).astype(bool)
    ref = float(np.median(G['chao'][anel]))
    k = int(passo_m / RES)
    hh, ww = q.h // k, q.w // k
    z = G['chao'][:hh * k, :ww * k].reshape(hh, k, ww, k).mean(axis=(1, 3)) - ref
    cob = G['cobertura'][:hh * k, :ww * k].reshape(hh, k, ww, k).mean(axis=(1, 3)) > .5
    return {'passo_m': passo_m, 'referencia': 'chão em volta da UAC = 0 m',
            'noroeste': q.ll(q.o, q.n), 'linhas': hh, 'colunas': ww,
            'cota_m': [[round(float(v), 1) if c else None for v, c in zip(lz, lc)] for lz, lc in zip(z, cob)]}


def contorno_cobertura(q, cob):
    cont, _ = cv2.findContours(cv2.morphologyEx(cob.astype(np.uint8), cv2.MORPH_CLOSE, disco(6 / RES)),
                               cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    c = max(cont, key=cv2.contourArea)
    c = cv2.approxPolyDP(c, 2 / RES, True)[:, 0, :]
    e, n = q.de_px(c[:, 0], c[:, 1])
    anel = [q.ll(a, b) for a, b in zip(e, n)]
    return anel + [anel[0]]


# ----------------------------------------------------------------------------- árvores no chão

def conferir_arvores(feicoes, splat):
    """Troca, dentro da cobertura do splat, as árvores adivinhadas pela cor do satélite pelas
    copas medidas. Devolve (feições novas, resumo)."""
    from shapely.geometry import Point, Polygon
    cobertura = Polygon(splat['cobertura'])
    lat0 = splat['cobertura'][0][1]
    kx, ky = 111_320 * math.cos(math.radians(lat0)), 110_574
    copas = [dict(a) for a in splat['arvores']]
    usadas = [False] * len(copas)
    grade = {}
    for i, a in enumerate(copas):
        grade.setdefault((int(a['ponto'][0] * kx / 10), int(a['ponto'][1] * ky / 10)), []).append(i)
    saida, resumo = [], {'confirmadas': 0, 'retiradas': 0, 'novas': 0, 'arbustos_mantidos': 0, 'fora_da_cobertura': 0}
    for f in feicoes:
        p = f['properties']
        if p.get('tipo') != 'arvore':
            saida.append(f)
            continue
        if p.get('fonte') == 'splat':
            continue  # de uma conferência anterior: as copas de agora entram de novo no fim
        x, y = f['geometry']['coordinates']
        if not cobertura.contains(Point(x, y)):
            resumo['fora_da_cobertura'] += 1
            saida.append(f)
            continue
        if p.get('raio_m', 2) <= ARBUSTO_M:
            resumo['arbustos_mantidos'] += 1
            saida.append(f)
            continue
        gx, gy = int(x * kx / 10), int(y * ky / 10)
        melhor, dmin = None, 1e9
        for i in (j for a in (-1, 0, 1) for b in (-1, 0, 1) for j in grade.get((gx + a, gy + b), [])):
            if usadas[i]:
                continue
            c = copas[i]['ponto']
            d = math.hypot((x - c[0]) * kx, (y - c[1]) * ky)
            if d < max(2.5, .8 * copas[i]['raio_m']) and d < dmin:
                melhor, dmin = i, d
        if melhor is None:
            resumo['retiradas'] += 1
            continue
        usadas[melhor] = True
        c = copas[melhor]
        saida.append({'type': 'Feature', 'properties': {'tipo': 'arvore', 'raio_m': c['raio_m'], 'altura_m': c['altura_m'],
                                                        'fonte': 'splat'},
                      'geometry': {'type': 'Point', 'coordinates': c['ponto']}})
        resumo['confirmadas'] += 1
    for i, c in enumerate(copas):
        if not usadas[i]:
            saida.append({'type': 'Feature', 'properties': {'tipo': 'arvore', 'raio_m': c['raio_m'], 'altura_m': c['altura_m'],
                                                            'fonte': 'splat'},
                          'geometry': {'type': 'Point', 'coordinates': c['ponto']}})
            resumo['novas'] += 1
    return saida, resumo


# ----------------------------------------------------------------------------- imagens

def imagens(q, G, campus, splat, pasta):
    pasta = Path(pasta)
    pasta.mkdir(parents=True, exist_ok=True)
    rgb = np.clip(G['rgb'] * 1.6, 0, 1)
    rgb[~G['cobertura']] *= .35
    orto = (rgb[..., ::-1] * 255).astype(np.uint8)
    cv2.imwrite(str(pasta / 'ortofoto.jpg'), orto, [cv2.IMWRITE_JPEG_QUALITY, 82])
    alt = np.clip(G['altura'] / 20, 0, 1)
    cv2.imwrite(str(pasta / 'altura_sobre_chao.jpg'),
                cv2.applyColorMap((alt * 255).astype(np.uint8), cv2.COLORMAP_VIRIDIS), [cv2.IMWRITE_JPEG_QUALITY, 82])
    # Diferença splat - modelo onde há volume (vermelho: o splat é mais alto; azul: o modelo).
    dif = np.where((G['altura'] > 1.5) | (G['modelo'] > 1.0), G['altura'] - G['modelo'], 0)
    dif[~G['cobertura']] = 0
    cinza = cv2.cvtColor(orto, cv2.COLOR_BGR2GRAY)
    base = cv2.cvtColor((cinza * .5).astype(np.uint8), cv2.COLOR_GRAY2BGR).astype(np.float32)
    k = np.clip(np.abs(dif) / 5, 0, 1)[..., None]
    cor = np.where((dif > 0)[..., None], np.array([40, 40, 255], np.float32), np.array([255, 120, 40], np.float32))
    cv2.imwrite(str(pasta / 'diferenca_modelo.jpg'), (base * (1 - k) + cor * k).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 82])
    prancha = orto.copy()
    for f in campus['features']:
        t = f['properties'].get('tipo')
        if f['geometry']['type'] == 'Polygon' and t in ('predio', 'quadra', 'estacionamento'):
            cor = {'predio': (60, 60, 255), 'quadra': (60, 220, 60), 'estacionamento': (255, 160, 60)}[t]
            cv2.polylines(prancha, [q.poligono_px(f['geometry']['coordinates'][0])], True, cor, 2, cv2.LINE_AA, shift=2)
    for s in splat['sem_contorno']:
        cv2.polylines(prancha, [q.poligono_px(s['contorno'])], True, (0, 220, 255), 2, cv2.LINE_AA, shift=2)
    for a in splat['arvores']:
        c = q.poligono_px([a['ponto']])[0] / 4
        cv2.circle(prancha, (int(c[0]), int(c[1])), max(2, int(a['raio_m'] / RES)), (80, 255, 120), 1, cv2.LINE_AA)
    cv2.polylines(prancha, [q.poligono_px(splat['cobertura'])], True, (255, 255, 255), 1, cv2.LINE_AA, shift=2)
    cv2.imwrite(str(pasta / 'conferencia.jpg'), prancha, [cv2.IMWRITE_JPEG_QUALITY, 82])


# ----------------------------------------------------------------------------- principal

def medir(ply_caminho, georef):
    q = Quadro(georef)
    campus = json.loads(CAMPUS.read_text(encoding='utf-8'))
    idx, u, cor, op = pontos(ler_ply(ply_caminho), q)
    G = grades(q, idx, u, cor, op, campus)
    predios = mascara_predios(q, campus, 1.0)
    modelo = superficie_modelo(q, campus)
    G['modelo'] = modelo
    arv = copas(q, G, predios | (modelo > 1.0)) + arvores_a_olho()
    arv_px = np.zeros((q.h, q.w), np.uint8)
    for a in arv:
        c = q.poligono_px([a['ponto']])[0] / 4
        cv2.circle(arv_px, (int(c[0]), int(c[1])), int(a['raio_m'] / RES) + 2, 1, -1)
    splat = {
        '_comentario': 'Gerado por scripts/splat_campus.py a partir do splat do voo de drone (config/splat_georef.json). '
                       'Alturas em metros acima do chão; posições em lon/lat.',
        'fonte': georef['fonte'],
        'cobertura': contorno_cobertura(q, G['cobertura']),
        'arvores': arv,
        'predios': medir_predios(q, G, campus, modelo, idx, u),
        'sem_contorno': sem_contorno(q, G, modelo, arv_px.astype(bool)),
        'chao': grade_chao(q, G, campus),
    }
    return q, G, campus, splat


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--ply', required=True)
    ap.add_argument('--saida', default=str(SAIDA))
    ap.add_argument('--imagens')
    ap.add_argument('--aplicar', action='store_true', help='confere as árvores do chao.geojson com o splat')
    args = ap.parse_args()
    georef = json.loads(GEOREF.read_text(encoding='utf-8'))
    q, G, campus, splat = medir(args.ply, georef)
    # newline='\n': no Windows o write_text trocaria por \r\n.
    Path(args.saida).write_text(json.dumps(splat, ensure_ascii=False, indent=1) + '\n', encoding='utf-8', newline='\n')
    print(f"{len(splat['arvores'])} copas, {len(splat['predios'])} prédios medidos, "
          f"{len(splat['sem_contorno'])} volumes sem contorno -> {args.saida}")
    if args.imagens:
        imagens(q, G, campus, splat, args.imagens)
    if args.aplicar:
        chao = json.loads(CHAO.read_text(encoding='utf-8'))
        chao['features'], resumo = conferir_arvores(chao['features'], splat)
        CHAO.write_text(json.dumps(chao, ensure_ascii=False, separators=(',', ':')), encoding='utf-8', newline='\n')
        print('árvores do chão:', resumo)


if __name__ == '__main__':
    main()
