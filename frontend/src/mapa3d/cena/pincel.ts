/* Pincel do mapa 3D: textura de pinceladas, tinta do céu sobre os materiais e o material toon. */
import * as THREE from 'three';

/* ---------------------------------------------------------------- pincel
   A variação de tinta vem de uma textura de ruído calculada uma vez (256 px, repete sem
   emenda): o shader faz duas leituras de textura por pixel em vez de calcular ruído. */
function texturaPincel(): THREE.Texture {
  const N = 256, dados = new Uint8Array(N * N * 4);
  const grade = (k: number) => { const g = new Float32Array(k * k); for (let i = 0; i < g.length; i++) g[i] = Math.random(); return g; };
  const amostra = (g: Float32Array, k: number, x: number, y: number) => {
    const fx = x * k, fy = y * k, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const v = (a: number, b: number) => g[((b % k) * k) + (a % k)];
    return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
  };
  const camadas = [4, 8, 16, 32].map((k) => ({k, g: grade(k)}));
  const fino = grade(64);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let m = 0, a = .5;
    for (const c of camadas) { m += a * amostra(c.g, c.k, x / N, y / N); a /= 2; }
    const i = (y * N + x) * 4;
    dados[i] = Math.round((m / .9375) * 255);
    dados[i + 1] = Math.round(amostra(fino, 64, x / N, y / N) * 255);   // traço fino
    dados[i + 3] = 255;
  }
  const t = new THREE.DataTexture(dados, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const PINCEL = texturaPincel();

type Uniformes = {uTempo: {value: number}};
export const uniformes: Uniformes = {uTempo: {value: 0}};

/* Noite e tempo fechado (clima): a tinta escurece só a luz difusa dentro do shader; o que
   brilha (janelas, lâmpadas, poços de luz) é somado depois e continua aceso. */
export const TINTA = {uTintaCor: {value: new THREE.Color('#ffffff')}, uTintaForca: {value: 0}, uJanelas: {value: 0}, uLampadas: {value: 0}};
export function comTinta(s: {uniforms: Record<string, unknown>; fragmentShader: string}, brilho = false) {
  Object.assign(s.uniforms, TINTA);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec3 uTintaCor;\nuniform float uTintaForca;\nuniform float uJanelas;\nuniform float uLampadas;' + (brilho ? '\nvarying float vBrilho;' : ''))
    .replace('#include <opaque_fragment>', `outgoingLight *= mix(vec3(1.0), uTintaCor, uTintaForca);
      ${brilho ? `outgoingLight += diffuseColor.rgb * 0.0 + (step(.5, vBrilho) * step(vBrilho, 1.5) * uJanelas * .45 * vec3(1.0, .78, .42) + step(1.5, vBrilho) * step(vBrilho, 2.5) * uLampadas * vec3(1.0, .93, .74)) * 1.15;` : ''}
      #include <opaque_fragment>`);
}

/** Material toon com pinceladas: manchas grandes + traços finos esticados (direção do "pincel"). */
export function toon(opcoes: THREE.MeshToonMaterialParameters, {escala = .045, forca = .14, tracos = .05} = {}): THREE.MeshToonMaterial {
  const m = new THREE.MeshToonMaterial({gradientMap: GRADIENTE, ...opcoes});
  m.onBeforeCompile = (s) => {
    s.uniforms.uPincel = {value: PINCEL};
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo;\nuniform sampler2D uPincel;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vMundo.xz + vec2(vMundo.y * .7);
        float mancha = texture2D(uPincel, q * ${(escala / 4).toFixed(5)}).r;
        float traco = texture2D(uPincel, vec2(q.x * .9 + q.y * .35, q.y * 6.0) * .016).g;
        diffuseColor.rgb *= ${(1 - forca / 2).toFixed(3)} + ${forca.toFixed(3)} * mancha + ${tracos.toFixed(3)} * (traco - .5);`);
    comTinta(s);
  };
  return m;
}

// Três faixas de luz (sombra, meio-tom, luz): o "cel shading" do anime.
export const GRADIENTE = (() => {
  const t = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
