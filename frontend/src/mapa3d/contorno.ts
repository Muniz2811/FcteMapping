/* Contorno 2.5D (o traço marrom dos prédios) para o que não é prédio: árvores, carros, postes e
   o trânsito. Técnica do "casco invertido": uma cópia da malha, só com as faces de trás, inchada
   ao longo das normais suavizadas e pintada de marrom; o que sobra em volta da peça vira o traço.

   Barato: uma chamada de desenho a mais por malha instanciada (as instâncias são as mesmas, o
   casco lê a mesma instanceMatrix), sem pós-processamento. A espessura é em pixels: o vértice
   anda proporcional à distância até a câmera, então o traço não engorda de perto nem some de
   longe. Some na névoa como o resto da cena. */
import * as THREE from 'three';

/** Metros por pixel a 1 m da câmera: 2·tan(fov/2) / altura da tela. Atualizado pela cena. */
export const PIXEL = {value: .0012};

export const COR_CONTORNO = '#4a3426';

/** Normais "médias" por posição: nas quinas das malhas facetadas o casco não abre buraco. */
function normaisSuaves(g: THREE.BufferGeometry): Float32Array {
  const pos = g.attributes.position as THREE.BufferAttribute, nor = g.attributes.normal as THREE.BufferAttribute;
  const soma = new Map<string, [number, number, number]>();
  const chave = (i: number) => `${Math.round(pos.getX(i) * 500)},${Math.round(pos.getY(i) * 500)},${Math.round(pos.getZ(i) * 500)}`;
  for (let i = 0; i < pos.count; i++) {
    const k = chave(i), s = soma.get(k) || [0, 0, 0];
    s[0] += nor.getX(i); s[1] += nor.getY(i); s[2] += nor.getZ(i);
    soma.set(k, s);
  }
  const saida = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = soma.get(chave(i))!, l = Math.hypot(x, y, z) || 1;
    saida.set([x / l, y / l, z / l], i * 3);
  }
  return saida;
}

const VENTO = `
  float alto = max(position.y - 1.8, 0.0);
  vec2 sem = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
  float fase = uTempo * 1.4 + sem.x * .07 + sem.y * .05;
  p.x += sin(fase) * .14 * alto;
  p.z += cos(fase * .8) * .09 * alto;`;

interface Opcoes {
  /** Espessura do traço em pixels de tela. */
  px?: number;
  /** Limite em metros (peças finas, como postes, não viram um borrão de longe). */
  maximo?: number;
  /** Mesmo balanço do vento das copas (cena.ts: árvores). */
  tempo?: {value: number};
  cor?: string;
}

function materialContorno({px = 1.4, maximo = .5, tempo, cor = COR_CONTORNO}: Opcoes): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: true, clipping: true,   // corte da maquete (recorte.ts)
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {uCor: {value: new THREE.Color(cor)}, uPx: {value: px}, uMax: {value: maximo}, uTempo: {value: 0}}]),
    // uniformes compartilhados entram depois do merge (o merge clona os valores)
    vertexShader: `
      attribute vec3 normalContorno;
      uniform float uPx; uniform float uMax; uniform float uPixel; uniform float uTempo;
      #include <fog_pars_vertex>
      #include <clipping_planes_pars_vertex>
      void main() {
        vec3 p = position;
        ${tempo ? '#ifdef USE_INSTANCING' + VENTO + '\n#endif' : ''}
        #ifdef USE_INSTANCING
          mat4 m = modelMatrix * instanceMatrix;
        #else
          mat4 m = modelMatrix;
        #endif
        vec4 mundo = m * vec4(p, 1.0);
        vec3 n = normalize(mat3(m) * normalContorno);
        float d = distance(mundo.xyz, cameraPosition);
        mundo.xyz += n * min(uMax, d * uPixel * uPx);
        vec4 mvPosition = viewMatrix * mundo;
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 uCor;
      #include <fog_pars_fragment>
      #include <clipping_planes_pars_fragment>
      void main() {
        #include <clipping_planes_fragment>
        gl_FragColor = vec4(uCor, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

/** Põe o contorno numa malha (instanciada ou não). Devolve o casco, já filho da malha. */
export function contornar(malha: THREE.Mesh, opcoes: Opcoes = {}): THREE.Mesh {
  const g = malha.geometry.clone();
  for (const nome of Object.keys(g.attributes)) if (nome !== 'position' && nome !== 'normal') g.deleteAttribute(nome);
  if (!g.attributes.normal) g.computeVertexNormals();
  g.setAttribute('normalContorno', new THREE.BufferAttribute(normaisSuaves(g), 3));
  g.deleteAttribute('normal');
  const mat = materialContorno(opcoes);
  mat.uniforms.uPixel = PIXEL;
  if (opcoes.tempo) mat.uniforms.uTempo = opcoes.tempo;
  let casco: THREE.Mesh;
  if (malha instanceof THREE.InstancedMesh) {
    const im = new THREE.InstancedMesh(g, mat, malha.instanceMatrix.count);
    im.instanceMatrix = malha.instanceMatrix;   // as mesmas instâncias (carros andando também)
    im.count = malha.count;
    // a malha pode mudar a contagem (trânsito) e mexer as instâncias: segue a dona a cada quadro
    im.onBeforeRender = () => { im.count = malha.count; };
    casco = im;
  } else casco = new THREE.Mesh(g, mat);
  casco.frustumCulled = false;
  casco.castShadow = false;
  casco.receiveShadow = false;
  casco.name = 'contorno';
  malha.add(casco);
  return casco;
}
