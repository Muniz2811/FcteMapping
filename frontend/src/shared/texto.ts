/** "Química" -> "quimica": para comparar e buscar. */
export const semAcento = (t: string): string => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Texto de fora (nome de sala, de prato) dentro de HTML montado por texto. */
export const esc = (t: string): string => String(t).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]!));
