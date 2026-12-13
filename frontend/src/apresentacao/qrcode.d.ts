/* Tipos mínimos do pacote qrcode (o @types/qrcode puxa os tipos do Node para o app todo). Só o que qr.ts usa. */
declare module 'qrcode' {
  interface Opcoes {type?: 'svg'; margin?: number; errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H'; color?: {dark?: string; light?: string}}
  const QRCode: {toString(texto: string, opcoes?: Opcoes): Promise<string>};
  export default QRCode;
}
