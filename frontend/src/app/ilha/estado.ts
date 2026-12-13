/* Estado da Ilha do Dia: o dia que a pessoa pediu no chat ("como vai ser meu dia?"), que vira a pílula no mapa,
   e o dia aberto no mapa 3D pela Sua semana ("Ver o dia no mapa"), só enquanto está à vista.
   Quem muda o estado avisa com o evento "ilha-dia"; a ilha e a maquete escutam. */
import {CHAVES, ler, gravar} from '../../shared/armazem.ts';
import type {Lugar, PlanoDia} from '../dia.ts';
import {emitir} from '../../shared/eventos.ts';

export interface DiaFixado {plano: PlanoDia; escolhas: Record<number, Lugar>; fixadoEm: number}

export const hojeIso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const minutoAgora = (d = new Date()) => d.getHours() * 60 + d.getMinutes();
const avisar = () => emitir('ilha-dia');

/** O dia pedido no chat, ou null. (`auto`: até 12/12 o app também fixava o dia sozinho; esses não contam.) */
export function lerIlha(): DiaFixado | null {
  const f = ler<(DiaFixado & {auto?: boolean}) | null>(CHAVES.ilha, null);
  if (!f?.plano?.data) return null;
  if (f.auto || f.plano.data < hojeIso()) { gravar(CHAVES.ilha, null); return null; }   // o dia já passou
  return f;
}

export function fixarDia(plano: PlanoDia): void {
  gravar(CHAVES.ilha, {plano, escolhas: {}, fixadoEm: Date.now()} satisfies DiaFixado);
  avisar();
}

/** Tira a pílula do mapa. */
export function dispensar(): void {
  gravar(CHAVES.ilha, null);
  avisar();
}

/* Maquete (o dia no mapa 3D), desenhada por mapa3d/maquete.ts. A hora da régua vai no evento "ilha-hora"
   (minuto do dia); null volta para a hora real. */
/** `plano` null: o mapa já abriu e o dia ainda está sendo montado. */
export interface DiaNoMapa {data: string; plano: PlanoDia | null; escolhas: Record<number, Lugar>; erro?: boolean}
let noMapa: DiaNoMapa | null = null;
export const lerNoMapa = (): DiaNoMapa | null => noMapa;

/** Abre o dia no mapa na hora e monta o plano em seguida. `escolhas`: o lugar de cada tempo livre, na ordem. */
export async function porNoMapa(data: string, montar: () => Promise<{plano: PlanoDia; escolhas: Record<number, Lugar>}>): Promise<void> {
  const este: DiaNoMapa = noMapa = {data, plano: null, escolhas: {}};
  avisar();
  const pronto = await montar().catch(() => null);
  if (noMapa !== este) return;   // fechou ou abriu outro dia enquanto montava
  noMapa = pronto ? {data, ...pronto} : {...este, erro: true};
  avisar();
}
export function tirarDoMapa(): void { noMapa = null; avisar(); }

/** Planta (ou tira, com null) um lugar no i-ésimo tempo livre do dia que está no mapa. */
export function escolher(i: number, lugar: Lugar | null): void {
  if (!noMapa) return;
  const escolhas = {...noMapa.escolhas};
  if (lugar) escolhas[i] = lugar; else delete escolhas[i];
  noMapa = {...noMapa, escolhas};
  avisar();
}

export function ligarMaquete(ligada: boolean): void { emitir('ilha-maquete', ligada); }
export function horaDaRegua(minuto: number | null): void { emitir('ilha-hora', minuto); }
