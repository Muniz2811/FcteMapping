/* Constantes do motor de rotas: grade, velocidade, custos por tipo de chão e vizinhança do A*. */

export const CELULA = 0.5;            // metros por célula
export const FINO = 0.05;             // metros por pixel da grade das paredes
export const SUB = Math.round(CELULA / FINO);
export const MARGEM = 40;             // metros em volta do lote do campus
export const VELOCIDADE = 1.2;        // m/s a pé
export const TROCA_ANDAR_S = 35;      // tempo de subir/descer um andar
export const TROCA_CUSTO = TROCA_ANDAR_S * VELOCIDADE;  // o mesmo tempo, em metros de calçada
export const ESPERA_ELEVADOR_S = 30;  // espera do elevador (só pesa fora do modo acessível)
export const FOLGA_R = 1.25;          // até onde a parede "empurra" a rota para o meio (m)
export const FOLGA_CUSTO = 0.6;       // custo extra por metro colado na parede
export const FOLGA_MAX = 0.75;        // a linha esticada não precisa ficar mais longe que isso da parede

// Classe da célula (canal vermelho) -> custo por metro. 255 = bloqueado.
// O canvas suaviza as bordas: cada valor intermediário vale a classe mais próxima.
export const CLASSES = [
  {cod: 0, custo: 2.4},     // grama, chão do lote
  {cod: 30, custo: 2.7},    // barro, jardim interno
  {cod: 45, custo: 4.0},    // mata
  {cod: 60, custo: 1.5},    // brita
  {cod: 80, custo: 1.6},    // estacionamento, praça
  {cod: 110, custo: 3.2},   // rua: atravessar pode; andar por ela, não (08/12: com 2,0 a rota seguia
                            // a rua em vez da calçada ou do gramado ao lado)
  {cod: 130, custo: 3.5},   // rodovia: só se não houver outro jeito
  {cod: 150, custo: 1.0},   // calçada, caminho de pedestre
  {cod: 200, custo: 1.0},   // dentro do prédio: corredor, hall, pátio, escada
  {cod: 228, custo: 12.0},  // dentro de sala, laboratório, banheiro (só se não houver outro jeito)
  {cod: 255, custo: Infinity},
];
export const CLASSE: Record<string, number> = {terra: 0, barro: 30, mata: 45, brita: 60, estacionamento: 80, rua: 110, rodovia: 130, calcada: 150, dentro: 200, sala: 228, bloqueio: 255};
export const CUSTO = new Float32Array(256);
for (let v = 0; v < 256; v++) {
  CUSTO[v] = CLASSES.reduce((m, c) => (Math.abs(c.cod - v) < Math.abs(m.cod - v) ? c : m)).custo;
}
export const CUSTO_MIN = Math.min(...CLASSES.map((c) => c.custo));  // para a heurística do A* (admissível)

// Jardim dentro do prédio é canteiro (os da rampa da UED, os do pátio da UAC): não se anda nele.
export const ANDAVEL: Record<string, number> = {circulacao: 1, patio: 1, escada: 1, elevador: 1, rampa: 1};
export const OBSTACULO_INTERNO = new Set(['vazio', 'jardim']);
export const CONECTORES = ['escada', 'rampa', 'elevador'];
export const CONECTORES_ACESSIVEIS = ['rampa', 'elevador'];
// Vizinhos: [dc, dr, distância, bit da aresta, deslocamento da célula dona da aresta]
// A aresta E (bit 1), S (2), SE (4) e SW (8) é guardada na célula de onde sai; as opostas, no vizinho.
export const BIT_E = 1, BIT_S = 2, BIT_SE = 4, BIT_SW = 8;
export const VIZ = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
