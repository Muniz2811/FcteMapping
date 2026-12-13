/* Campus da capa e do capítulo "O app hoje": o mesmo mapa 2.5D do app, montado pelo mesmo Worker
   (mapa3d/construir.worker.ts) e pintado com as mesmas peças (toon, pinceladas, contorno, árvores, carros).
   Sem relevo: tudo fica no mesmo plano, numa escala menor que cabe na tomada da apresentação. */
import * as THREE from 'three';
import ConstruirWorker from '../../mapa3d/construir.worker.ts?worker';
import {GRADIENTE, toon, uniformes} from '../../mapa3d/cena/pincel.ts';
import {arvores, carros, malha, postes} from '../../mapa3d/cena/pecas.ts';
import {COR_CONTORNO} from '../../mapa3d/contorno.ts';
import {paraLocal} from '../../mapa3d/geo.ts';
import {CENTRO_BORDA} from '../../mapa3d/borda.ts';
import {dentroDaForma, formaDoConteudo, lateralDaMaquete, planosDoRecorte, recortarCena} from '../../mapa3d/recorte.ts';
import type {Geometria} from '../../mapa3d/cena.ts';
import {rotulo, type Palco} from '../palco.ts';
import {v, type Estacao} from './comum.ts';
import {esc} from '../../shared/texto.ts';

/** Raio, em unidades da apresentação, que o miolo do campus ocupa. */
const RAIO_MIOLO = 120;
const NOMES = /^(UAC|UED|LDTEA|RU|MESP)\b/i;

/** Põe os triângulos do chão na ordem das camadas (a altura de cada um: lote 2 cm, grama 6 cm, calçada 12 cm…),
    para pintar de baixo para cima. */
function emOrdemDeCamada(g: THREE.BufferGeometry) {
  const pos = g.getAttribute('position');
  const idx = g.index ? Array.from(g.index.array) : Array.from({length: pos.count}, (_, i) => i);
  const tri = Array.from({length: idx.length / 3}, (_, t) => t);
  const nivel = tri.map((t) => Math.min(pos.getY(idx[t * 3]), pos.getY(idx[t * 3 + 1]), pos.getY(idx[t * 3 + 2])));
  tri.sort((a, b) => nivel[a] - nivel[b] || a - b);
  const novo = new Uint32Array(idx.length);
  tri.forEach((t, k) => { novo[k * 3] = idx[t * 3]; novo[k * 3 + 1] = idx[t * 3 + 1]; novo[k * 3 + 2] = idx[t * 3 + 2]; });
  g.setIndex(new THREE.BufferAttribute(novo, 1));
}

function montar(): Promise<Geometria> {
  const w = new ConstruirWorker();
  return new Promise<Geometria>((ok, erro) => {
    w.onmessage = (e) => { w.terminate(); ok(e.data as Geometria); };
    w.onerror = (e) => { w.terminate(); erro(e); };
    w.postMessage('montar');
  });
}

export async function cenaCampus(p: Palco): Promise<Estacao & {subir(v: number): void}> {
  const g = new THREE.Group();
  p.cena.add(g);
  const geo = await montar();
  // O miolo (caixa dos prédios com modelo detalhado) fica no centro e com o raio da tomada.
  const [x0, z0, x1, z1] = geo.caixa;
  p.renderer.localClippingEnabled = true;
  const escala = RAIO_MIOLO / (Math.hypot(x1 - x0, z1 - z0) / 2);
  const mundo = new THREE.Group();
  mundo.scale.setScalar(escala);
  mundo.position.set(-(x0 + x1) / 2 * escala, 0, -(z0 + z1) / 2 * escala);
  g.add(mundo);

  // Maquete, como no app (recorte.ts): o campus vira um bloco de terra recortado onde acaba o conteúdo.
  const conteudo: [number, number][] = [];
  for (let i = 0; i < geo.predios.pos.length; i += 3 * 12) conteudo.push([geo.predios.pos[i], geo.predios.pos[i + 2]]);
  for (let i = 0; i < geo.carros.length; i += 3) conteudo.push([geo.carros[i], geo.carros[i + 1]]);
  for (const e of geo.edificios) for (const q of e.anel) conteudo.push(paraLocal(q));
  const [ccx, ccz] = paraLocal(CENTRO_BORDA);
  const forma = formaDoConteudo(conteudo.filter(([x, z]) => Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x - ccx, z - ccz) < 260), 22);
  const filtrar = (dados: Float32Array, passo: number, folga: number) => {
    const fica: number[] = [];
    for (let i = 0; i < dados.length; i += passo) if (dentroDaForma(forma, dados[i], dados[i + 1], folga)) for (let k = 0; k < passo; k++) fica.push(dados[i + k]);
    return new Float32Array(fica);
  };
  const lateral = lateralDaMaquete(forma, GRADIENTE, false);
  mundo.add(lateral);

  /* Chão em camadas, como no app (relevo.ts, chaoEmCamadas): grama, mata, barro e calçada ficam a 2 cm uma da
     outra e, na escala da apresentação, brigariam na profundidade (o chão piscava em manchas). Então o chão é
     pintado em ordem de camada, sem gravar profundidade, por cima de um fundo de cerrado; depois uma passada só
     de profundidade esconde o que fica embaixo dele, e prédios, árvores e carros testam contra ela. */
  const [bx0, bz0, bx1, bz1] = [Math.min(...forma.cantos.map((c) => c[0])), Math.min(...forma.cantos.map((c) => c[1])), Math.max(...forma.cantos.map((c) => c[0])), Math.max(...forma.cantos.map((c) => c[1]))];
  const cerrado = new THREE.Mesh(new THREE.PlaneGeometry(bx1 - bx0 + 40, bz1 - bz0 + 40).rotateX(-Math.PI / 2).translate((bx0 + bx1) / 2, 0, (bz0 + bz1) / 2),
    toon({color: '#a5be72', depthWrite: false}, {escala: .012, forca: .22, tracos: .06}));
  cerrado.renderOrder = -3; cerrado.receiveShadow = true;
  mundo.add(cerrado);
  const solo = malha(geo.solo, toon({vertexColors: true, depthWrite: false}, {escala: .06, forca: .16, tracos: .07}));
  emOrdemDeCamada(solo.geometry);
  solo.renderOrder = -2; solo.receiveShadow = true;
  const marcas = malha(geo.marcas, new THREE.MeshBasicMaterial({vertexColors: true, depthWrite: false}));
  marcas.renderOrder = -1;
  // Passada só de profundidade do chão e do cerrado: sem ela, a tampa de baixo da maquete (marrom) aparecia
  // por cima do cerrado onde não há polígono de chão.
  for (const geometria of [solo.geometry, cerrado.geometry]) {
    const profundidade = new THREE.Mesh(geometria, new THREE.MeshBasicMaterial({colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1}));
    profundidade.renderOrder = -.5;
    mundo.add(profundidade);
  }
  const predios = malha(geo.predios, new THREE.MeshToonMaterial({gradientMap: GRADIENTE, vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1}));
  predios.castShadow = true; predios.receiveShadow = true;
  const gl = new THREE.BufferGeometry();
  gl.setAttribute('position', new THREE.BufferAttribute(geo.linhas, 3));
  const linhas = new THREE.LineSegments(gl, new THREE.LineBasicMaterial({color: COR_CONTORNO, transparent: true, opacity: .55}));
  mundo.add(solo, marcas, predios, linhas);
  for (const extra of [arvores(filtrar(geo.arvores, 3, 2.5)), carros(filtrar(geo.carros, 3, 2), -1), postes(filtrar(geo.postes, 6, 1))]) if (extra) { extra.castShadow = true; mundo.add(extra); }

  // Corte: planos no mundo (o grupo está escalado e deslocado), em tudo menos na lateral.
  mundo.updateMatrixWorld(true);
  // Corte pelos lados (como no app) e também por baixo, rente ao chão: peças que no app descem até o relevo
  // (alambrado, bases) passariam por baixo da maquete plana e apareceriam como riscos fora dela.
  const planos = planosDoRecorte(forma).map((q) => q.applyMatrix4(mundo.matrixWorld));
  planos.push(new THREE.Plane(new THREE.Vector3(0, 1, 0), .05));
  recortarCena(mundo, planos, [lateral]);
  // O corte vale também para a sombra: sem isso, a cerca e o viaduto cortados ainda projetavam sombra fora da maquete.
  mundo.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const mat of m ? (Array.isArray(m) ? m : [m]) : []) if (mat.clippingPlanes) mat.clipShadows = true;
  });

  // Nomes dos prédios principais, como no mapa.
  const nomes: THREE.Object3D[] = [];
  for (const e of geo.edificios) {
    if (!NOMES.test(e.nome)) continue;
    const [x, z] = paraLocal(e.centro);
    const r = rotulo(`<b>${esc(e.nome.split(' - ')[0].slice(0, 22))}</b>`, 'r3d-predio');
    r.position.set(x, e.altura + 8, z);
    mundo.add(r); nomes.push(r);
  }

  // Entrada: os prédios sobem do chão (como na abertura do app) e os nomes aparecem depois.
  let alvo = 0, t0 = 0, relogio = 0;
  predios.scale.y = .001; linhas.scale.y = .001;
  p.aoQuadro((t) => {
    relogio = t;
    uniformes.uTempo.value = t;   // vento nas copas
    const k = alvo ? Math.min(1, Math.max(0, (t - t0) / 1.6)) : 0;
    const e = k >= 1 ? 1 : 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2;   // mola no fim
    predios.scale.y = Math.max(.001, e);
    linhas.scale.y = Math.max(.001, e);
    for (const r of nomes) r.visible = alvo > 0 && t - t0 > 1.8;
  });
  return {
    grupo: g, centro: v(0, 0, 0),
    passo() {},
    subir(x: number) { if (x && !alvo) t0 = relogio; alvo = x; },
  };
}
