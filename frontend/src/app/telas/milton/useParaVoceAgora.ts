/* "Para você agora": até três atalhos com o que já se sabe (a próxima aula, o almoço para avaliar, os eventos em
   que a pessoa vai e o RU de hoje), na ordem do que pede resposta primeiro. */
import {useEffect, useState} from 'react';
import {CHAVES, ler} from '../../../shared/armazem.ts';
import {cardapioAgora} from '../../../shared/cardapio.ts';
import {DIAS_LONGOS, minutoDoDia} from '../../../shared/tempo.ts';
import {maiuscula} from '../../../shared/texto.ts';
import {GRUPOS_PRATO, grupoDe, itensValidos, type Item} from '../../../ru/prato.ts';
import {fonte} from '../../FonteDeDados.ts';
import {proximaAula, textoFalta} from '../../grade.ts';
import {abrirNoMapa, irPara} from '../../navegacao.ts';

export interface Atalho {id: string; icone: string; titulo: string; texto: string; abrir: () => void}
const MAXIMO = 3;

interface Cardapio {refeicao: {nome: string; inicio: string; fim: string}; cardapio?: {itens?: Item[]}}

function atalhoDoRu({refeicao: r, cardapio}: Cardapio): Atalho {
  const itens = itensValidos(cardapio?.itens);
  const nomes = ['proteina', 'feijao', 'legume'].map((g) => itens.find((i) => grupoDe(i.categoria) === g && GRUPOS_PRATO.includes(g))?.nome).filter(Boolean) as string[];
  return {
    id: 'ru', icone: 'badges/ru', texto: `${r.nome} no RU, ${r.inicio} às ${r.fim}`, abrir: () => irPara('ru'),
    titulo: nomes.length ? nomes.map((n, i) => (i ? n.toLowerCase() : n).split(/ (ao|à|com|de) /)[0]).join(', ').replace(/, ([^,]*)$/, ' e $1') : `${r.nome}: cardápio não publicado`,
  };
}

function atalhoDaAula(): Atalho {
  const p = proximaAula();
  if (!p) return {id: 'grade', icone: 'sistema/grade', titulo: 'Me conta suas aulas', texto: 'Eu aviso da próxima e deixo a rota pronta', abrir: () => irPara('grade')};
  const {aula} = p;
  const temRota = aula.predio && aula.sala;
  const quando = p.hoje ? (p.faltaMin === 0 ? 'Agora' : `Hoje ${textoFalta(p.faltaMin)}`) : `${maiuscula(DIAS_LONGOS[p.dia])}, ${aula.inicio}`;
  return {id: 'aula', icone: 'badges/aula', titulo: aula.nome, texto: `${quando}, ${aula.local || 'sala não informada'}`,
    abrir: () => (temRota ? abrirNoMapa(`#rota=|${aula.predio}/${aula.sala}`) : irPara('grade/semana'))};
}

export function useParaVoceAgora(): Atalho[] {
  const [ru, setRu] = useState<Atalho | null>(null);
  useEffect(() => {
    let vivo = true;
    void cardapioAgora<Cardapio>().then((d) => { if (vivo && d?.refeicao) setRu(atalhoDoRu(d)); });
    return () => { vivo = false; };
  }, []);
  const m = minutoDoDia();
  const perguntaDoAlmoco = m >= 760 && m <= 900 && ler<string>(CHAVES.ultimoPedido, '') !== new Date().toDateString();
  const vou = ler<{id: string; fim: string; titulo: string}[]>(CHAVES.eventosVouLista, []).filter((e) => new Date(e.fim).getTime() > Date.now()).slice(0, 2);
  return [
    atalhoDaAula(),
    ...(perguntaDoAlmoco ? [{id: 'almoco', icone: 'badges/ru', titulo: 'Como tava o almoço?', texto: 'Um toque e entra no resumo de todo mundo', abrir: () => irPara('avaliar/almoco')}] : []),
    ...vou.map((e) => ({id: e.id, icone: 'badges/evento', titulo: e.titulo, texto: 'Você marcou que vai', abrir: () => irPara(`eventos/${e.id}`)})),
    ...(ru ? [ru] : []),
    ...fonte.atalhosDoMilton.map((a) => ({...a, abrir: () => irPara(a.tela)})),
  ].slice(0, MAXIMO);
}
