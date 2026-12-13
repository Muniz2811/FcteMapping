// Roda o motor de rotas (frontend/src/campus/rotas.ts) no Node, sem navegador: a grade é
// pintada pelo rasterizador próprio do motor. Lê os mesmos arquivos que o servidor entrega.
// Uso: node tests/rotas_node.mjs '<casos JSON>'  -> imprime o resultado de cada caso em JSON.
import {motor, resolver} from './motor_node.mjs';

const saida = [];
for (const c of JSON.parse(process.argv[2])) {
  const r = motor.rota(resolver(c.de), resolver(c.para), {acessivel: !!c.acessivel});
  saida.push({erro: r.erro || null, metros: r.metros, minutos: r.minutos, passos: (r.passos || []).map((p) => p.texto),
    icones: (r.passos || []).map((p) => p.icone), linhas: (r.linhas || []).map((l) => ({...l.properties, n: l.geometry.coordinates.length}))});
}
console.log(JSON.stringify(saida));
