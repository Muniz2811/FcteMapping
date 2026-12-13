/* "Como chego na minha próxima aula?": a grade fica no aparelho, então o app sabe a sala e responde sem
   perguntar qual é; a origem segue o mesmo caminho do "mais perto" (GPS, pedir a localização ou "onde você está"). */
import {proximaAula} from '../../app/grade.ts';
import {guia} from '../../pets/guia.ts';
import {DIAS_LONGOS} from '../../shared/tempo.ts';
import {semAcento} from '../../shared/texto.ts';
import {localDaSala} from '../navegacao_chat.ts';
import {prepararNavegacao} from './consultar.ts';
import type {Parte, Resposta} from './tipos.ts';

const parteDoGuia = (parte: Partial<Parte>): Parte => ({grupo: 'assistente', rotulo: guia().nome, encontrou_base: true, fontes: [], ...parte});
const minhaParte = (parte: Partial<Parte>): Resposta => ({partes: [parteDoGuia(parte)]});
/** 25 -> "25 min", 130 -> "2 h 10 min". */
const duracao = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);

/** "Como chego na minha próxima aula?": a grade está no aparelho, então o app responde sem perguntar qual sala. */
export const pedeAProximaAula = (pergunta: string): boolean => {
  const t = semAcento(pergunta);
  return /\b(proxima aula|minha aula|aula de agora|sala da (proxima|minha) aula)\b/.test(t) && /\b(como (chego|chegar|vou)|onde (e|fica)|rota|caminho|me lev[ae]|qual sala|que sala)\b/.test(t);
};

export async function respostaDaAula(): Promise<Resposta> {
  const prox = proximaAula();
  if (!prox) return minhaParte({resposta: 'Não achei aula na sua grade. Me conta suas aulas que eu te levo até a sala.', acoes: [{url: '/?tela=grade/semana', rotulo: 'Montar minha grade'}]});
  const {aula} = prox;
  const quando = prox.hoje ? (prox.faltaMin > 0 ? `hoje às ${aula.inicio}, daqui a ${duracao(prox.faltaMin)}` : `agora (até ${aula.fim})`) : `${DIAS_LONGOS[prox.dia]} às ${aula.inicio}`;
  const intro = `Sua próxima aula é **${aula.nome}**, ${quando}, em ${aula.local}.`;
  const local = aula.predio && aula.sala ? await localDaSala(aula.predio, aula.sala).catch(() => null) : null;
  if (!local) return minhaParte({resposta: `${intro} Essa sala ainda não está no mapa, então não consigo traçar o caminho até ela.`});
  return {partes: [await prepararNavegacao(parteDoGuia({navegacao: {operacao: 'proximidade', total: 1, acessivel: false, locais: [local], intro}}))]};
}

