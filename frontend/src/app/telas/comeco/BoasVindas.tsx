/* Boas-vindas com o mapa 3D de verdade em cima (a tela é transparente ali e a câmera passeia, cena.ts):
   o guia se apresenta e mostra os prédios; depois, quem é você. Visitante vai direto pro mapa; aluno e
   professor contam a grade. */
import {useEffect, useState, type ReactNode} from 'react';
import {useGuia} from '../../../pets/usarGuia.ts';
import {CHAVES, gravar} from '../../../shared/armazem.ts';
import {emitir} from '../../../shared/eventos.ts';
import {Acoes, Botao, Chip, Chips, Linha, Lista, Milton, Passos, Texto, Titulo} from '../../../ui/index.ts';
import {estourarConfete} from '../../confete.ts';
import {ligarDemo} from '../../demo.ts';
import {lerGrade} from '../../grade.ts';
import {irDepoisDaIntro, irPara} from '../../navegacao.ts';
import {useGuardado} from '../../useGuardado.ts';

function SobreOMapa({passo, acoes, children}: {passo: number; acoes: ReactNode; children: ReactNode}) {
  useEffect(() => { emitir('mapa-passeio', true); return () => { emitir('mapa-passeio', false); }; }, []);
  return (
    <div className="entrada">
      <div className="entrada-mapa" aria-hidden="true" />
      <div className="entrada-folha">
        <Passos atual={passo} total={2} texto={false} />
        {children}
        <div className="entrada-pe">{acoes}</div>
      </div>
    </div>
  );
}

const LUGARES = [
  {icone: 'badges/aula', nome: 'Salas', humor: 'apontando', predio: 'uac'},
  {icone: 'badges/ru', nome: 'RU', humor: 'feliz', predio: 'ru'},
  {icone: 'badges/evento', nome: 'Eventos', humor: 'comemorando', predio: 'ldtea'},
];

export function BoasVindas() {
  const g = useGuia();
  const [mostrado, setMostrado] = useState('');
  const mostrar = (predio: string) => {
    setMostrado(predio);
    try { navigator.vibrate?.(12); } catch { /* sem vibração */ }
    emitir('mapa-mostrar', predio);   // o mapa voa até o prédio
  };
  return (
    <SobreOMapa passo={0} acoes={<>
      <Botao bloco onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        estourarConfete(r.left + r.width / 2, r.top + r.height / 2);
        irPara('boas-vindas/quem', {substituir: true});
      }}>Começar</Botao>
      <Acoes alinhar="centro">
        <Botao tipo="discreto" onClick={() => { gravar(CHAVES.boasVindas, true); irDepoisDaIntro(); }}>Já conheço</Botao>
        <Botao tipo="discreto" onClick={() => ligarDemo('/')}>Ver demonstração</Botao>
      </Acoes>
    </>}>
      <Milton tamanho={76} humor={LUGARES.find((l) => l.predio === mostrado)?.humor || 'feliz'} petAntes="bia" />
      <Titulo alinhar="centro">{`Oi, eu sou ${g.o}`}</Titulo>
      <Texto alinhar="centro" tom="secundario">Seu guia no campus da FCTE: salas, RU e eventos num mapa 3D.</Texto>
      <Chips rotulo="Ver no mapa">{LUGARES.map((l) => <Chip key={l.predio} contorno icone={l.icone} ativo={mostrado === l.predio} onClick={() => mostrar(l.predio)}>{l.nome}</Chip>)}</Chips>
    </SobreOMapa>
  );
}

const PUBLICOS = [
  {id: 'aluno', titulo: 'Sou aluno(a)', texto: 'Grade, salas, RU e eventos', icone: 'badges/aula'},
  {id: 'professor', titulo: 'Sou professor(a)', texto: 'Suas turmas, salas e avisos', icone: 'badges/evento'},
  {id: 'externo', titulo: 'Estou visitando', texto: 'Só o mapa, o RU e os eventos', icone: 'badges/ru'},
];

export function QuemEVoce() {
  const [publico, setPublico] = useGuardado<string>(CHAVES.publico, '');
  const seguir = () => {
    gravar(CHAVES.boasVindas, true);
    // quem entrou com o Google e já tinha a grade na conta não precisa contar de novo
    if (publico === 'externo' || lerGrade()?.length) irDepoisDaIntro(); else irPara('grade', {substituir: true});
  };
  return (
    <SobreOMapa passo={1} acoes={<Botao bloco disabled={!publico} onClick={seguir}>Continuar</Botao>}>
      <Milton tamanho={64} humor="feliz" petAntes="guara" />
      <Titulo alinhar="centro">Quem é você no campus?</Titulo>
      <Lista escolha rotulo="Quem é você">
        {PUBLICOS.map((p) => <Linha key={p.id} icone={p.icone} titulo={p.titulo} texto={p.texto} marcado={publico === p.id} onClick={() => setPublico(p.id)} />)}
      </Lista>
    </SobreOMapa>
  );
}
