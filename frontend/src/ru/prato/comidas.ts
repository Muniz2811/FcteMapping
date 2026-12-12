/* Cada comida do prato do RU em SVG, desenhada num disco de raio 50 (centro 0,0), a partir do nome do item. */
import {semAcento} from '../../shared/texto.ts';
import {espalhar, monte, n, sorteio, tem} from './base.ts';

/* ---------- cada comida (desenhada num disco de raio 50, centro 0,0) ---------- */

function arroz(nome: string, rnd: () => number): string {
  const integral = tem(nome, /integral|parboil/);
  const [base, borda, grao] = integral ? ['#d8c29a', '#bfa575', '#e7d6b4'] : ['#f4efe2', '#ddd3bc', '#fffdf7'];
  return monte(rnd, 46, base, borda)
    + espalhar(rnd, 46, 38, (x, y, g) => `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="1.5" transform="rotate(${g} ${x} ${y})" fill="${grao}" stroke="${borda}" stroke-width=".5"/>`);
}

function feijao(nome: string, rnd: () => number): string {
  const preto = tem(nome, /preto|feijoada/);
  const [caldo, grao] = preto ? ['#2d1f1d', '#1b1212'] : ['#6b3f2a', '#4b2a1c'];
  return monte(rnd, 44, caldo, '#00000033')
    + espalhar(rnd, 30, 34, (x, y, g) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="3.3" transform="rotate(${g} ${x} ${y})" fill="${grao}"/>`
      + `<circle cx="${n(x - 1.4)}" cy="${n(y - 1)}" r=".9" fill="#ffffff55"/>`)
    + (tem(nome, /feijoada|linguica|bacon/) ? espalhar(rnd, 5, 26, (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="#a0523a"/>`) : '');
}

function grelhado(rnd: () => number, cor: string, marca: string, pedacos: number): string {
  let s = '';
  for (let i = 0; i < pedacos; i++) {
    const a = (i / pedacos) * Math.PI * 2 + rnd(), d = pedacos > 1 ? 18 : 0;
    const x = n(Math.cos(a) * d), y = n(Math.sin(a) * d), g = Math.round(rnd() * 60 - 30);
    const w = pedacos > 1 ? 54 : 72, h = pedacos > 1 ? 36 : 52;
    s += `<g transform="translate(${x} ${y}) rotate(${g})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${h / 2.4}" fill="${cor}" stroke="#00000022"/>`
      + [-1, 0, 1].map((k) => `<path d="M${-w / 2 + 8} ${k * 9 - 4}l${w - 16} 8" fill="none" stroke="${marca}" stroke-width="3" stroke-linecap="round" opacity=".7"/>`).join('')
      + '</g>';
  }
  return s;
}

function principal(nome: string, rnd: () => number): string {
  if (tem(nome, /\bovo|omelete|fritada/)) {
    return monte(rnd, 44, '#fbfaf5', '#e6e1d3') + '<circle cx="4" cy="-3" r="15" fill="#f5b51b"/><circle cx="-1" cy="-8" r="4" fill="#ffffff88"/>';
  }
  if (tem(nome, /peixe|tilapia|merluza|pescada|file de|atum|sardinha/)) {
    return '<path d="M-44 0C-30-26 26-28 40-4c-12 20-62 30-84 4z" fill="#f1d9b0" stroke="#d6b483" stroke-width="1.5"/>'
      + [-24, -10, 4, 18].map((x) => `<path d="M${x} -16q6 14 0 30" stroke="#d6b483" stroke-width="2" fill="none"/>`).join('')
      + '<circle cx="-6" cy="-4" r="3" fill="#7aa95c"/><circle cx="10" cy="4" r="2.5" fill="#7aa95c"/>';
  }
  if (tem(nome, /strogonoff|estrogonofe|molho|ensopad|cozid|picadinho|guisad|escondidinho|fricasse|xinxim|moqueca/)) {
    const molho = tem(nome, /strogonoff|estrogonofe|fricasse/) ? '#d9a066' : tem(nome, /moqueca|xinxim/) ? '#e08a3c' : '#9b4f2e';
    return monte(rnd, 46, molho, '#00000022')
      + espalhar(rnd, 11, 30, (x, y, g) => `<rect x="${n(x - 6)}" y="${n(y - 5)}" width="12" height="10" rx="3" transform="rotate(${g} ${x} ${y})" fill="${tem(nome, /frango|fricasse|xinxim/) ? '#e9c58a' : '#7a3c22'}"/>`)
      + (tem(nome, /strogonoff|estrogonofe/) ? espalhar(rnd, 6, 30, (x, y) => `<circle cx="${x}" cy="${y}" r="3" fill="#f3e1c5"/>`) : '');
  }
  if (tem(nome, /almondega|bolinho|kafta|hamburguer/)) {
    return monte(rnd, 44, '#b5462e', '#00000022')
      + [[-14, -12], [14, -10], [-10, 14], [16, 14], [0, 0]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="12" fill="#6e3a24"/><circle cx="${x - 3}" cy="${y - 4}" r="3" fill="#ffffff33"/>`).join('');
  }
  if (tem(nome, /frango|galinha|sobrecoxa|coxa|peito|chester|peru/)) {
    if (tem(nome, /coxa|sobrecoxa|assad/)) {
      return [[-14, -6, -20], [16, 8, 30]].map(([x, y, g]) => `<g transform="translate(${x} ${y}) rotate(${g})"><ellipse rx="22" ry="16" fill="#cf8a3e"/><ellipse cx="-4" cy="-4" rx="10" ry="6" fill="#e3a95c"/><rect x="18" y="-4" width="16" height="8" rx="4" fill="#f3e6cf"/></g>`).join('');
    }
    return grelhado(rnd, '#dca35a', '#9b5f24', tem(nome, /isca|tiras|cubos|parmegiana/) ? 3 : 2);
  }
  if (tem(nome, /linguica|salsicha/)) {
    return [-18, 0, 18].map((y) => `<rect x="-36" y="${y - 7}" width="72" height="14" rx="7" fill="#a1462f" transform="rotate(${Math.round(rnd() * 20 - 10)})"/>`).join('');
  }
  if (tem(nome, /suin|porco|lombo|bisteca|pernil|costela/)) return grelhado(rnd, '#c98b62', '#7c4a2c', 2);
  if (tem(nome, /carne|bife|bovin|alcatra|patinho|acem|maminha|cupim|fraldinha|carne de sol|churrasco/)) return grelhado(rnd, '#8c4a2c', '#4e2414', 1);
  return grelhado(rnd, '#a8643c', '#5d3219', 2);
}

function vegetariano(nome: string, rnd: () => number): string {
  if (tem(nome, /grao de bico|homus|falafel/)) return monte(rnd, 44, '#e8c98e', '#c9a568') + espalhar(rnd, 26, 34, (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="#d9b06b" stroke="#b78e4e" stroke-width=".6"/>`);
  if (tem(nome, /lentilha/)) return monte(rnd, 44, '#8b5a3c', '#00000022') + espalhar(rnd, 60, 36, (x, y) => `<circle cx="${x}" cy="${y}" r="2.3" fill="#6b4029"/>`);
  if (tem(nome, /tofu/)) return espalhar(rnd, 9, 26, (x, y, g) => `<rect x="${n(x - 9)}" y="${n(y - 9)}" width="18" height="18" rx="3" transform="rotate(${g} ${x} ${y})" fill="#f4ecd6" stroke="#d9cba6"/>`);
  if (tem(nome, /ovo|omelete|fritada/)) return principal(nome, rnd);
  if (tem(nome, /soja|pts|proteina|kibe|quibe|hamburguer/)) {
    return monte(rnd, 44, '#a86d3f', '#00000022') + espalhar(rnd, 22, 34, (x, y, g) => `<rect x="${n(x - 5)}" y="${n(y - 4)}" width="10" height="8" rx="3" transform="rotate(${g} ${x} ${y})" fill="#c48a52"/>`)
      + espalhar(rnd, 8, 32, (x, y) => `<circle cx="${x}" cy="${y}" r="2.5" fill="#5c9e3f"/>`);
  }
  return legumes(rnd);
}

function legumes(rnd: () => number): string {
  const cores = ['#e8862f', '#6aa84f', '#f2c94c', '#c0392b', '#8bc34a'];
  return monte(rnd, 44, '#f3e9d2', '#e0d2b0') + espalhar(rnd, 26, 34, (x, y, g, i) => `<rect x="${n(x - 5)}" y="${n(y - 5)}" width="10" height="10" rx="2.5" transform="rotate(${g} ${x} ${y})" fill="${cores[i % cores.length]}"/>`);
}

function guarnicao(nome: string, rnd: () => number): string {
  if (tem(nome, /macarra|espaguete|talharim|penne|parafuso|lasanha|nhoque/)) {
    let s = monte(rnd, 44, '#f0cf73', '#d9b04c');
    for (let i = 0; i < 9; i++) {
      const y = -30 + i * 7.5, a = rnd() * 10;
      s += `<path d="M-34 ${n(y)}c10 ${n(-8 - a)} 20 ${n(8 + a)} 34 0s24 ${n(-8 - a)} 34 0" stroke="#f9e19b" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    }
    return s + (tem(nome, /molho|bolonhesa|sugo/) ? espalhar(rnd, 8, 26, (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="#c0392b" opacity=".85"/>`) : '');
  }
  if (tem(nome, /farofa|cuscuz/)) return monte(rnd, 44, '#dcb878', '#c49a52') + espalhar(rnd, 90, 38, (x, y, _g, i) => `<circle cx="${x}" cy="${y}" r="1.6" fill="${i % 3 ? '#b88b45' : '#f2dca8'}"/>`);
  if (tem(nome, /pure|creme|escondidinho|quibebe/)) {
    const cor = tem(nome, /abobora|quibebe|cenoura/) ? '#f0a742' : tem(nome, /mandioca|aipim|macaxeira/) ? '#f5ecc8' : '#f4dc8e';
    return monte(rnd, 44, cor, '#00000018') + '<path d="M-26 0a26 26 0 0 1 52 0a18 18 0 0 1-36 0a10 10 0 0 1 20 0" stroke="#ffffff88" stroke-width="3" fill="none"/>';
  }
  if (tem(nome, /batata|fritas|chips|mandioca|aipim|macaxeira|polenta/)) {
    const cor = tem(nome, /doce/) ? '#e8954a' : tem(nome, /polenta/) ? '#f2c94c' : '#f3d27a';
    return espalhar(rnd, 13, 30, (x, y, g) => `<rect x="${n(x - 13)}" y="${n(y - 5)}" width="26" height="10" rx="4" transform="rotate(${g} ${x} ${y})" fill="${cor}" stroke="#c9963e" stroke-width=".8"/>`);
  }
  if (tem(nome, /couve|espinafre|brocolis|vagem|acelga/)) {
    return monte(rnd, 44, '#3f7f35', '#2d5e26') + espalhar(rnd, 26, 34, (x, y, g) => `<path d="M${x} ${y}q6 -6 12 0" transform="rotate(${g} ${x} ${y})" stroke="#79b85a" stroke-width="3" fill="none" stroke-linecap="round"/>`);
  }
  if (tem(nome, /milho/)) return monte(rnd, 44, '#f6e7a8', '#e2cc76') + espalhar(rnd, 50, 36, (x, y) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#f2c230"/>`);
  return legumes(rnd);
}

function salada(nome: string, rnd: () => number): string {
  let s = espalhar(rnd, 24, 36, (x, y, g, i) => `<ellipse cx="${x}" cy="${y}" rx="15" ry="9" transform="rotate(${g} ${x} ${y})" fill="${['#78b856', '#5a9c42', '#9ccc65'][i % 3]}" stroke="#3f7a2f" stroke-width=".6"/>`);
  if (tem(nome, /repolho roxo/)) s += espalhar(rnd, 14, 30, (x, y, g) => `<path d="M${x} ${y}l10 3" transform="rotate(${g} ${x} ${y})" fill="none" stroke="#7b3f8c" stroke-width="3" stroke-linecap="round"/>`);
  if (tem(nome, /cenoura|mista|variada/) || !tem(nome, /alface|folha|rucula|agriao|acelga/)) s += espalhar(rnd, 14, 30, (x, y, g) => `<path d="M${x} ${y}l9 2" transform="rotate(${g} ${x} ${y})" fill="none" stroke="#f08a24" stroke-width="2.6" stroke-linecap="round"/>`);
  if (tem(nome, /pepino/)) s += espalhar(rnd, 4, 24, (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="#d4e8b0" stroke="#4f8a3a" stroke-width="2"/>`);
  if (tem(nome, /beterraba/)) s += espalhar(rnd, 8, 26, (x, y, g) => `<rect x="${x}" y="${y}" width="7" height="7" rx="1.5" transform="rotate(${g} ${x} ${y})" fill="#8e1f3f"/>`);
  if (tem(nome, /tomate|mista|variada|vinagrete/) || !tem(nome, /pepino|beterraba|cenoura|repolho/)) {
    s += espalhar(rnd, 4, 24, (x, y) => `<circle cx="${x}" cy="${y}" r="8" fill="#e5463b" stroke="#b5302a" stroke-width="1"/><circle cx="${x}" cy="${y}" r="3.5" fill="#f6b7a8"/>`);
  }
  return s;
}

const SUCOS: [RegExp, string][] = [
  [/cafe com leite|pingado/, '#b98a5f'], [/cafe/, '#4a2c1d'], [/achocolatado|chocolate/, '#6b3e26'], [/\bleite\b/, '#f5efe4'],
  [/\bcha\b|mate/, '#c58a3a'], [/uva|acai/, '#5c2550'], [/laranja|tangerina/, '#f5a623'], [/maracuja|abacaxi|manga/, '#f2c94c'],
  [/limao/, '#bcd96a'], [/acerola|morango|melancia|frutas vermelhas|hibisco/, '#d93a45'], [/goiaba|pitanga/, '#ef7f78'],
  [/caju|caja|seriguela/, '#f4b55a'], [/agua/, '#cfe8f5'],
];

function bebida(nome: string): string {
  const cor = SUCOS.find(([re]) => tem(nome, re))?.[1] || '#f0a04b';
  return '<circle r="46" fill="#ffffff" stroke="#c9d3de" stroke-width="2"/>'
    + `<circle r="38" fill="${cor}"/><ellipse cx="-12" cy="-14" rx="12" ry="6" fill="#ffffff55" transform="rotate(-30 -12 -14)"/>`
    + '<circle r="42" fill="none" stroke="#e6ecf2" stroke-width="5"/>';
}

function pote(conteudo: string, cor = '#ffffff'): string {
  return `<circle r="48" fill="${cor}" stroke="#c9d3de" stroke-width="2"/><circle r="40" fill="#f3f6f9"/><g transform="scale(.78)">${conteudo}</g>`;
}

function fruta(nome: string, rnd: () => number): string {
  if (tem(nome, /banana/)) return '<path d="M-36 -10c14 40 58 40 72 6c-18 18-52 16-72-6z" fill="#f7d34a" stroke="#c9a224" stroke-width="2"/><path d="M-38-12l-6-6" stroke="#6d4c1d" stroke-width="4" stroke-linecap="round"/>';
  if (tem(nome, /melancia/)) return '<path d="M-40 10a40 40 0 0 0 80 0z" fill="#3e8e41"/><path d="M-35 10a35 35 0 0 0 70 0z" fill="#e94b4b"/>' + espalhar(rnd, 7, 20, (x, y) => `<ellipse cx="${x}" cy="${n(Math.abs(y) * .6 + 18)}" rx="1.6" ry="2.6" fill="#222"/>`);
  if (tem(nome, /laranja|tangerina|mexerica|ponkan/)) return '<circle r="36" fill="#f39c12"/><circle r="31" fill="#fbc04f"/>' + Array.from({length: 8}, (_, i) => `<path d="M0 0L${n(Math.cos(i * Math.PI / 4) * 30)} ${n(Math.sin(i * Math.PI / 4) * 30)}" stroke="#f6e1a5" stroke-width="2"/>`).join('');
  if (tem(nome, /mamao|papaia|melao/)) return '<path d="M-38 0a38 22 0 0 0 76 0a38 22 0 0 0-76 0z" fill="#f28c38" stroke="#5e8f3a" stroke-width="4"/>' + espalhar(rnd, 10, 10, (x, y) => `<circle cx="${x * 2}" cy="${y}" r="2.4" fill="#2d2d2d"/>`);
  if (tem(nome, /abacaxi/)) return '<rect x="-30" y="-30" width="60" height="60" rx="12" fill="#f6d55c" stroke="#d6a72c" stroke-width="2"/><path d="M-30 0h60M0-30v60" stroke="#e8bd3e" stroke-width="2"/>';
  const cor = tem(nome, /pera|goiaba|limao/) ? '#b5d66a' : tem(nome, /uva/) ? '#6b2d5c' : '#d63031';
  if (tem(nome, /uva/)) return espalhar(rnd, 14, 22, (x, y) => `<circle cx="${x}" cy="${y}" r="9" fill="${cor}" stroke="#4a1d3f"/>`);
  return `<circle r="34" fill="${cor}"/><ellipse cx="-12" cy="-12" rx="9" ry="5" fill="#ffffff55" transform="rotate(-35 -12 -12)"/><path d="M0-34l3-10" stroke="#6d4c1d" stroke-width="4" stroke-linecap="round"/><ellipse cx="10" cy="-40" rx="8" ry="4" fill="#5e9e3a"/>`;
}

function sobremesa(nome: string, rnd: () => number): string {
  if (tem(nome, /banana|maca|laranja|tangerina|mamao|melancia|melao|abacaxi|uva|goiaba|pera|fruta|mexerica/)) return pote(fruta(nome, rnd));
  if (tem(nome, /pudim|flan/)) return pote('<circle r="40" fill="#e7b25f"/><circle r="22" fill="#a65d1f"/><ellipse cx="-14" cy="-16" rx="10" ry="5" fill="#ffffff44"/>');
  if (tem(nome, /gelatina/)) return pote(espalhar(rnd, 7, 22, (x, y, g) => `<rect x="${n(x - 10)}" y="${n(y - 10)}" width="20" height="20" rx="4" transform="rotate(${g} ${x} ${y})" fill="${['#e74c3c', '#27ae60', '#f1c40f'][Math.floor(rnd() * 3)]}" opacity=".85"/>`));
  if (tem(nome, /mousse|creme|doce de leite|brigadeiro|chocolate|arroz doce|canjica/)) {
    const cor = tem(nome, /chocolate|brigadeiro/) ? '#5a3221' : tem(nome, /maracuja/) ? '#f2d16b' : tem(nome, /arroz doce|canjica/) ? '#f6efdc' : '#c88e4f';
    return pote(monte(rnd, 40, cor, '#00000018') + '<path d="M-18-4a18 18 0 0 1 36 0" stroke="#ffffff66" stroke-width="3" fill="none"/>');
  }
  if (tem(nome, /bolo|torta|cuca/)) return pote('<path d="M0 0L40-10A40 40 0 0 1 32 24z" fill="#d79b55" stroke="#a96d2e" stroke-width="2"/><path d="M0 0L40-10" stroke="#fff3df" stroke-width="5"/>');
  if (tem(nome, /pacoca|cocada|pe de moleque|rapadura|doce/)) return pote('<rect x="-26" y="-20" width="52" height="40" rx="6" fill="#d8a86a" stroke="#b07f42" stroke-width="2"/>' + espalhar(rnd, 20, 18, (x, y) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#a77434"/>`));
  return pote(monte(rnd, 38, '#e9c98a', '#00000018'));
}

function pao(nome: string, rnd: () => number): string {
  if (tem(nome, /cuscuz/)) return monte(rnd, 46, '#f3c94b', '#d8a72a') + espalhar(rnd, 60, 36, (x, y) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#e0b134"/>`);
  if (tem(nome, /tapioca|crepioca/)) return '<path d="M-44 0a44 44 0 0 1 88 0z" fill="#fbf8ef" stroke="#e5ddc8" stroke-width="2"/><path d="M-40 0h80" stroke="#e5ddc8" stroke-width="2"/>';
  if (tem(nome, /bisnaguinha/)) return [-22, 0, 22].map((x) => `<ellipse cx="${x}" cy="0" rx="12" ry="22" fill="#d99a52" stroke="#b9772e"/>`).join('');
  if (tem(nome, /forma|integral|torrada|fatia/)) return '<rect x="-36" y="-34" width="72" height="68" rx="16" fill="#e2b06c" stroke="#b9772e" stroke-width="3"/><rect x="-30" y="-28" width="60" height="56" rx="12" fill="#f5e2c0"/>' + (tem(nome, /integral/) ? espalhar(rnd, 20, 22, (x, y) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#a3743c"/>`) : '');
  return '<ellipse rx="44" ry="32" fill="#d9993f" stroke="#a96d2e" stroke-width="2"/><ellipse cx="-8" cy="-10" rx="22" ry="10" fill="#e9b766"/><path d="M-26 0q26-10 52 0" stroke="#a96d2e" stroke-width="3" fill="none" stroke-linecap="round"/>';
}

function complemento(nome: string, rnd: () => number): string {
  if (tem(nome, /queijo|mussarela|minas/)) return '<path d="M-36 20L36 20L24-24z" fill="#f6d365" stroke="#d8ad35" stroke-width="2"/>' + espalhar(rnd, 4, 10, (x, y) => `<circle cx="${n(x + 8)}" cy="${n(y + 4)}" r="3.6" fill="#e6b93a"/>`);
  if (tem(nome, /presunto|peito de peru|mortadela|apresuntado/)) return '<circle r="38" fill="#f1a6a6" stroke="#d47c7c" stroke-width="2"/><circle r="28" fill="#f7c1c1"/>';
  if (tem(nome, /ovo/)) return monte(rnd, 40, '#f8d74b', '#e3b421') + espalhar(rnd, 10, 28, (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="#fbe788"/>`);
  if (tem(nome, /geleia|mel/)) return pote('<circle r="36" fill="#b2283c"/><ellipse cx="-10" cy="-12" rx="10" ry="5" fill="#ffffff55"/>');
  if (tem(nome, /requeijao|creme/)) return pote('<circle r="36" fill="#fbf6ea"/><path d="M-14-6a14 14 0 0 1 28 0" stroke="#e6dcc6" stroke-width="3" fill="none"/>');
  // Manteiga, margarina e o que não se reconhece: tablete amarelo-claro.
  return '<rect x="-24" y="-16" width="48" height="32" rx="6" fill="#fbe7a1" stroke="#e2c46a" stroke-width="2"/><path d="M-14-6h28" stroke="#ffffff99" stroke-width="3"/>';
}

function molho(nome: string): string {
  const cor = tem(nome, /vinagrete/) ? '#e5463b' : tem(nome, /iogurte|mostarda|mel/) ? '#f2e3a0' : tem(nome, /pesto|ervas|salsa|verde/) ? '#6aa84f' : '#e0c06d';
  return pote(`<circle r="34" fill="${cor}" opacity=".9"/><ellipse cx="-10" cy="-12" rx="8" ry="4" fill="#ffffff66"/>`);
}

function outros(rnd: () => number): string {
  return monte(rnd, 40, '#e6d9c2', '#cbb994') + espalhar(rnd, 8, 26, (x, y) => `<circle cx="${x}" cy="${y}" r="4" fill="#c9a874"/>`);
}

export function ilustracao(categoria: string, nome: string): string {
  const rnd = sorteio(`${categoria}:${semAcento(nome)}`);
  switch (categoria) {
    case 'arroz': return arroz(nome, rnd);
    case 'feijao': return feijao(nome, rnd);
    case 'principal': return principal(nome, rnd);
    case 'vegetariano': return vegetariano(nome, rnd);
    case 'guarnicao': return guarnicao(nome, rnd);
    case 'salada': return salada(nome, rnd);
    case 'molho': return molho(nome);
    case 'sobremesa': return sobremesa(nome, rnd);
    case 'bebida': return bebida(nome);
    case 'pao': return pao(nome, rnd);
    case 'complemento': return complemento(nome, rnd);
    case 'fruta': return fruta(nome, rnd);
    case 'legume': return legume(nome, rnd);
    default: return outros(rnd);
  }
}

/* ---------- legumes (disco de raio 50 e textura da fatia usam o mesmo pedaço) ---------- */

export function tipoLegume(nome: string): string {
  if (tem(nome, /brocolis|couve-flor|couve flor/)) return 'brocolis';
  if (tem(nome, /abobrinha|pepino/)) return 'abobrinha';
  if (tem(nome, /vagem/) && !tem(nome, /cenoura/)) return 'vagem';
  if (tem(nome, /couve|espinafre|acelga|repolho/)) return 'couve';
  if (tem(nome, /chuchu/)) return 'chuchu';
  if (tem(nome, /^cenoura|cenoura cozida|cenoura no/) && !tem(nome, /vagem|ervilha/)) return 'cenoura';
  if (tem(nome, /abobora|moranga/)) return 'abobora';
  return 'seleta';
}

export function pedacoLegume(tipo: string, x: number, y: number, g: number, i: number): string {
  const t = `transform="rotate(${g} ${x} ${y})"`;
  switch (tipo) {
    case 'brocolis':
      return `<g ${t}><rect x="${n(x - 2.5)}" y="${y}" width="5" height="12" rx="2" fill="#9cc56b"/>`
        + [[-6, -2], [6, -2], [0, -7], [-3, 4], [4, 4]].map(([dx, dy]) => `<circle cx="${n(x + dx)}" cy="${n(y + dy)}" r="6.5" fill="${i % 2 ? '#3f8f34' : '#4fa03f'}"/>`).join('')
        + `<circle cx="${n(x - 2)}" cy="${n(y - 6)}" r="2.2" fill="#7cc35b"/></g>`;
    case 'abobrinha':
      return `<circle cx="${x}" cy="${y}" r="12" fill="#4c8a35"/><circle cx="${x}" cy="${y}" r="10" fill="#e6f0c4"/>`
        + `<circle cx="${x}" cy="${y}" r="4" fill="#d5e3a6"/>`;
    case 'cenoura':
      return `<circle cx="${x}" cy="${y}" r="9" fill="#e8761e"/><circle cx="${x}" cy="${y}" r="5" fill="#f39a45"/>`;
    case 'vagem':
      return `<rect x="${n(x - 14)}" y="${n(y - 3)}" width="28" height="6" rx="3" ${t} fill="${i % 2 ? '#5f9e3a' : '#6fae45'}"/>`;
    case 'couve':
      return `<path d="M${n(x - 12)} ${y}q6 -8 12 0t12 0" ${t} stroke="${i % 2 ? '#2f6e27' : '#3f8a33'}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    case 'chuchu':
      return `<rect x="${n(x - 7)}" y="${n(y - 7)}" width="14" height="14" rx="3" ${t} fill="#cfe5a8" stroke="#a9c97a"/>`;
    case 'abobora':
      return `<rect x="${n(x - 8)}" y="${n(y - 8)}" width="16" height="16" rx="4" ${t} fill="#f0962e" stroke="#d27a1c"/>`;
    default: {
      const cores = ['#e8761e', '#5f9e3a', '#f2c94c', '#7cc35b', '#e8761e'];
      return i % 4 === 3 ? `<circle cx="${x}" cy="${y}" r="4.5" fill="#6fbf4a"/>`
        : `<rect x="${n(x - 5)}" y="${n(y - 5)}" width="10" height="10" rx="2.5" ${t} fill="${cores[i % cores.length]}"/>`;
    }
  }
}

function legume(nome: string, rnd: () => number): string {
  const tipo = tipoLegume(nome);
  return monte(rnd, 44, tipo === 'couve' ? '#2f6e27' : '#f1ead6', '#00000014')
    + espalhar(rnd, tipo === 'brocolis' ? 6 : 16, 30, (x, y, g, i) => pedacoLegume(tipo, x, y, g, i));
}
