/* Pedidos de avaliação na hora certa (Figma, Fluxos 36:2, "Regras da avaliação em tudo"):
   - o Milton só pede quando sabe que você esteve lá, logo depois do momento:
     · aula: a grade digitada diz que acabou agora (até 45 min) e a sala está no mapa;
     · almoço: entre 12h40 e 14h30, com o perfil do RU marcando almoço e a localização perto do RU;
     · evento: você marcou "Quero ir" e ele terminou há menos de 20 h;
   - no máximo 1 pedido por dia, sempre com "Pular";
   - pulou 3 vezes seguidas o mesmo lugar: para de pedir ali.
   Só pede com o mapa à vista (nenhuma tela aberta), sem rota em andamento. */
import {ler, gravar, CHAVES} from '../shared/armazem.ts';
import {aulaQueAcabou} from './grade.ts';
import {irPara, telaAtual} from './navegacao.ts';
import {lembrarSala} from '../shared/sala-aberta.ts';
import {CHAVE_PRESENCA, avisarPresenca} from './ruEspera.ts';
import {metros} from '../shared/geo.ts';
import {CENTRO_DO_RU} from '../shared/lugares.ts';

const CHAVE_PULOS = 'fcte-pulos';

export function registrarPulo(chave: string): void {
  const pulos = ler<Record<string, number>>(CHAVE_PULOS, {});
  pulos[chave] = (pulos[chave] || 0) + 1;
  gravar(CHAVE_PULOS, pulos);
  gravar(CHAVES.ultimoPedido, new Date().toDateString());
}
const desistiu = (chave: string) => (ler<Record<string, number>>(CHAVE_PULOS, {})[chave] || 0) >= 3;

async function posicaoRecente(): Promise<[number, number] | null> {
  try {
    const perm = await navigator.permissions?.query({name: 'geolocation' as PermissionName});
    if (perm?.state !== 'granted') return null;
    return await new Promise((ok) => navigator.geolocation.getCurrentPosition((p) => ok([p.coords.longitude, p.coords.latitude]), () => ok(null), {maximumAge: 300000, timeout: 6000}));
  } catch { return null; }
}

let rodando = false;
async function conferir() {
  if (rodando || document.hidden || telaAtual() || document.body.classList.contains('navegando')) return;
  if (!document.getElementById('v-inicio') || document.getElementById('v-inicio')!.hidden) return;   // folha ocupada (destino, rota)
  if (ler<string>(CHAVES.ultimoPedido, '') === new Date().toDateString()) return;
  rodando = true;
  try {
    const agora = new Date();
    // 1) aula que acabou agora
    const aula = aulaQueAcabou(undefined, agora);
    if (aula && aula.predio && aula.sala && !desistiu(`${aula.predio}/${aula.sala}`)) {
      const [, nomeSala] = aula.local.split(', ');
      lembrarSala({predio: aula.predio, codigo: aula.sala, nome: nomeSala || aula.sala, predioNome: aula.local.split(', ')[0] || aula.predio.toUpperCase(), andar: '', area: null, categoria: 'Sala de aula'});
      gravar(CHAVES.aulaQueAcabou, {nome: aula.nome});
      gravar(CHAVES.ultimoPedido, agora.toDateString());
      irPara(`avaliar/aula/${aula.predio}/${aula.sala}`);
      return;
    }
    // 2) evento marcado que terminou
    const vou = ler<{id: string; fim: string; titulo?: string}[]>(CHAVES.eventosVouLista, []);
    const ev = vou.find((e) => { const fim = new Date(e.fim).getTime(); return fim < agora.getTime() && agora.getTime() - fim < 20 * 3600e3 && !desistiu(`evento/${e.id}`); });
    if (ev) {
      gravar(CHAVES.ultimoPedido, agora.toDateString());
      irPara(`avaliar/evento/${ev.id}`);
      return;
    }
    // 3) almoço no RU (com localização de verdade perto do RU)
    const m = agora.getHours() * 60 + agora.getMinutes();
    const ru = ler<{refeicoes?: string[]} | null>(CHAVES.ru, null);
    if (m >= 760 && m <= 870 && ru?.refeicoes?.includes('almoco') && !desistiu('ru')) {
      const p = await posicaoRecente();
      if (p && metros(p, CENTRO_DO_RU) <= 250) {
        gravar(CHAVES.ultimoPedido, agora.toDateString());
        irPara('avaliar/almoco');
      }
    }
  } finally { rodando = false; }
}

/* (11/12) aviso "tô chegando / no RU" fora da tela do RU, só para quem ligou o aviso e só nos
   horários de refeição (app/ruEspera.ts decide o estado; a posição não sai do celular) */
async function avisarRu() {
  if (document.hidden || !ler<boolean>(CHAVE_PRESENCA, false) || telaAtual().startsWith('ru')) return;
  const h = new Date().getHours();
  if (h < 6 || h >= 21) return;
  await avisarPresenca(true);
}

export function iniciarGatilhos(): void {
  setInterval(() => void avisarRu(), 120000);
  setTimeout(() => void conferir(), 8000);
  setInterval(() => void conferir(), 60000);
  addEventListener('popstate', () => setTimeout(() => void conferir(), 1500));
}
