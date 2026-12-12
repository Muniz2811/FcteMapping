/* As mensagens da conversa: a sua pergunta, a resposta do guia (um cartão por parte), o erro e a espera. */
import {useEffect, useState} from 'react';
import {modoAvancado} from '../../shared/modo.ts';
import {Acoes, Balao, Botao, CabecalhoDeCartao, Cartao, Esqueleto, Icone, Texto, Titulo} from '../../ui/index.ts';
import {falhaDaIa} from './consultar.ts';
import {ponte} from './conversa.ts';
import {ParteDaResposta} from './ParteDaResposta.tsx';
import {inline} from './Texto.tsx';
import type {Resposta} from './tipos.ts';

export const Pergunta = ({texto}: {texto: string}) => <Balao autor="voce">{texto}</Balao>;

function Erro({erro, pergunta}: {erro: string; pergunta: string}) {
  const daIa = falhaDaIa(erro);
  return (
    <Cartao acoes={daIa && <Acoes><Botao tamanho="sm" onClick={() => ponte.perguntar(pergunta)}>Tentar de novo</Botao><Botao tipo="secundario" tamanho="sm" href="/?tela=ru">Ver cardápio</Botao></Acoes>}>
      <Texto>{daIa ? 'Ops, essa eu não consegui agora. Tenta de novo daqui a pouquinho?' : erro}</Texto>
    </Cartao>
  );
}

export function RespostaDoGuia({resposta, pergunta}: {resposta: Resposta; pergunta: string}) {
  const partes = resposta.erro ? [] : resposta.partes || [];
  const fala = resposta.milton?.fala;
  // a fala vai dentro do primeiro cartão; sozinha só quando não há cartão (ou no modo avançado)
  const falaSolta = fala && (modoAvancado() || !partes.length);
  return (
    <div className="chat-resposta">
      {falaSolta && <Cartao><Titulo nivel={3} como="p">{inline(fala)}</Titulo></Cartao>}
      {resposta.erro && <Erro erro={resposta.erro} pergunta={pergunta} />}
      {partes.map((p, i) => <ParteDaResposta key={i} parte={p} fala={i === 0 && !falaSolta ? fala : undefined} pergunta={pergunta} roteamento={resposta.roteamento} />)}
    </div>
  );
}

const ASSUNTOS: {re: RegExp; icone: string; frases: string[]}[] = [
  {re: /meu dia|minha agenda|minhas aulas|tenho aula|que aulas?/i, icone: 'sistema/grade', frases: ['Abrindo sua grade…', 'Montando seu dia…', 'Calculando os trajetos…']},
  {re: /almo[cç]o|jantar|caf[eé]|card[aá]pio|\bru\b|comida|prato|refei[cç]/i, icone: 'badges/ru', frases: ['Espiando a cozinha do RU…', 'Conferindo o cardápio…', 'Hmm, tá cheirando bem…']},
  {re: /onde|sala|lab|banheiro|pr[eé]dio|andar|chegar|rota|perto/i, icone: 'abas/mapa-ativo', frases: ['Procurando no mapa…', 'Andando pelos corredores…', 'Achando o melhor caminho…']},
  {re: /[oô]nibus|bus[aã]o|brt|transporte/i, icone: 'badges/onibus', frases: ['Olhando as linhas…', 'Preparando sua viagem…']},
  {re: /disciplina|mat[eé]ria|pr[eé]-?requisito|matr[ií]cula|turma|fluxo/i, icone: 'sistema/grade', frases: ['Folheando o fluxo do curso…', 'Conferindo as disciplinas…']},
];
const PADRAO = {icone: 'abas/milton-ativo', frases: ['Pensando aqui…', 'Juntando as peças…', 'Já já te respondo…']};
const DEMORA = ['Só mais um pouquinho…', 'Tá quase, prometo!', 'Essa tá dando trabalho, mas eu acho!'];

/** A espera: o ícone do assunto e uma frase que troca sozinha; depois de 8 s, as frases dizem que está demorando. */
export function Pensando({pergunta}: {pergunta: string}) {
  const assunto = ASSUNTOS.find((a) => a.re.test(pergunta)) || PADRAO;
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => x + 1), 2400); return () => clearInterval(t); }, []);
  const frases = i > 3 ? DEMORA : assunto.frases;
  return (
    <div className="chat-resposta" id="pensando" role="status" aria-live="polite">
      <Cartao ocupado>
        <CabecalhoDeCartao como="p" inicio={<Icone nome={assunto.icone} tamanho="badge" className="chat-pensa" />} titulo={frases[i % frases.length]} />
        <Esqueleto linhas={2} rotulo="Esperando a resposta" />
      </Cartao>
    </div>
  );
}
