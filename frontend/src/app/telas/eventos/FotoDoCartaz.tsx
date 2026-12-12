/* Foto do cartaz (Figma 40:1692): a câmera do kit com o cartaz desenhado no quadro. Sem foto, a pessoa
   preenche à mão; na demonstração, um cartaz de exemplo já chega lendo. */
import {irPara, voltar} from '../../navegacao.ts';
import {CHAVES, gravar} from '../../../shared/armazem.ts';
import {MODO_DEMO} from '../../demo.ts';
import {Botao, Camera} from '../../../ui/index.ts';
import {cartazDeExemplo, definirFotoDoCartaz} from './cartaz.ts';

/** O cartaz desenhado do Figma (só formas), dentro do quadro da câmera e no Confere sem foto. */
export function CartazDesenhado({torto = false}: {torto?: boolean}) {
  return (
    <div className={`cartaz ${torto ? 'cartaz--torto' : ''}`.trim()} aria-hidden="true">
      <i className="c-sol" /><i className="c-faixa" /><i className="c-risco l1" /><i className="c-risco l2" /><i className="c-traco" /><i className="c-qr" />
    </div>
  );
}

export function FotoDoCartaz() {
  const conferir = () => irPara('eventos/confere', {substituir: true});
  const usarExemplo = async () => {
    definirFotoDoCartaz(await cartazDeExemplo(), true);
    gravar(CHAVES.rascunhoEvento, null);   // formulário limpo: o que aparecer nele veio da leitura
    conferir();
  };
  return (
    <Camera dica="Enquadra o cartaz" aoFechar={() => voltar('eventos')} rotuloObturador="Tirar foto do cartaz"
      aoEscolher={(f) => { definirFotoDoCartaz(URL.createObjectURL(f)); conferir(); }}
      rodape={<>
        {MODO_DEMO && <Botao tipo="texto" onClick={() => void usarExemplo()}>Usar um cartaz de exemplo</Botao>}
        <Botao tipo="texto" onClick={() => { definirFotoDoCartaz(''); conferir(); }}>Preencher sem foto</Botao>
      </>}>
      <CartazDesenhado torto />
    </Camera>
  );
}
