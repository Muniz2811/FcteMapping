/* A conversa com o guia na URL (?tela=ia): abrir grava a rota, fechar volta, e a URL manda de volta. F5 com
   ?tela=ia reabre a conversa; o voltar do navegador fecha; ir para outra tela fecha. O chat (campus/chat) não
   sabe de rota: só avisa 'milton-chat' quando abre ou fecha. */
import {aoMudarTela, irPara, telaAtual, voltar} from './navegacao.ts';
import {ouvir} from '../shared/eventos.ts';
import {abrirConversa, fecharConversa} from '../shared/milton.ts';

const TELA_DA_CONVERSA = 'ia';

export function ligarConversaNaUrl(): void {
  let aberta = false;
  ouvir('milton-chat', (abriu) => {
    aberta = abriu;
    if (abriu) { if (telaAtual() !== TELA_DA_CONVERSA) irPara(TELA_DA_CONVERSA); return; }
    // Fechou: volta de onde veio. Quem fecha para ir a outra tela (uma aba, "Ajustes") já trocou a rota no
    // mesmo instante; só volta se a rota ainda for a da conversa.
    setTimeout(() => { if (!aberta && telaAtual() === TELA_DA_CONVERSA) voltar(); }, 0);
  });
  const seguirAUrl = () => {
    const naConversa = telaAtual() === TELA_DA_CONVERSA;
    if (naConversa && !aberta) abrirConversa();
    else if (!naConversa && aberta) fecharConversa();
  };
  aoMudarTela(seguirAUrl);
  seguirAUrl();
}
