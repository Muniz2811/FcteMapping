// O motor de rotas (frontend/src/campus/rotas.ts) montado no Node, com os mesmos arquivos que o
// servidor entrega. Usado por rotas_node.mjs e banheiro_node.mjs.
import {readFileSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
import path from 'node:path';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (p) => JSON.parse(readFileSync(path.join(RAIZ, p), 'utf8'));
export const importar = (p) => import(pathToFileURL(path.join(RAIZ, p)).href);
const {criarMotor} = await importar('frontend/src/campus/rotas.ts');

export const campus = ler('frontend/public/assets/data/campus.geojson');
const chao = ler('frontend/public/assets/data/chao.geojson');
export const plantas = new Map();
for (const item of ler('config/plantas/predios.json').predios) {
  if (!item.geojson) continue;
  const doc = ler(item.geojson);
  const predio = campus.features.find((f) => ['predio', 'quadra'].includes(f.properties.tipo) && f.properties.predio === item.id);
  if (!predio) continue;
  doc.features = doc.features.filter((f) => ['ambiente', 'piso', 'porta', 'parede', 'degrau', 'rampa_trecho', 'elemento_3d'].includes(f.properties.tipo));
  plantas.set(item.id, {id: item.id, nome: item.nome, doc, andares: doc.properties.andares, andar: 0, predio});
}
export const motor = criarMotor(campus, plantas, chao);
/** {predio: 'ued'} sem id é o prédio inteiro, como a origem "estou na UED" do chat. */
export const resolver = (x) => (x.predio && !x.id ? {tipo: 'predio', feicao: campus.features.find((f) => f.properties.predio === x.predio)} : x);
