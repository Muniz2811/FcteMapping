/* Preço que depende do grupo do RU: em vez de despejar os quatro, pergunta o grupo da pessoa uma vez (guardado no
   aparelho) e mostra só o dela, grande. "Não sei" mostra a tabela inteira. Os valores são os do texto do guia,
   com as mesmas citações: nada é calculado aqui. */
import type {ReactNode} from 'react';
import {useGuardado} from '../../app/useGuardado.ts';
import {CHAVES} from '../../shared/armazem.ts';
import {Acoes, Botao, Linha, Lista, Metrica} from '../../ui/index.ts';
import {grupoDoRotulo, type ParDeValor} from './blocos.ts';
import {Opcoes} from './Opcoes.tsx';

const NAO_SEI = 'nao-sei';

export function PorGrupo({itens, em}: {itens: ParDeValor[]; em: (t: string) => ReactNode}) {
  const [grupo, setGrupo] = useGuardado<string | null>(CHAVES.grupoDoRu, null);
  const dosGrupos = itens.filter((p) => grupoDoRotulo(p.rotulo));
  const outros = itens.filter((p) => !grupoDoRotulo(p.rotulo));
  const meu = dosGrupos.find((p) => grupoDoRotulo(p.rotulo) === grupo);
  const tabela = (lista: ParDeValor[]) => lista.length > 0 && (
    <Lista variante="agrupada">{lista.map((p, k) => <Linha key={k} titulo={em(p.rotulo)} texto={p.nota && em(p.nota)} valor={em(p.valor)} />)}</Lista>
  );

  if (meu) {
    return (
      <>
        <Metrica valor={em(meu.valor)} legenda={em([`Seu grupo: ${meu.rotulo}`, meu.nota].filter(Boolean).join(' · '))} tom="acao" />
        {tabela(outros)}
        <Acoes><Botao tipo="texto" tamanho="sm" onClick={() => setGrupo(null)}>Não é meu grupo</Botao></Acoes>
      </>
    );
  }
  if (grupo === NAO_SEI) {
    return (
      <>
        {tabela(itens)}
        <Acoes><Botao tipo="texto" tamanho="sm" onClick={() => setGrupo(null)}>Escolher meu grupo</Botao></Acoes>
      </>
    );
  }
  // a legenda é o que o próprio texto diz do grupo (quem entra, o que paga): nada é escrito aqui
  const opcoes = [
    ...dosGrupos.map((p) => ({chave: grupoDoRotulo(p.rotulo)!, titulo: em(p.rotulo), legenda: p.nota ? em(p.nota) : undefined})),
    {chave: NAO_SEI, titulo: 'Não sei', legenda: 'Mostro o valor de todos os grupos'},
  ];
  return (
    <>
      <Opcoes pergunta="Qual é o seu grupo no RU?" opcoes={opcoes} aoEscolher={setGrupo} />
      {tabela(outros)}
    </>
  );
}
