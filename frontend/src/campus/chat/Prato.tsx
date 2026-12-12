/* O prato do dia desenhado na conversa, para ver o que é a comida: o mesmo desenho da tela do RU (modo leve), com
   o primeiro item de cada grupo. O SVG é desenhado aqui por src/ru/prato.ts, que escapa os nomes. */
import {EXTRAS, GRUPOS_DESJEJUM, GRUPOS_PRATO, NOME_GRUPO, desenharPrato, grupoDe, icone, type Item} from '../../ru/prato.ts';
import {modoAvancado} from '../../shared/modo.ts';
import {Botao, CabecalhoDeCartao, Linha, Lista} from '../../ui/index.ts';
import type {PratoRU} from './tipos.ts';
import '../../ru/prato.css';

export function PratoNoChat({prato}: {prato: PratoRU}) {
  const itens = (prato.itens || []).filter((i) => typeof i?.nome === 'string');
  if (!itens.length) return null;
  const grupos = prato.refeicao?.id === 'desjejum' ? GRUPOS_DESJEJUM : GRUPOS_PRATO;
  const doGrupo = (g: string) => itens.find((i) => grupoDe(i.categoria) === g && i.categoria !== 'vegetariano') || itens.find((i) => grupoDe(i.categoria) === g) || null;
  const escolha = Object.fromEntries(grupos.map((g) => [g, doGrupo(g)]));
  const extras = itens.filter((i) => !grupos.includes(grupoDe(i.categoria)) && (EXTRAS.includes(i.categoria) || !GRUPOS_PRATO.includes(grupoDe(i.categoria))));
  const linhas: [string, Item][] = [
    ...grupos.flatMap((g): [string, Item][] => (escolha[g] ? [[g, escolha[g]!]] : [])),
    ...extras.map((i): [string, Item] => [i.categoria, i]),
    ...itens.filter((i) => i.categoria === 'vegetariano' && !Object.values(escolha).includes(i)).map((i): [string, Item] => ['proteina', i]),
  ];
  const [, mes, dia] = String(prato.data || '').split('-');
  return (
    <>
      <CabecalhoDeCartao titulo={prato.refeicao?.nome || 'Refeição'} legenda={[prato.dia_semana, dia && `${dia}/${mes}`, prato.refeicao?.inicio && `${prato.refeicao.inicio} às ${prato.refeicao.fim}`].filter(Boolean).join(', ')} />
      <div className="chat-prato" dangerouslySetInnerHTML={{__html: desenharPrato({grupos, escolha, extras})}} />
      <Lista variante="embutida">
        {linhas.map(([g, item], i) => <Linha key={i} inicio={<i className="chat-prato-item" aria-hidden="true" dangerouslySetInnerHTML={{__html: icone(g, item)}} />}
          titulo={item.nome} texto={item.categoria === 'vegetariano' ? 'Vegetariana' : NOME_GRUPO[g] || g} />)}
      </Lista>
      {modoAvancado() && <Botao tipo="secundario" bloco href={prato.url || '/?tela=ru'}>Montar meu prato</Botao>}
    </>
  );
}
