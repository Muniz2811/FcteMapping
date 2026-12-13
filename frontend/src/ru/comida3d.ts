/* Comida pronta do Food Kit da Kenney (CC0, public/assets/comida, LICENSE-Kenney.txt), no lugar
   das porções modeladas à mão que tinham forma de alguma coisa (pão, banana, ovo, carnes,
   legumes, frutas, xícaras e sobremesas). Arroz, feijão, purê e farofa continuam como montinhos
   (prato3d.ts): o kit não tem, e montinho é o que eles são no prato.

   O modelo de cada item sai do nome do cardápio. Carrega uma vez por arquivo (cache) e cada
   porção usa um clone (geometria e textura compartilhadas). A porção nasce vazia e o modelo entra
   quando chega e avisa em `pronto` (prato3d.ts só serve quando todas avisaram). */
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {tem} from './prato.ts';

export interface Modelo {arquivo: string; quantos?: number; tamanho?: number; giro?: number; cor?: number}

const BASE = '/assets/comida/';

/** Qual modelo usar para um item do grupo; null = continua o desenho feito à mão. */
export function modeloDe(grupo: string, nome: string, categoria = ''): Modelo | null {
  const n = nome;
  switch (grupo) {
    case 'pao':
      if (tem(n, /cuscuz/)) return null;
      if (tem(n, /croissant/)) return {arquivo: 'croissant', quantos: 2};
      if (tem(n, /forma|integral|torrada|fatia/)) return {arquivo: 'bread', quantos: 2};
      if (tem(n, /sanduiche|misto/)) return {arquivo: 'sandwich'};
      if (tem(n, /bolo|muffin/)) return {arquivo: 'muffin', quantos: 2};
      return {arquivo: 'loaf-baguette', quantos: 2, tamanho: .62};         // pão francês, pão de sal
    case 'fruta':
      if (tem(n, /banana/)) return {arquivo: 'banana', tamanho: .75};
      if (tem(n, /maca/)) return {arquivo: 'apple'};
      if (tem(n, /laranja|tangerina|mexerica|ponkan/)) return {arquivo: 'orange', quantos: 2, tamanho: .55};
      if (tem(n, /pera/)) return {arquivo: 'pear'};
      if (tem(n, /uva/)) return {arquivo: 'grapes'};
      if (tem(n, /abacaxi/)) return {arquivo: 'pineapple'};
      if (tem(n, /morango/)) return {arquivo: 'strawberry', quantos: 3, tamanho: .4};
      if (tem(n, /melancia/)) return {arquivo: 'watermelon', tamanho: .8};
      if (tem(n, /cereja|acerola/)) return {arquivo: 'cherries'};
      return null;
    case 'complemento':
      if (tem(n, /queijo|mussarela|minas/)) return {arquivo: 'cheese-cut', tamanho: .8};
      if (tem(n, /presunto|peito de peru|mortadela|bacon/)) return {arquivo: 'bacon', quantos: 2};
      if (tem(n, /ovo mexido|ovos mexidos/)) return null;
      if (tem(n, /ovo cozido/)) return {arquivo: 'egg-half', quantos: 2, tamanho: .5};
      if (tem(n, /ovo/)) return {arquivo: 'egg-cooked'};
      return null;   // manteiga: o tablete no pires feito à mão
    case 'proteina':
      if (tem(n, /ovo mexido|omelete/)) return null;
      if (tem(n, /ovo cozido/)) return {arquivo: 'egg-half', quantos: 2, tamanho: .5};
      if (tem(n, /ovo/)) return {arquivo: 'egg-cooked'};
      if (tem(n, /peixe|tilapia|merluza|pescada|sardinha|atum/)) return {arquivo: 'fish', tamanho: 1.1};
      if (tem(n, /linguica|salsicha|calabresa/)) return {arquivo: 'meat-sausage', quantos: 2};
      if (tem(n, /costela|lombo/)) return {arquivo: 'meat-ribs'};
      if (tem(n, /hamburguer|almondega|carne moida|kafta/)) return {arquivo: 'meat-patty', quantos: tem(n, /almondega/) ? 3 : 1, tamanho: tem(n, /almondega/) ? .45 : .8};
      if (tem(n, /coxa|sobrecoxa|frango assado|peru/)) return {arquivo: 'turkey', tamanho: .9};
      if (tem(n, /soja|tofu|grao de bico|lentilha|vegano|vegetariano|proteina texturizada/)) return null;
      if (tem(n, /frango|carne|bife|file|acem|patinho|alcatra|picanha|suino|porco|bovina/)) return {arquivo: 'meat-cooked', tamanho: .8};
      return null;
    case 'legume':
    case 'guarnicao':
      if (tem(n, /brocolis/)) return {arquivo: 'broccoli', quantos: 3, tamanho: .45};
      if (tem(n, /couve.flor/)) return {arquivo: 'cauliflower', quantos: 2, tamanho: .5};
      if (tem(n, /cenoura/)) return {arquivo: 'carrot', quantos: 3, tamanho: .55};
      if (tem(n, /abobora|moranga/)) return {arquivo: 'pumpkin-basic', quantos: 2, tamanho: .45};
      if (tem(n, /berinjela/)) return {arquivo: 'eggplant', quantos: 2, tamanho: .55};
      if (tem(n, /milho/)) return {arquivo: 'corn', quantos: 2, tamanho: .6};
      if (tem(n, /beterraba/)) return {arquivo: 'beet', quantos: 2, tamanho: .45};
      if (tem(n, /cogumelo|champignon/)) return {arquivo: 'mushroom-half', quantos: 3, tamanho: .35};
      if (tem(n, /batata frita|fritas/)) return {arquivo: 'fries'};
      if (tem(n, /pimentao/)) return {arquivo: 'paprika-slice', quantos: 3, tamanho: .35};
      return null;
    case 'salada':
      if (tem(n, /tomate/) && !tem(n, /alface|folhas|mista/)) return {arquivo: 'tomato-slice', quantos: 4, tamanho: .35};
      if (tem(n, /repolho/)) return {arquivo: 'cabbage', tamanho: .55, cor: tem(n, /roxo/) ? 0xb070d8 : undefined};
      if (tem(n, /cebola/)) return {arquivo: 'onion-half', quantos: 2, tamanho: .4};
      return {arquivo: 'salad', tamanho: 1.05};
    case 'extra':
      if (categoria === 'bebida' && tem(n, /cafe|leite|achocolatado/)) return {arquivo: 'cup-coffee', tamanho: .58};
      if (categoria === 'bebida' && tem(n, /\bcha\b|mate/)) return {arquivo: 'cup-tea', tamanho: .58};
      if (categoria === 'bebida') return null;   // copo de suco: o copo de vidro feito à mão
      if (tem(n, /pudim|flan/)) return {arquivo: 'pudding', tamanho: .42};
      if (tem(n, /bolo/)) return {arquivo: 'cake', tamanho: .45};
      if (tem(n, /biscoito|cookie|bolacha/)) return {arquivo: 'cookie', quantos: 2, tamanho: .3};
      if (tem(n, /sorvete|picole/)) return {arquivo: 'ice-cream-cup', tamanho: .4};
      if (tem(n, /rosquinha|donut/)) return {arquivo: 'donut', tamanho: .4};
      if (tem(n, /banana/)) return {arquivo: 'banana', tamanho: .5};
      if (tem(n, /maca/)) return {arquivo: 'apple', tamanho: .32};
      if (tem(n, /laranja|tangerina|mexerica/)) return {arquivo: 'orange', tamanho: .3};
      return null;
    default:
      return null;
  }
}

/** Repolho roxo e afins: o mesmo modelo com a cor multiplicada (material próprio da porção). */
function tingir(o: THREE.Object3D, cor: number) {
  o.traverse((x) => {
    const m = x as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = (m.material as THREE.MeshStandardMaterial).clone();
    mat.color.multiply(new THREE.Color(cor));
    m.material = mat;
  });
}

const carregador = new GLTFLoader();
const cache = new Map<string, Promise<THREE.Object3D | null>>();
function carregar(arquivo: string): Promise<THREE.Object3D | null> {
  let p = cache.get(arquivo);
  if (!p) {
    p = carregador.loadAsync(`${BASE}${arquivo}.glb`).then((g) => {
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true; m.receiveShadow = true;
        m.userData.compartilhada = true;   // prato3d.ts não descarta geometria do cache
      });
      return g.scene;
    }).catch(() => null);
    cache.set(arquivo, p);
  }
  return p;
}

/**
 * Porção com o modelo do kit. `diametro` é o tamanho da porção no prato (unidades da cena);
 * o modelo é escalado para caber nele, assentado no prato e, se forem vários, arrumados juntos.
 */
export function porcaoModelo(m: Modelo, diametro: number, rnd: () => number, pronto: () => void): THREE.Group {
  const g = new THREE.Group();
  void carregar(m.arquivo).then((modelo) => {
    if (!modelo) { pronto(); return; }   // sem o arquivo: a porção fica de fora, mas ninguém espera por ela
    const quantos = m.quantos || 1;
    const alvo = diametro * (m.tamanho ?? .85);
    const caixa = new THREE.Box3().setFromObject(modelo);
    const tam = caixa.getSize(new THREE.Vector3());
    const escala = alvo / Math.max(tam.x, tam.z, tam.y * .8, 1e-3);
    const centro = caixa.getCenter(new THREE.Vector3());
    const base = (m.giro ?? 0) + rnd() * Math.PI * 2;
    for (let i = 0; i < quantos; i++) {
      const c = modelo.clone(true);
      if (m.cor !== undefined) tingir(c, m.cor);
      const peca = new THREE.Group();
      c.position.set(-centro.x, -caixa.min.y, -centro.z);
      peca.add(c);
      peca.scale.setScalar(escala);
      if (quantos === 2) {
        // dois: lado a lado, paralelos (pães, croissants), encostados pelo lado estreito
        const larg = Math.min(tam.x, tam.z) * escala * 1.08;
        peca.rotation.y = base + (rnd() - .5) * .15;
        const off = (i - .5) * larg;
        peca.position.set(Math.cos(base) * off, 0, -Math.sin(base) * off);
        if (tam.x < tam.z) peca.rotation.y += Math.PI / 2;
      } else {
        // um só no meio; três ou mais em roda, encostados
        const a = (i / quantos) * Math.PI * 2 + rnd() * .5, d = quantos > 1 ? alvo * .42 : 0;
        peca.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
        peca.rotation.y = (m.giro ?? 0) + rnd() * Math.PI * 2;
      }
      g.add(peca);
    }
    // o toque na porção acha o grupo pelos filhos (prato3d.ts: userData.grupo)
    const grupo = g.userData.grupo as string | undefined;
    if (grupo) g.traverse((o) => { o.userData.grupo = grupo; });
    pronto();
  });
  return g;
}
