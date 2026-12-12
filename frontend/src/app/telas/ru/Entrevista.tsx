/* 04 · Entrevista (Figma 18:1270): cinco perguntas rápidas que montam o prato (objetivo, como você
   come, alergias, refeições e do que gosta). Fica guardada neste aparelho. As frases do guia não
   fingem saber nada da pessoa (antes, "você comentou de glúten, já marquei" aparecia com nada marcado). */
import {useState} from 'react';
import {irPara, voltar} from '../../navegacao.ts';
import {CHAVES} from '../../../shared/armazem.ts';
import {useGuardado} from '../../useGuardado.ts';
import {GOSTOS} from '../../gostos.ts';
import {ALERGENO, PERFIL_PADRAO, PORCOES, ROTULO_REFEICAO, type PerfilRu} from '../../../ru/perfil.ts';
import {Aviso, Botao, Campo, Chip, Chips, Contador, Icone, Interruptor, Linha, Lista, Opcao, TelaDeConclusao, TelaDePassos} from '../../../ui/index.ts';

const TITULOS = ['Qual seu objetivo?', 'Como você come?', 'Alguma alergia?', 'Quais refeições?', 'Do que você mais gosta?'];
const PALPITES = [
  'Deixei "mais leve" marcado. Troca se quiser.',
  'Marquei "de tudo". Confere?',
  'Se tiver alguma, eu tiro do seu prato e te aviso.',
  'Almoço e jantar costumam bater com os horários de aula.',
  'Quando tiver no cardápio, eu te aviso no mapa.',
];
const OBJETIVOS = [['leve', 'Mais leve', 'mais-leve'], ['massa', 'Mais massa', 'mais-massa'], ['bem', 'Comer bem', 'comer-bem'], ['pratico', 'Praticidade', 'praticidade']] as const;
const DIETAS = [['tudo', 'De tudo', 'de-tudo'], ['vegetariano', 'Vegetariano', 'vegetariano'], ['vegano', 'Vegano', 'vegano'], ['sem-carne', 'Sem carne', 'sem-carne']] as const;
const REFEICOES = [['desjejum', 'cafe'], ['almoco', 'almoco'], ['jantar', 'jantar']] as const;
const SO_CARNE = ['frango', 'carne', 'peixe'];
const alterna = (lista: string[], x: string) => (lista.includes(x) ? lista.filter((y) => y !== x) : [...lista, x]);

function Conclusao({p}: {p: PerfilRu}) {
  const objetivo = OBJETIVOS.find(([id]) => id === p.objetivo)?.[1] ?? 'Praticidade';
  const resumo = [objetivo, ...p.alergias.map((a) => `Sem ${a.toLowerCase()}`), ...GOSTOS.filter((g) => p.gostos?.includes(g.id)).slice(0, 3).map((g) => g.rotulo),
    p.refeicoes.map((r) => ROTULO_REFEICAO[r].toLowerCase()).join(' e ').replace(/^./, (c) => c.toUpperCase())].filter(Boolean);
  return (
    <TelaDeConclusao titulo="Tudo certo!" texto={<Chips>{resumo.map((r) => <Chip key={r} contorno>{r}</Chip>)}</Chips>}
      acoes={<Botao bloco onClick={() => irPara('ru', {substituir: true})}>Ver meu RU</Botao>} />
  );
}

export function Entrevista() {
  const [salvo, salvar] = useGuardado<PerfilRu>(CHAVES.ru, PERFIL_PADRAO);
  const [p, setP] = useState<PerfilRu>(salvo);
  const [passo, setPasso] = useState(0);
  const [outra, setOutra] = useState<string | null>(null);
  const mudar = (parte: Partial<PerfilRu>) => setP({...p, ...parte});
  const avancar = () => setPasso(passo + 1);
  if (passo === 5) return <Conclusao p={p} />;

  const escolhas = (lista: typeof OBJETIVOS | typeof DIETAS, campo: 'objetivo' | 'dieta', rotulo: string) => (
    <Lista escolha colunas={2} rotulo={rotulo}>
      {lista.map(([id, nome, figura]) => <Opcao key={id} vertical radio figura={`ru/${figura}`} titulo={nome} ativo={p[campo] === id} onClick={() => mudar({[campo]: id})} />)}
    </Lista>
  );
  const juntarOutra = () => { const t = (outra || '').trim(); if (t && !p.alergias.includes(t)) mudar({alergias: [...p.alergias, t]}); setOutra(null); };

  return (
    <TelaDePassos passo={passo} total={5} titulo={TITULOS[passo]} aoVoltar={() => (passo ? setPasso(passo - 1) : voltar('ru'))}
      acoes={<>
        <Botao bloco onClick={passo === 4 ? () => { salvar({...p, feito: true}); setPasso(5); } : avancar}>{passo === 4 ? 'Pronto' : 'Continuar'}</Botao>
        {passo === 2 && <Botao tipo="discreto" bloco onClick={() => { mudar({alergias: []}); avancar(); }}>Não tenho</Botao>}
      </>}>
      <Aviso milton compacto>{PALPITES[passo]}</Aviso>
      {passo === 0 && escolhas(OBJETIVOS, 'objetivo', 'Objetivo')}
      {passo === 1 && <>
        {escolhas(DIETAS, 'dieta', 'Como você come')}
        <Contador rotulo="Porção" valor={p.porcao} min={0} max={2} formatar={(v) => PORCOES[v]} aoMudar={(v) => mudar({porcao: v})} />
      </>}
      {passo === 2 && (
        <Chips rotulo="Alergias">
          {[...new Set([...Object.keys(ALERGENO), ...p.alergias])].map((a) => (
            <Chip tamanho="g" key={a} contorno ativo={p.alergias.includes(a)} onClick={() => mudar({alergias: alterna(p.alergias, a)})}>{a}</Chip>
          ))}
          {outra === null
            ? <Chip tamanho="g" contorno onClick={() => setOutra('')}>+ Outra</Chip>
            : <Campo autoFocus valor={outra} aoMudar={setOutra} maxLength={30} placeholder="Qual?" aria-label="Outra alergia"
                onKeyDown={(e) => { if (e.key === 'Enter') juntarOutra(); }} onBlur={juntarOutra} />}
        </Chips>
      )}
      {passo === 3 && (
        <Lista variante="agrupada" rotulo="Refeições">
          {REFEICOES.map(([id, figura]) => (
            <Linha key={id} rotulo inicio={<Icone nome={`ru/${figura}`} tamanho={48} />} titulo={ROTULO_REFEICAO[id]}
              direita={<Interruptor ligado={p.refeicoes.includes(id)} aoMudar={() => mudar({refeicoes: alterna(p.refeicoes, id)})} />} />
          ))}
        </Lista>
      )}
      {passo === 4 && (
        <Chips rotulo="Pratos de que você gosta">
          {GOSTOS.filter((g) => p.dieta === 'tudo' || !SO_CARNE.includes(g.id)).map((g) => (
            <Chip tamanho="g" key={g.id} contorno ativo={Boolean(p.gostos?.includes(g.id))} onClick={() => mudar({gostos: alterna(p.gostos || [], g.id)})}>{g.rotulo}</Chip>
          ))}
        </Chips>
      )}
    </TelaDePassos>
  );
}
