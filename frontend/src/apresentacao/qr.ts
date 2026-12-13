/* QR code para abrir o app, no canto da tela de espera e de todos os slides. Aponta para o endereço em que a
   apresentação está aberta (o mesmo site serve o app em /), então vale no local, no Render ou noutro domínio. */
import QRCode from 'qrcode';

export async function montarQr(el: HTMLElement): Promise<void> {
  const css = getComputedStyle(document.documentElement);
  const cor = (token: string) => css.getPropertyValue(token).trim();
  el.innerHTML = await QRCode.toString(`${location.origin}/`, {type: 'svg', margin: 1, errorCorrectionLevel: 'M',
    color: {dark: cor('--pal-grafite-725'), light: cor('--pal-branco')}});
  el.title = `${location.origin}/`;
}
