/* Comida 3D no prato. Os modelos em `real/` foram gerados de fotos livres do Wikimedia Commons
   com o TRELLIS (CREDITOS.md); o que ainda falta vem do Food Kit da Kenney (CC0,
   LICENSE-Kenney.txt). Arroz e feijão também são de foto (um prato feito brasileiro); purê,
   farofa e feijão tropeiro continuam como montinhos (prato3d.ts).

   O modelo de cada item sai do nome do cardápio. Carrega uma vez por arquivo (cache) e cada
   porção usa um clone (geometria e textura compartilhadas). A porção nasce vazia e o modelo entra
   quando chega: quem desenha só precisa chamar `pronto`. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {tem} from './prato.ts';

export interface Modelo {arquivo: string; quantos?: number; tamanho?: number; giro?: number; cor?: number; clarear?: number}

const BASE = '/assets/comida/';
/** Modelos gerados de foto: quanto clarear a cor e quanto a textura acende sozinha (emissiva). */
const CLAREAR_FOTO = 1.3, ACENDER_FOTO = .28;

/* Roxo (repolho, alface), vermelho-escuro (beterraba) e afins: a cor multiplica a textura da foto. */
const ROXO = 0x9a5fb0, BETERRABA = 0xb0305a, ESCURO = 0x8a6a55;

/** Qual modelo usar para um item do grupo; null = continua o desenho feito à mão.
    `real/` = gerado de foto (TRELLIS, CREDITOS.md); sem prefixo = Food Kit da Kenney. */
export function modeloDe(grupo: string, nome: string, categoria = ''): Modelo | null {
  const n = nome;
  switch (grupo) {
    case 'arroz':
      // (09/12) montinho de arroz branco de um prato feito (foto CC0); integral/parboilizado tinge de bege
      return {arquivo: 'real/arroz', tamanho: .95, cor: tem(n, /integral|parboil/) ? 0xd8c29a : undefined};
    case 'feijao':
      // feijão tropeiro é outro prato (farofa): continua o desenho feito à mão
      if (tem(n, /tropeiro/)) return null;
      return {arquivo: 'real/feijao', tamanho: .95, cor: tem(n, /preto|feijoada/) ? 0x4a3a3a : undefined};
    case 'pao':
      if (tem(n, /cuscuz/)) return {arquivo: 'real/cuscuz', tamanho: .75};
      if (tem(n, /croissant/)) return {arquivo: 'croissant', quantos: 2};
      if (tem(n, /forma|integral|torrada|fatia/)) return {arquivo: 'real/torrada', quantos: 2, tamanho: .55, cor: tem(n, /integral/) ? ESCURO : undefined};
      if (tem(n, /sanduiche|misto/)) return {arquivo: 'sandwich'};
      if (tem(n, /bolo|muffin/)) return {arquivo: 'muffin', quantos: 2};
      return {arquivo: 'real/pao-frances', quantos: 2, tamanho: .6};         // pão francês, pão de sal
    case 'fruta':
      if (tem(n, /banana/)) return {arquivo: 'real/banana', tamanho: .8};
      if (tem(n, /maca/)) return {arquivo: 'real/maca', tamanho: .6};
      if (tem(n, /laranja|tangerina|mexerica|ponkan/)) return {arquivo: 'real/laranja', quantos: 2, tamanho: .5};
      if (tem(n, /pera/)) return {arquivo: 'pear'};
      if (tem(n, /uva/)) return {arquivo: 'grapes'};
      if (tem(n, /abacaxi/)) return {arquivo: 'real/abacaxi', tamanho: .75};
      if (tem(n, /melao/)) return {arquivo: 'real/melao', tamanho: .8};
      if (tem(n, /morango/)) return {arquivo: 'strawberry', quantos: 3, tamanho: .4};
      if (tem(n, /melancia/)) return {arquivo: 'real/melancia', tamanho: .8};
      if (tem(n, /cereja|acerola/)) return {arquivo: 'cherries'};
      return null;
    case 'complemento':
      if (tem(n, /queijo|mussarela|minas/)) return {arquivo: 'real/queijo', tamanho: .8};
      if (tem(n, /presunto|peito de peru|mortadela|bacon/)) return {arquivo: 'real/presunto', tamanho: .8};
      if (tem(n, /ovo mexido|ovos mexidos/)) return {arquivo: 'real/ovos-mexidos', tamanho: .8};
      if (tem(n, /manteiga|margarina/)) return {arquivo: 'real/manteiga', tamanho: .8};
      if (tem(n, /pasta|pate|requeijao|homus|hummus/)) return {arquivo: 'real/pasta', tamanho: .6, cor: tem(n, /cenoura|abobora/) ? 0xf0a050 : tem(n, /beterraba/) ? BETERRABA : tem(n, /ervas|verde|abacate/) ? 0xa8d080 : undefined};
      if (tem(n, /ovo cozido/)) return {arquivo: 'egg-half', quantos: 2, tamanho: .5};
      if (tem(n, /ovo/)) return {arquivo: 'egg-cooked'};
      return null;
    case 'proteina':
      if (tem(n, /ovo mexido|ovos mexidos/)) return {arquivo: 'real/ovos-mexidos', tamanho: .9};
      if (tem(n, /omelete|fritada/)) return {arquivo: 'real/omelete', tamanho: .85};
      if (tem(n, /sopa|caldo|canja/)) return {arquivo: 'real/sopa', tamanho: .95};
      if (tem(n, /ovo cozido/)) return {arquivo: 'egg-half', quantos: 2, tamanho: .5};
      if (tem(n, /ovo/)) return {arquivo: 'egg-cooked'};
      if (tem(n, /lasanha|gratinad|escondidinho|torta|panqueca|nhoque|canelone/)) return {arquivo: 'real/lasanha', tamanho: .9};
      if (tem(n, /risot/)) return {arquivo: 'real/risoto', tamanho: .95};
      if (tem(n, /recheada|recheado/)) return {arquivo: 'real/abobrinha-recheada', tamanho: .95};
      if (tem(n, /macarr|espaguete|yakisoba|talharim|penne|parafuso|massa/)) return {arquivo: 'real/macarrao', tamanho: .95};
      if (tem(n, /peixe|tilapia|merluza|pescada|sardinha|atum|cacao/)) return {arquivo: tem(n, /empanad|frito|milanesa|crocante/) ? 'real/peixe-empanado' : 'real/peixe', tamanho: .95};
      if (tem(n, /desfiad/)) return {arquivo: 'real/desfiado', tamanho: .95, cor: tem(n, /carne/) ? ESCURO : undefined};
      if (tem(n, /linguica|salsicha|calabresa/)) return {arquivo: 'meat-sausage', quantos: 2};
      if (tem(n, /suin|porco|lombo|pernil|costelinha/)) return {arquivo: 'real/suino', tamanho: .95};
      if (tem(n, /coxa|sobrecoxa|assado|peru/) && tem(n, /frango|peru|coxa/)) return {arquivo: 'real/frango-coxa', tamanho: .9};
      if (tem(n, /hamburguer|almondega|bolinho|kafta/)) return {arquivo: 'real/hamburguer-soja', quantos: tem(n, /almondega|bolinho/) ? 3 : 1, tamanho: tem(n, /almondega|bolinho/) ? .45 : .8};
      if (tem(n, /lentilha|grao de bico|ervilha|feijao branco|graos/)) return {arquivo: 'real/graos', tamanho: .95};
      // soja em pedaços ("proteína de soja acebolada") parece isca de carne no prato
      if (tem(n, /isca|tiras|carne de sol|acebolad|xadrez|soja|tofu|proteina texturizada/)) return {arquivo: 'real/carne-tiras', tamanho: .95};
      if (tem(n, /frango/)) return {arquivo: 'real/desfiado', tamanho: .95};
      if (tem(n, /carne|bovin|acem|patinho|musculo|cozido|picadinho|goulash|estrogonofe|strogonoff|bife|file|alcatra/)) return {arquivo: 'real/carne-molho', tamanho: .95};
      if (tem(n, /legume|vegetais|refogad|jardineira|seleta|ratatouille|vegano|vegetariano/)) return {arquivo: 'real/legumes', tamanho: .95};
      return null;
    case 'legume':
    case 'guarnicao':
      if (tem(n, /sopa|caldo|canja/)) return {arquivo: 'real/sopa', tamanho: .95};
      if (tem(n, /cuscuz/)) return {arquivo: 'real/cuscuz', tamanho: .75};
      if (tem(n, /batata doce/)) return {arquivo: 'real/batata-doce', tamanho: .8};
      if (tem(n, /batata frita|fritas/)) return {arquivo: 'fries'};
      if (tem(n, /batata/) && !tem(n, /pure/)) return {arquivo: 'real/batatas', tamanho: .9};
      if (tem(n, /abobora|moranga/)) return {arquivo: 'real/abobora', tamanho: .9};
      if (tem(n, /vagem|chuchu/)) return {arquivo: 'real/vagem', tamanho: .9};
      if (tem(n, /abobrinha|berinjela/)) return {arquivo: 'real/abobrinha', tamanho: .9};
      if (tem(n, /macarr|espaguete|yakisoba|talharim|massa/)) return {arquivo: 'real/macarrao', tamanho: .9};
      if (tem(n, /brocolis/)) return {arquivo: 'broccoli', quantos: 3, tamanho: .45};
      if (tem(n, /couve.flor/)) return {arquivo: 'cauliflower', quantos: 2, tamanho: .5};
      if (tem(n, /milho/)) return {arquivo: 'corn', quantos: 2, tamanho: .6};
      if (tem(n, /cogumelo|champignon/)) return {arquivo: 'mushroom-half', quantos: 3, tamanho: .35};
      if (tem(n, /legume|refogad|seleta|jardineira|cenoura|beterraba|ratatouille/)) return {arquivo: 'real/legumes', tamanho: .9};
      return null;
    case 'salada':
      if (tem(n, /repolho/)) return {arquivo: 'real/repolho', tamanho: .9, cor: tem(n, /roxo/) ? ROXO : undefined};
      if (tem(n, /cenoura|beterraba|ralad/)) return {arquivo: 'real/cenoura', tamanho: .85, cor: tem(n, /beterraba/) ? BETERRABA : undefined};
      if (tem(n, /tomate/) && !tem(n, /alface|folhas|mista/)) return {arquivo: 'real/tomate', tamanho: .8};
      if (tem(n, /cebola/)) return {arquivo: 'onion-half', quantos: 2, tamanho: .4};
      return {arquivo: 'real/folhas', tamanho: .95, cor: tem(n, /roxa/) ? ROXO : undefined};
    case 'extra':
      if (categoria === 'bebida' && tem(n, /cafe/) && !tem(n, /leite/)) return {arquivo: 'real/xicara-cafe', tamanho: .62};
      if (categoria === 'bebida' && tem(n, /cafe|leite|achocolatado/)) return {arquivo: 'cup-coffee', tamanho: .58};
      if (categoria === 'bebida' && tem(n, /\bcha\b|mate/)) return {arquivo: 'cup-tea', tamanho: .58};
      if (categoria === 'bebida') return null;   // copo de suco: o copo de vidro feito à mão
      if (tem(n, /salada de fruta/)) return {arquivo: 'real/salada-frutas', tamanho: .5};
      if (tem(n, /brigadeiro|docinho|beijinho|cajuzinho|bombom/)) return {arquivo: 'real/docinho', quantos: 3, tamanho: .22};
      if (tem(n, /sopa|caldo|canja/)) return {arquivo: 'real/sopa', tamanho: .55};
      if (tem(n, /pudim|flan/)) return {arquivo: 'pudding', tamanho: .42};
      if (tem(n, /bolo/)) return {arquivo: 'cake', tamanho: .45};
      if (tem(n, /biscoito|cookie|bolacha/)) return {arquivo: 'cookie', quantos: 2, tamanho: .3};
      if (tem(n, /sorvete|picole/)) return {arquivo: 'ice-cream-cup', tamanho: .4};
      if (tem(n, /rosquinha|donut/)) return {arquivo: 'donut', tamanho: .4};
      if (tem(n, /banana/)) return {arquivo: 'real/banana', tamanho: .55};
      if (tem(n, /maca/)) return {arquivo: 'real/maca', tamanho: .32};
      if (tem(n, /laranja|tangerina|mexerica/)) return {arquivo: 'real/laranja', tamanho: .3};
      if (tem(n, /melancia/)) return {arquivo: 'real/melancia', tamanho: .4};
      return null;
    default:
      return null;
  }
}

/** Repolho roxo e afins (`cor`) e modelo escuro demais (`clarear`), num material próprio da porção.
    Modelo do kit (paleta de cores numa textura) troca a cor inteira: multiplicar o verde pelo roxo
    dava azul-escuro. Modelo gerado (foto) multiplica, para manter o desenho da textura. */
function tingir(o: THREE.Object3D, m: Modelo) {
  const gerado = m.arquivo.startsWith('real/');
  o.traverse((x) => {
    const malha = x as THREE.Mesh;
    if (!malha.isMesh) return;
    const mat = (malha.material as THREE.MeshStandardMaterial).clone();
    if (m.cor !== undefined && gerado) mat.color.multiply(new THREE.Color(m.cor));
    else if (m.cor !== undefined) { mat.map = null; mat.color.set(m.cor); }
    if (m.clarear) mat.color.multiplyScalar(m.clarear);
    malha.material = mat;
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
        // modelos gerados (real/): sem normais no arquivo e material com brilho de metal
        if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
        if (arquivo.startsWith('real/')) {
          const mat = m.material as THREE.MeshStandardMaterial;
          mat.metalness = 0; mat.roughness = Math.max(mat.roughness, .6);
          // (09/12) a textura do TRELLIS vem com a luz da foto já "assada" e escura; no prato,
          // sob o sol da cena, a comida ficava apagada. Clareia a cor e acende um pouco a própria
          // textura (emissiva), para o lado na sombra não virar mancha preta.
          mat.color.multiplyScalar(CLAREAR_FOTO);
          if (mat.map) { mat.emissiveMap = mat.map; mat.emissive.setScalar(ACENDER_FOTO); }
        }
        m.userData.compartilhada = true;   // prato3d.ts não descarta geometria do cache
      });
      return g.scene;
    }).catch(() => null);
    cache.set(arquivo, p);
  }
  return p;
}

/**
 * Porção com o modelo do kit (ou `reserva`, se o arquivo não existir). `diametro` é o tamanho da porção no prato (unidades da cena);
 * o modelo é escalado para caber nele, assentado no prato e, se forem vários, arrumados juntos.
 */
export function porcaoModelo(m: Modelo, diametro: number, rnd: () => number, pronto: () => void, reserva?: () => THREE.Object3D): THREE.Group {
  const g = new THREE.Group();
  void carregar(m.arquivo).then((modelo) => {
    if (!modelo) {
      // modelo ainda não gerado (a fila de geração põe os arquivos aos poucos): o desenho feito à mão
      if (reserva) {
        g.add(reserva());
        const grupo = g.userData.grupo as string | undefined;
        if (grupo) g.traverse((o) => { o.userData.grupo = grupo; });
        pronto();
      }
      return;
    }
    const quantos = m.quantos || 1;
    const alvo = diametro * (m.tamanho ?? .85);
    const caixa = new THREE.Box3().setFromObject(modelo);
    const tam = caixa.getSize(new THREE.Vector3());
    const escala = alvo / Math.max(tam.x, tam.z, tam.y * .8, 1e-3);
    const centro = caixa.getCenter(new THREE.Vector3());
    const base = (m.giro ?? 0) + rnd() * Math.PI * 2;
    for (let i = 0; i < quantos; i++) {
      const c = modelo.clone(true);
      if (m.cor !== undefined || m.clarear) tingir(c, m);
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
        // o lado comprido fica perpendicular ao afastamento (antes ficava ao longo dele e os pães se encavalavam)
        if (tam.x > tam.z) peca.rotation.y += Math.PI / 2;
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
