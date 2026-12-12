/* Montar do meu jeito (Grupo 04, #58 e #63): um item por compartimento da bandeja e no máximo 2
   extras. Só aparece o que está no cardápio de hoje; o que tem alergênico marcado ganha um aviso. */
import {useEffect, useState} from 'react';
import {EXTRAS, NOME_GRUPO, grupoDe, type Item} from '../../../ru/prato.ts';
import {MAX_EXTRAS, alergenoDe, type PerfilRu} from '../../../ru/perfil.ts';
import {Botao, Etiqueta, Folha, Linha, Lista, Marcador, Secao, Texto} from '../../../ui/index.ts';

export interface MontarPratoProps {
  aberta: boolean;
  aoFechar: () => void;
  grupos: string[];
  itens: Item[];
  escolha: Record<string, Item | null>;
  extras: Item[];
  perfil: PerfilRu;
  aoSalvar: (escolha: Record<string, string | null>, extras: string[]) => void;
  aoRestaurar: () => void;
}

export function MontarPrato({aberta, aoFechar, grupos, itens, escolha, extras, perfil, aoSalvar, aoRestaurar}: MontarPratoProps) {
  const [sel, setSel] = useState<Record<string, string | null>>({});
  const [ext, setExt] = useState<string[]>([]);
  useEffect(() => {
    if (!aberta) return;
    setSel(Object.fromEntries(grupos.map((g) => [g, escolha[g]?.nome || null])));
    setExt(extras.map((i) => i.nome));
  }, [aberta]);  // eslint-disable-line react-hooks/exhaustive-deps
  const aviso = (i: Item) => { const a = alergenoDe(i, perfil); return a ? <Etiqueta tom="alerta" tamanho="p">tem {a}</Etiqueta> : undefined; };
  const opcoesExtras = itens.filter((i) => EXTRAS.includes(i.categoria));
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} rotulo="Montar meu prato" titulo="Montar meu prato"
      texto="Um item por compartimento, como na bandeja do RU. Só aparece o que está no cardápio de hoje.">
      {grupos.map((g) => {
        const opcoes = itens.filter((i) => grupoDe(i.categoria) === g);
        if (!opcoes.length) return null;
        const nome = NOME_GRUPO[g] || g;
        return (
          <Secao key={g} rotulo={nome}>
            <Lista escolha rotulo={nome}>
              {opcoes.map((i) => <Linha key={i.nome} titulo={i.nome} direita={aviso(i)} marcado={sel[g] === i.nome} onClick={() => setSel({...sel, [g]: i.nome})} />)}
              <Linha titulo={`Sem ${nome.toLowerCase()}`} marcado={!sel[g]} onClick={() => setSel({...sel, [g]: null})} />
            </Lista>
          </Secao>
        );
      })}
      {opcoesExtras.length > 0 && (
        <Secao rotulo={`Extras (até ${MAX_EXTRAS})`}>
          <Lista variante="agrupada">
            {opcoesExtras.map((i) => {
              const marcado = ext.includes(i.nome);
              return (
                <Linha key={i.nome} rotulo titulo={i.nome} direita={<>{aviso(i)}<Marcador marcado={marcado} desligado={!marcado && ext.length >= MAX_EXTRAS}
                  aoMudar={() => setExt(marcado ? ext.filter((n) => n !== i.nome) : [...ext, i.nome])} /></>} />
              );
            })}
          </Lista>
        </Secao>
      )}
      <Texto tipo="legenda">As trilhas vegetarianas não são sem lactose nem sem glúten: confira as etiquetas de cada item.</Texto>
      <Botao bloco onClick={() => { aoSalvar(sel, ext); aoFechar(); }}>Usar este prato</Botao>
      <Botao tipo="discreto" bloco onClick={() => { aoRestaurar(); aoFechar(); }}>Voltar para o prato sugerido</Botao>
    </Folha>
  );
}
