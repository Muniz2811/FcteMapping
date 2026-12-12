/* A conversa com o guia, de qualquer parte do app. O chat (campus/chat) só baixa no primeiro uso e se
   registra aqui; quem chama não precisa saber se ele já carregou. */
export interface Conversa {abrir(): void; fechar(): void; perguntar(texto: string): void}

let conversa: Conversa | null = null;
export function registrarConversa(c: Conversa): void { conversa = c; }

const carregar = async (): Promise<Conversa | null> => { if (!conversa) await import('../campus/chat/index.tsx'); return conversa; };
export const abrirConversa = (): void => { void carregar().then((c) => c?.abrir()); };
export const perguntarNaConversa = (texto: string): void => { void carregar().then((c) => c?.perguntar(texto)); };
/** Sem o chat carregado não há o que fechar. */
export const fecharConversa = (): void => { conversa?.fechar(); };
