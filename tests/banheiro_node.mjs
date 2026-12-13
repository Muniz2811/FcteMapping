// "Banheiro mais perto" do Milton no Node: rotas a pé até todos os banheiros de uso público das plantas
// e a mesma escolha do chat (frontend/src/campus/mais_perto.ts).
// Uso: node tests/banheiro_node.mjs '[{"de": <origem>, "usa": "masculino"}, …]' -> o banheiro escolhido para cada um
// (`usa`, como em Perfil > Sobre você: 'feminino', 'masculino' ou 'qualquer').
import {importar, motor, plantas, resolver} from './motor_node.mjs';

const {maisPerto} = await importar('frontend/src/campus/mais_perto.ts');
const {serveA} = await importar('frontend/src/shared/banheiro.ts');
const banheiros = [...plantas.values()].flatMap((p) => p.doc.features
  .filter((f) => f.properties.tipo === 'ambiente' && f.properties.categoria === 'banheiro' && !/funcion/i.test(f.properties.nome || ''))
  .map((f) => ({predio: p.id, id: String(f.properties.id), andar: f.properties.andar, nome: f.properties.nome})));

const saida = [];
for (const {de: origem, usa} of JSON.parse(process.argv[2])) {
  const tentativas = banheiros.filter((b) => serveA(b.nome, usa)).map((b) => ({local: b, rota: motor.rota(resolver(origem), {tipo: 'sala', predio: b.predio, id: b.id}, {acessivel: false})}));
  const {ordem, incompletas} = maisPerto(tentativas, (b) => `${b.predio}/${b.id}`);
  const melhor = ordem[0];
  saida.push({banheiro: melhor && {...melhor.local, metros: melhor.rota.metros, minutos: melhor.rota.minutos},
    // o segundo colocado, para conferir que a escolha não é por acaso
    metros: tentativas.filter((t) => t.rota && !('erro' in t.rota) && !t.rota.semAcesso).map((t) => t.rota.metros).sort((a, b) => a - b),
    incompletas, total: tentativas.length});
}
console.log(JSON.stringify(saida));
