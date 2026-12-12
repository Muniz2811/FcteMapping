/* Antes da primeira pergunta: o guia grande, um oi e três atalhos. O resto a pessoa descobre conversando. */
import {MODO_DEMO} from '../../app/demo.ts';
import {lerGrade} from '../../app/grade.ts';
import {useGuia} from '../../pets/usarGuia.ts';
import {DIAS_LONGOS} from '../../shared/tempo.ts';
import {Chip, Chips, Linha, Lista, Milton, Secao, Texto, Titulo} from '../../ui/index.ts';

const ATALHOS = [
  {icone: 'badges/ru', titulo: 'O que tem no almoço?', texto: 'O cardápio de hoje no prato', pergunta: 'O que tem no almoço hoje?'},
  {icone: 'badges/aula', titulo: 'Onde fica uma sala', texto: 'Eu te levo até a porta', pergunta: 'Onde fica o Lab. de Hardware?'},
  {icone: 'sistema/grade', titulo: 'Como vai ser meu dia?', texto: 'Aulas, tempos livres e trajetos de amanhã', pergunta: 'Como vai ser meu dia amanhã?'},
];
/** Na demonstração: perguntas que mostram o que a IA faz além dos atalhos. */
const EXPERIMENTE = [
  {rotulo: 'Pré-requisitos de BD 1', pergunta: 'Quais os pré-requisitos de Banco de Dados 1?'},
  {rotulo: 'Banheiro mais perto', pergunta: 'Qual o banheiro mais perto?'},
  {rotulo: 'Duas perguntas juntas', pergunta: 'Onde fica a I10 e o que tem no almoço hoje?'},
  {rotulo: 'Tô ansioso com as provas', pergunta: 'Tô muito ansioso com as provas'},
];

/** "Como vai ser meu dia?" na demonstração: se amanhã não tem aula (fim de semana), o próximo dia que tem. */
function ajustar(pergunta: string): string {
  if (!MODO_DEMO || !pergunta.includes('meu dia')) return pergunta;
  const dias = new Set(lerGrade().flatMap((a) => a.dias));
  const proximo = [1, 2, 3, 4, 5, 6, 7].map((i) => (new Date().getDay() + i) % 7).find((d) => dias.has(d));
  return proximo === undefined || proximo === (new Date().getDay() + 1) % 7 ? pergunta : `Como vai ser meu dia na ${DIAS_LONGOS[proximo]}?`;
}

export function Abertura({perguntar}: {perguntar: (texto: string) => void}) {
  const g = useGuia();
  return (
    <section className="chat-abertura" aria-label="Como usar">
      <Milton tamanho={112} humor="feliz" />
      <div><Titulo nivel={2} alinhar="centro">{`Oi! Eu sou ${g.o}`}</Titulo><Texto tom="secundario" alinhar="centro">Em que posso te ajudar hoje?</Texto></div>
      <Lista variante="agrupada" rotulo="Sugestões">{ATALHOS.map((a) => <Linha key={a.titulo} icone={a.icone} titulo={a.titulo} texto={a.texto} seta onClick={() => perguntar(ajustar(a.pergunta))} />)}</Lista>
      {MODO_DEMO && <Secao rotulo="Experimente também"><Chips>{EXPERIMENTE.map((e) => <Chip key={e.rotulo} contorno onClick={() => perguntar(e.pergunta)}>{e.rotulo}</Chip>)}</Chips></Secao>}
    </section>
  );
}
