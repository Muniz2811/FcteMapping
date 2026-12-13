/* CartaoDeNota com o resumo da IA explicado: a linha "De onde veio" embaixo da frase e o toque longo no cartão. */
import {CartaoDeNota, type CartaoDeNotaProps} from '../../ui/index.ts';
import type {ResumoIA} from '../conta.ts';
import {ComOrigem, LinhaDeOndeVeio} from './DeOndeVeio.tsx';
import {explicacaoDoResumo} from './explicacao.ts';

export function NotaComOrigem({ia, ...props}: Omit<CartaoDeNotaProps, 'resumo' | 'origem'> & {ia: ResumoIA | null | undefined}) {
  if (!ia?.frase) return <CartaoDeNota {...props} resumo={ia} />;
  const explicacao = explicacaoDoResumo(ia);
  return <ComOrigem explicacao={explicacao}><CartaoDeNota {...props} resumo={ia} origem={<LinhaDeOndeVeio explicacao={explicacao} />} /></ComOrigem>;
}
