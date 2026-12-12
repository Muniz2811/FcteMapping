/* Acesso ao DOM das partes imperativas do mapa (chat, configurações, cartão do RU).

   `$` devolve o elemento como `El`: a interseção dos tipos de elemento que essas páginas
   usam por id (campo, lista, botão, imagem, diálogo...). Assim `.value`, `.checked`,
   `.showModal()` e afins são verificados pelo nome sem um cast em cada linha. Um id que não
   existe ainda quebra em tempo de execução, como antes. */
export type El = HTMLElement & HTMLInputElement & HTMLTextAreaElement & HTMLAnchorElement
  & HTMLImageElement & HTMLDialogElement & HTMLFormElement & HTMLVideoElement & HTMLDetailsElement;

export const $ = (id: string): El => document.getElementById(id) as El;
