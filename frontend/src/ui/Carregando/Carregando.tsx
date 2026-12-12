/* (11/12) Carregando: a mesma logo Kampi animada da abertura (index.html, styles/abertura.css),
   para telas que ainda estão baixando e antes ficavam vazias. A logo é copiada do index.html
   quando este arquivo carrega, antes de a abertura ser removida. Só aparece se a espera passar
   de ~200 ms (.ab--tela em abertura.css), para não piscar em quem já tem tudo em cache. */
export const LOGO = document.querySelector('#abertura .ab-logo')?.outerHTML || '';
export const ADESIVOS = document.querySelector('#abertura .ab-adesivos')?.outerHTML || '';

export function Carregando({texto = 'Carregando…'}: {texto?: string}) {
  return (
    <div className="ab ab--tela" role="status" aria-live="polite" aria-busy="true">
      {/* display:contents: o invólucro não pode virar item da grade do .ab (place-items:center);
          senão a grade ganha uma segunda linha e a logo desce para a metade de baixo */}
      {ADESIVOS ? <span style={{display: 'contents'}} dangerouslySetInnerHTML={{__html: ADESIVOS}} /> : null}
      <div className="ab-centro">
        {LOGO ? <span style={{display: 'contents'}} dangerouslySetInnerHTML={{__html: LOGO}} /> : null}
        <p className="ab-texto">{texto}</p>
      </div>
    </div>
  );
}
