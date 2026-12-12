/* Cardápio completo (Figma 52:2490): tudo o que o RU serve na refeição, um item por compartimento,
   com as alternativas ("ou proteína de soja") e o que contém. Os extras vão juntos em "Acompanha". */
import {useState} from 'react';
import {voltar} from '../../navegacao.ts';
import {EXTRAS, NOME_GRUPO, grupoDe, type Item} from '../../../ru/prato.ts';
import {modoAvancado} from '../../../shared/modo.ts';
import {Esqueleto, Estado, Linha, Lista, Tela, Texto, Topo} from '../../../ui/index.ts';
import {itensDe, useCardapio} from './useCardapio.ts';
import {Refeicoes} from './Refeicoes.tsx';

function porGrupo(itens: Item[]): {grupo: string; itens: Item[]}[] {
  const grupos: {grupo: string; itens: Item[]}[] = [];
  for (const i of itens) {
    const g = EXTRAS.includes(i.categoria) ? 'acompanha' : grupoDe(i.categoria);
    const achado = grupos.find((x) => x.grupo === g);
    if (achado) achado.itens.push(i); else grupos.push({grupo: g, itens: [i]});
  }
  return grupos;
}

function apoio(grupo: string, lista: Item[]): string {
  if (grupo === 'acompanha') return 'Acompanha';
  return [NOME_GRUPO[grupo] || grupo,
    ...lista.slice(1).map((i) => `ou ${i.nome.toLowerCase()}${i.categoria === 'vegetariano' ? ' (veg.)' : ''}`),
    ...(lista[0].tags || []).filter((t) => !/vegan|vegetar/.test(t)).map((t) => `contém ${t}`)].join(' · ');
}

export function CardapioCompleto({refeicao}: {refeicao: string | null}) {
  const [atual, setAtual] = useState<string | null>(refeicao);
  const {dados, erro, carregando} = useCardapio(atual);
  const grupos = porGrupo(itensDe(dados));
  return (
    <Tela topo={<Topo titulo="Cardápio de hoje" aoVoltar={() => voltar('ru')} subtitulo={dados ? `${dados.refeicao.nome}, ${dados.refeicao.inicio}–${dados.refeicao.fim}` : undefined} />}>
      <Refeicoes refeicoes={dados?.refeicoes || []} atual={dados?.refeicao.id || atual || 'almoco'} aoEscolher={setAtual} />
      {erro && <Estado tipo="erro" titulo={erro} />}
      {!erro && carregando && !grupos.length && <Esqueleto forma="lista" quantos={5} rotulo="Carregando o cardápio" />}
      {!erro && !carregando && !grupos.length && <Estado titulo="Ainda não publicado" texto="O RU ainda não publicou esta refeição." />}
      {!erro && grupos.length > 0 && (
        <Lista variante="agrupada" rotulo="Cardápio">
          {grupos.map(({grupo, itens}) => (
            <Linha key={grupo} titulo={grupo === 'acompanha' ? itens.map((i) => i.nome).join(', ') : itens[0].nome} texto={apoio(grupo, itens)} />
          ))}
        </Lista>
      )}
      <Texto tipo="legenda">O cardápio pode mudar sem aviso, tá?{modoAvancado() && ' Fonte: RUmo (Grupo 04), a partir da DRU/UnB.'}</Texto>
    </Tela>
  );
}
