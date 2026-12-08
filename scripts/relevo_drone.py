"""Aplica ao relevo publicado a correção medida no voo de drone (config/relevo_drone.json).

Uso:
    python -m scripts.relevo_drone

O Copernicus de 30 m alisa o campus numa rampa. O chão do splat do voo de 13/11/2026 mostra
o platô do campus e o talude para o cerrado a sudoeste. A correção é a diferença local entre
os dois, em metros, numa grade de ~6 m (ver o _comentario do arquivo).

Regras:
- só vale dentro do lote do campus (config/campus_poligonal.json), com transição de 25 m: a
  DF-480 e o viaduto têm modelo próprio (aterro e rampas) e não podem subir ou descer;
- sob cada prédio a correção é a média dela no contorno, para o patamar continuar plano;
- roda uma vez sobre os blocos gerados por scripts.relevo: o info.json guarda a marca
  "drone" e o script recusa aplicar de novo (gere o relevo outra vez para refazer).
"""
import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parents[1]
DADOS = RAIZ / 'frontend/public/assets/data'
RELEVO = DADOS / 'relevo'
TRANSICAO_M = 25.0
SUBIDA_MAX_M = 0.6


def grade_de_correcao():
    cfg = json.loads((RAIZ / 'config/relevo_drone.json').read_text(encoding='utf-8'))
    dz = np.array(cfg['dz'], np.float32)
    lon0, lat0, dlon, dlat = cfg['lon0'], cfg['lat0'], cfg['passo_lon'], cfg['passo_lat']
    h, w = dz.shape
    kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
    passo_m = abs(dlon) * kx

    def px(lon, lat):
        return (np.asarray(lon) - lon0) / dlon, (np.asarray(lat) - lat0) / dlat

    # Peso do lote: 1 dentro, cai a 0 em TRANSICAO_M para fora.
    lote = json.loads((RAIZ / 'config/campus_poligonal.json').read_text(encoding='utf-8'))['coordinates']
    m = np.zeros((h, w), np.uint8)
    cx, cy = px([p[0] for p in lote], [p[1] for p in lote])
    cv2.fillPoly(m, [np.round(np.stack([cx, cy], 1)).astype(np.int32)], 1)
    fora = cv2.distanceTransform((1 - m).astype(np.uint8), cv2.DIST_L2, 5) * passo_m
    peso = np.clip(1 - fora / TRANSICAO_M, 0, 1)
    dz = dz * peso
    # Junto à DF-480 o splat sobe junto com a pista (a faixa toda está acima do DEM), mas a pista
    # fica fora do lote e não é corrigida: subir só o lado do campus criaria um degrau falso.
    # A subida fica limitada; a descida (talude para o cerrado) vale inteira.
    dz = np.minimum(dz, SUBIDA_MAX_M)
    # Patamar: dentro de cada prédio, a média da correção no contorno.
    campus = json.loads((DADOS / 'campus.geojson').read_text(encoding='utf-8'))
    for f in campus['features']:
        if f['properties'].get('tipo') not in ('predio', 'quadra') or f['geometry']['type'] != 'Polygon':
            continue
        anel = f['geometry']['coordinates'][0]
        mp = np.zeros((h, w), np.uint8)
        ax, ay = px([p[0] for p in anel], [p[1] for p in anel])
        cv2.fillPoly(mp, [np.round(np.stack([ax, ay], 1)).astype(np.int32)], 1)
        borda = cv2.dilate(mp, np.ones((3, 3), np.uint8)) > 0
        if borda.any():
            dz[cv2.dilate(mp, np.ones((2, 2), np.uint8)) > 0] = float(dz[borda].mean())
    return dz, px


def aplicar():
    info_p = RELEVO / 'info.json'
    info = json.loads(info_p.read_text(encoding='utf-8'))
    if info.get('drone'):
        raise SystemExit('Correção do drone já aplicada (relevo/info.json). Gere o relevo de novo com scripts.relevo antes.')
    dz, px = grade_de_correcao()
    h, w = dz.shape
    mexidos = 0
    for arq in sorted(RELEVO.glob('*/*/*.png')):
        z, x, y = (int(arq.parts[-3]), int(arq.parts[-2]), int(arq.stem))
        n = 2 ** z
        fx = x + (np.arange(256) + .5) / 256
        fy = y + (np.arange(256) + .5) / 256
        lon = fx / n * 360 - 180
        lat = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * fy / n))))
        LON, LAT = np.meshgrid(lon, lat)
        gx, gy = px(LON, LAT)
        if gx.max() < 0 or gy.max() < 0 or gx.min() > w - 1 or gy.min() > h - 1:
            continue
        v = cv2.remap(dz, gx.astype(np.float32), gy.astype(np.float32), cv2.INTER_LINEAR,
                      borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        if not np.any(np.abs(v) > .01):
            continue
        rgb = np.asarray(Image.open(arq).convert('RGB')).astype(np.float64)
        e = rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 + v
        r = np.floor(e / 256)
        g = np.floor(e - r * 256)
        b = np.round((e - r * 256 - g) * 256).clip(0, 255)
        Image.fromarray(np.stack([r, g, b], -1).astype(np.uint8), 'RGB').save(arq, optimize=True)
        mexidos += 1
    info['drone'] = {'fonte': 'config/relevo_drone.json (voo de drone de 13/11/2026)',
                     'dz_min_m': round(float(dz.min()), 2), 'dz_max_m': round(float(dz.max()), 2)}
    info_p.write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'{mexidos} blocos corrigidos; dz de {dz.min():.2f} a {dz.max():.2f} m')


if __name__ == '__main__':
    aplicar()
