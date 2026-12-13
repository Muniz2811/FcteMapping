/* Antes da primeira pergunta: só o guia grande e um oi. (13/12) Sem atalhos nem "Experimente também": a pessoa
   pergunta na caixa embaixo. */
import {useGuia} from '../../pets/usarGuia.ts';
import {Milton, Texto, Titulo} from '../../ui/index.ts';

export function Abertura() {
  const g = useGuia();
  return (
    <section className="chat-abertura" aria-label="Como usar">
      <Milton tamanho={112} humor="feliz" />
      <div><Titulo nivel={2} alinhar="centro">{`Oi! Eu sou ${g.o}`}</Titulo><Texto tom="secundario" alinhar="centro">Em que posso te ajudar hoje?</Texto></div>
    </section>
  );
}
