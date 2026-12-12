/* Tipos de ambiente: nome, cor e altura do bloco no 3D, ícone do rótulo.
   Usado pelo mapa interno (planta) e pelo mapa do campus, para a
   mesma sala aparecer igual nos dois. */
import type {Props} from './tipos.ts';

export interface Categoria {
  nome: string;
  um: string;
  cor: string;
  altura: number;
  icone?: string;
}

// Altura em metros: salas sobem como blocos, corredor e jardim ficam rentes ao piso.
// Ícone: todo lugar com função tem badge do Figma (figma-urls.ts); áreas abertas (DISCRETOS) ficam só com o nome.
export const CATEGORIAS: Record<string, Categoria> = {
  sala:        {nome: 'Salas', um: 'Sala',          cor: '#f2d39c', altura: 2.4, icone: 'sala'},
  laboratorio: {nome: 'Laboratórios', um: 'Laboratório',   cor: '#a3c4ec', altura: 2.4, icone: 'laboratorio'},
  banheiro:    {nome: 'Banheiros', um: 'Banheiro',      cor: '#7ccdbd', altura: 2.4, icone: 'wc'},
  // Escada fica rente ao piso: os degraus sobem por cima dela (camada 'degraus').
  escada:      {nome: 'Escadas', um: 'Escada',        cor: '#f29a6c', altura: 0.2, icone: 'escada'},
  elevador:    {nome: 'Elevador', um: 'Elevador',       cor: '#e2706f', altura: 2.8, icone: 'elevador'},
  rampa:       {nome: 'Rampas', um: 'Rampa',            cor: '#f6c177', altura: 0.7, icone: 'rampa'},
  convivencia: {nome: 'Cantina e copa', um: 'Convivência', cor: '#f3a8bf', altura: 2.4, icone: 'cafe'},
  servico:     {nome: 'Apoio técnico', um: 'Apoio técnico',  cor: '#cbc3dc', altura: 2.4, icone: 'oficina'},
  circulacao:  {nome: 'Circulação', um: 'Circulação',     cor: '#fbf8f1', altura: 0.2},
  jardim:      {nome: 'Jardins', um: 'Jardim',        cor: '#a8d08d', altura: 0.45},
  patio:       {nome: 'Pátios', um: 'Pátio',         cor: '#e7dfcd', altura: 0.2},
  // Espaço fechado sem carimbo na planta: bloco cinza até alguém dar nome.
  outro:       {nome: 'A validar', um: 'Ambiente a validar', cor: '#d4d0c8', altura: 2.4, icone: 'predio'},
};
export const DISCRETOS = new Set(['circulacao', 'jardim', 'patio']);

// A seleção muda a cor do piso sem elevar corredores sobre rampas ou escadas.
export function elevacaoSelecao(): unknown[] {
  return ['case', ['all', ['boolean', ['feature-state', 'sel'], false], ['!', ['has', 'altura_m']],
    ['!', ['in', ['get', 'categoria'], ['literal', [...DISCRETOS, 'rampa', 'escada']]]]], 0.8, 0];
}

// Mesma cota dos blocos 3D, incluindo o andar e o realce da seleção.
export function alturaDoRotulo(p: Props, meta: Props, selecionado = false): number {
  const topo = p.rampa_id ? CATEGORIAS.circulacao.altura
    : (p.altura_m ?? infoDe(p).altura);
  const realce = selecionado && p.altura_m == null
    && ![...DISCRETOS, 'rampa', 'escada'].includes(p.categoria) ? .8 : 0;
  return (meta.referencia_vertical_m || 0) + p.andar * (meta.pe_direito || 4.1)
    + .12 + topo + realce;
}

export const ICONES: Record<string, string> = {
  livro: '<svg viewBox="0 0 48 48" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M24 46.5c-3.31 0-6.133-.068-8.5-.169V1.67a200 200 0 0 1 8.5-.169c6.41 0 10.991.254 13.976.51c3.297.282 5.791 2.858 6.032 6.135c.24 3.267.492 8.455.492 15.855s-.252 12.588-.492 15.855c-.24 3.277-2.735 5.853-6.032 6.135c-2.985.256-7.567.51-13.976.51M20 12a2 2 0 0 1 2-2h12a2 2 0 1 1 0 4H22a2 2 0 0 1-2-2m2 7a2 2 0 1 0 0 4h6a2 2 0 1 0 0-4zM10.024 2.01q1.093-.095 2.476-.183v44.347a113 113 0 0 1-2.476-.184c-3.297-.282-5.791-2.858-6.032-6.135C3.752 36.588 3.5 31.4 3.5 24s.252-12.588.492-15.855c.24-3.276 2.735-5.853 6.032-6.135" clip-rule="evenodd"/></svg>',
  wc: '<svg viewBox="0 0 48 48" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M24 15a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13m-5.975 1.717c1.383-.115 3.347-.217 5.976-.217s4.592.101 5.975.217c1.82.151 3.317 1.355 3.89 3.08a54.8 54.8 0 0 1 2.386 10.785c.217 1.888-1.202 3.518-3.08 3.636c-.547.034-1.164.07-1.842.103l-.657 8.866c-.119 1.605-1.325 2.945-2.96 3.11c-.3.03-.622.06-.957.086a1.48 1.48 0 0 1-1.591-1.422l-.374-8.982a.5.5 0 0 0-.5-.479h-.582a.5.5 0 0 0-.5.48l-.373 8.981a1.48 1.48 0 0 1-1.591 1.422a44 44 0 0 1-.958-.087c-1.634-.164-2.84-1.504-2.96-3.11l-.656-8.865q-1.019-.051-1.843-.103c-1.878-.118-3.297-1.748-3.08-3.636a54.8 54.8 0 0 1 2.386-10.784c.573-1.726 2.07-2.93 3.89-3.081Z" clip-rule="evenodd"/></svg>',
  escada: '<svg viewBox="0 0 48 48" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M22.35 2.818a7.1 7.1 0 0 1 3.3 0c2.005.48 6.01 1.62 10.995 3.994c3.881 1.848 6.57 3.453 8.228 4.542c1.945 1.28 1.945 4.012 0 5.29c-1.658 1.09-4.346 2.694-8.228 4.543c-4.985 2.373-8.99 3.514-10.995 3.993a7.1 7.1 0 0 1-3.3 0c-2.005-.479-6.01-1.62-10.995-3.993c-3.882-1.849-6.57-3.453-8.228-4.543c-1.945-1.278-1.945-4.01 0-5.29c1.657-1.09 4.346-2.694 8.228-4.542c4.984-2.374 8.99-3.514 10.995-3.994M4.07 20.75a82 82 0 0 0 5.995 3.145c5.208 2.48 9.418 3.685 11.587 4.203c1.547.37 3.149.37 4.696 0c2.168-.518 6.379-1.723 11.587-4.203a82 82 0 0 0 5.994-3.145q.518.325.944.604c1.945 1.28 1.945 4.012 0 5.29c-1.658 1.09-4.346 2.694-8.228 4.543c-4.985 2.373-8.99 3.514-10.995 3.993a7.1 7.1 0 0 1-3.3 0c-2.005-.479-6.01-1.62-10.995-3.993c-3.882-1.849-6.57-3.453-8.228-4.543c-1.945-1.278-1.945-4.01 0-5.29q.425-.28.944-.604m0 10a82 82 0 0 0 5.995 3.145c5.208 2.48 9.418 3.685 11.587 4.203c1.547.37 3.149.37 4.696 0c2.168-.518 6.379-1.723 11.587-4.203a82 82 0 0 0 5.994-3.145q.518.325.944.604c1.945 1.28 1.945 4.012 0 5.29c-1.658 1.09-4.346 2.694-8.228 4.543c-4.985 2.373-8.99 3.514-10.995 3.993a7.1 7.1 0 0 1-3.3 0c-2.005-.479-6.01-1.62-10.995-3.993c-3.882-1.849-6.57-3.453-8.228-4.543c-1.945-1.279-1.945-4.01 0-5.29q.425-.28.944-.604" clip-rule="evenodd"/></svg>',
  elevador: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 3l4 5H4zM8 21l-4-5h8z"/><rect x="14" y="4" width="7" height="16" rx="1.5" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>',
  rampa: '<svg viewBox="0 0 48 48" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M40 6.5a5.5 5.5 0 1 1-11 0a5.5 5.5 0 0 1 11 0m-8.867 6.511a2.97 2.97 0 0 1 1.572 3.631l-2.164 6.596a.51.51 0 0 0 .404.66c2.689.44 6.33 1.487 8.685 2.212a2.894 2.894 0 0 1 2.007 3.217c-.466 3.06-1.347 8.502-2.43 13.612c-.23 1.081-1.053 1.938-2.155 2.021c-.632.048-1.408.062-2.283-.01c-1.015-.086-1.696-1.025-1.6-2.039l.843-8.928a.5.5 0 0 0-.45-.545l-3.18-.309c-.795-6.176-5.477-11.136-11.514-12.346c.433-1.311.91-2.69 1.426-4.105l-2.333-1.347a.5.5 0 0 0-.583.06l-6.289 5.618c-.55.49-1.284.806-1.966.524c-.706-.293-1.355-.813-1.875-1.329c-.842-.832-.839-2.128-.149-3.09c1.527-2.128 4.526-5.985 8.233-9.107a2.77 2.77 0 0 1 2.765-.457c2.307.862 7.076 2.72 13.036 5.461M16.002 23c6.627 0 12 5.373 12 12s-5.373 12-12 12s-12-5.373-12-12s5.373-12 12-12m0 6.5a5.5 5.5 0 1 1 0 11a5.5 5.5 0 0 1 0-11" clip-rule="evenodd"/></svg>',
  entrada: '<svg viewBox="0 0 48 48" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M41.922 7.416c.284 3.002.578 8.145.578 16.584s-.294 13.582-.578 16.584c-.277 2.925-2.486 5.117-5.396 5.406c-2.578.256-6.62.51-12.526.51s-9.948-.254-12.526-.51c-2.91-.29-5.119-2.481-5.396-5.406C5.794 37.582 5.5 32.439 5.5 24s.294-13.582.578-16.584C6.355 4.491 8.564 2.3 11.474 2.01c2.578-.256 6.62-.51 12.526-.51s9.948.254 12.526.51c2.91.29 5.119 2.481 5.396 5.406M29 21a3 3 0 1 0 0 6h4a3 3 0 1 0 0-6z" clip-rule="evenodd"/></svg>',
  cafe: '<svg viewBox="0 0 48 48" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M25 1a2 2 0 0 0-2 2v7a2 2 0 1 0 4 0V3a2 2 0 0 0-2-2M12.82 46.27c1.923.138 4.288.23 7.18.23s5.257-.091 7.18-.23c4.721-.338 8.04-3.483 8.978-7.77h1.474c3.805 0 7.496-2.652 7.782-6.922a39 39 0 0 0 0-5.156c-.286-4.27-3.977-6.922-7.782-6.922h-1.638c-.385-1.73-1.739-3.06-3.577-3.332C30.292 15.853 26.47 15.5 20 15.5s-10.292.353-12.417.668c-2.023.3-3.46 1.88-3.664 3.866C3.718 21.988 3.5 25.396 3.5 31c0 2.091.03 3.863.079 5.359c.173 5.349 3.764 9.52 9.24 9.912M36.38 24.5c.072 1.737.12 3.878.12 6.5q0 1.334-.015 2.5h1.147c1.66 0 2.714-1.072 2.793-2.256a34 34 0 0 0 0-4.488c-.079-1.183-1.132-2.256-2.793-2.256zM15 5a2 2 0 1 1 4 0v7a2 2 0 1 1-4 0z" clip-rule="evenodd"/></svg>',
};


// Hall de acesso é a entrada do prédio: ganha ícone de entrada.
export function infoDe(p: Props): Categoria {
  const info = CATEGORIAS[p.categoria] || CATEGORIAS.outro;
  if (/^biblioteca\b/i.test(p.nome || '')) return {...info, cor: '#8063a5', icone: 'livro'};
  if (p.categoria === 'circulacao' && /estudo/i.test(p.nome || '')) return {...info, um: 'Estudo'};
  if (p.categoria === 'circulacao' && /acesso/i.test(p.nome || '')) return {...info, cor: '#9fd1c0', icone: 'entrada'};
  return info;
}
