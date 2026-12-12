/* O estado da conversa visto de fora do painel: aberta ou fechada, o humor do guia e a fila de perguntas que
   chegam antes de o painel montar (?pergunta= na URL, a busca do mapa). */
import {temRede} from '../../shared/api.ts';
import {emitir} from '../../shared/eventos.ts';
import {Loja} from '../loja.ts';

export const estado = new Loja<{aberto: boolean; focar: boolean; humor: string}>({aberto: false, focar: true, humor: 'idle'});

/** O painel registra aqui a função de perguntar; até lá, a pergunta espera na fila. */
export const ponte: {perguntar: (texto: string) => void; fila: string | null} = {
  fila: null,
  perguntar(texto) { ponte.fila = texto; },
};

export function humor(h: string): void {
  estado.set({humor: h});
  emitir('milton-humor', h);
}

export function abrir({focar = true} = {}): void {
  document.body.classList.add('assistente-aberto');
  estado.set({aberto: true, focar});
  emitir('milton-chat', true);
}

export function fechar(): void {
  document.body.classList.remove('assistente-aberto');
  estado.set({aberto: false});
  emitir('milton-chat', false);
}

/* Sem internet, o guia fica "offline" até a conexão voltar. navigator.onLine mente no Safari do iOS (diz offline
   com Wi-Fi ligado): confirma com o servidor, que o service worker não responde do cache. */
async function conferirRede(): Promise<void> { if (!navigator.onLine && !await temRede()) humor('offline'); }
addEventListener('offline', () => void conferirRede());
addEventListener('online', () => humor('idle'));
void conferirRede();
