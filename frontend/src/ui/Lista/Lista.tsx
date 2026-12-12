/* Lista de Linhas (ou de Cartões). agrupada: tudo num cartão só, com divisor entre os itens (o
   .grupo-lista do Perfil); simples: itens soltos com espaço entre eles (.lista-simples); embutida:
   dentro de um Cartao, só os divisores (o cartão já é a moldura); trilha: passos em sequência, um traço
   liga o ícone de cada Linha ao da seguinte (o passo a passo da rota).
   escolha: uma escolha única (tema, perfil de exemplo, curso): vira radiogroup, agrupada, e cada
   item é uma <Linha marcado>; com colunas={2}, uma grade de <Opcao vertical radio>. */
import {Children, type ReactNode} from 'react';
import './Lista.css';

export interface ListaProps {
  variante?: 'agrupada' | 'simples' | 'embutida' | 'trilha';
  /** Escolha única: role=radiogroup (os filhos são <Linha marcado={…}>). */
  escolha?: boolean;
  /** Com escolha: grade de 2 colunas sem moldura (Opcao vertical, as escolhas da entrevista). */
  colunas?: 2;
  /** Nome da lista para o leitor de tela. */
  rotulo?: string;
  className?: string;
  children: ReactNode;
}

export function Lista({variante = 'simples', escolha, colunas, rotulo, className = '', children}: ListaProps) {
  const itens = Children.toArray(children);
  if (escolha) {
    return <div role="radiogroup" aria-label={rotulo} className={`k-lista ${colunas ? 'k-lista--grade' : 'k-lista--agrupada'} ${className}`.trim()}>{itens}</div>;
  }
  return (
    <ul className={`k-lista k-lista--${variante} ${className}`.trim()} aria-label={rotulo}>
      {itens.map((filho, i) => <li key={i}>{filho}</li>)}
    </ul>
  );
}
