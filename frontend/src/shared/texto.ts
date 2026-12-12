/** "Química" -> "quimica": para comparar e buscar. */
export const semAcento = (t: string): string => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Texto de fora (nome de sala, de prato) dentro de HTML montado por texto. */
export const esc = (t: string): string => String(t).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]!));
/** "1 disciplina", "3 disciplinas". */
export const plural = (n: number, um: string, varios: string): string => `${n} ${n === 1 ? um : varios}`;
/** "sábado" -> "Sábado" (só a primeira letra). */
export const maiuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
