/* Estado da Ilha do Dia: o dia fixado (pelo "como vai ser meu dia?" no chat ou montado sozinho
   no dia de aula), os lugares "plantados" nos buracos e a maquete ligada. Fica só no aparelho.
   Quem muda o estado avisa com o evento "ilha-dia"; a ilha e a maquete escutam. */
import {ler, gravar} from '../armazem.ts';
import type {Lugar, PlanoDia} from '../dia.ts';

export interface DiaFixado {plano: PlanoDia; escolhas: Record<number, Lugar>; auto: boolean; fixadoEm: number}

const CHAVE = 'fcte-ilha';
const CHAVE_DISPENSA = 'fcte-ilha-dispensada';
export const hojeIso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const minutoAgora = (d = new Date()) => d.getHours() * 60 + d.getMinutes();
const avisar = () => dispatchEvent(new Event('ilha-dia'));

export function lerIlha(): DiaFixado | null {
  const f = ler<DiaFixado | null>(CHAVE, null);
  if (!f?.plano?.data) return null;
  if (f.plano.data < hojeIso()) { gravar(CHAVE, null); return null; }   // o dia já passou
  return f;
}

/** Fixa o dia na ilha. `auto`: montado pelo app (não pelo pedido), cede a um pedido da pessoa. */
export function fixarDia(plano: PlanoDia, auto = false): void {
  const atual = lerIlha();
  if (auto && atual && !atual.auto) return;
  gravar(CHAVE, {plano, escolhas: atual?.plano.data === plano.data ? atual.escolhas : {}, auto, fixadoEm: Date.now()} satisfies DiaFixado);
  if (!auto) gravar(CHAVE_DISPENSA, null);
  avisar();
}

/** Planta (ou tira, com null) um lugar no i-ésimo buraco do dia. */
export function escolher(i: number, lugar: Lugar | null): void {
  const f = lerIlha();
  if (!f) return;
  const escolhas = {...f.escolhas};
  if (lugar) escolhas[i] = lugar; else delete escolhas[i];
  gravar(CHAVE, {...f, escolhas});
  avisar();
}

export function dispensar(): void {
  gravar(CHAVE, null);
  gravar(CHAVE_DISPENSA, hojeIso());
  avisar();
}
export const dispensadaHoje = () => ler<string | null>(CHAVE_DISPENSA, null) === hojeIso();

/* Maquete (o dia no mapa 3D): ligada pela ilha, desenhada por mapa3d/maquete.ts. A hora da
   régua vai no evento "ilha-hora" (minuto do dia); null volta para a hora real. */
export function ligarMaquete(ligada: boolean): void { dispatchEvent(new CustomEvent('ilha-maquete', {detail: ligada})); }
export function horaDaRegua(minuto: number | null): void { dispatchEvent(new CustomEvent('ilha-hora', {detail: minuto})); }
