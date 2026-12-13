/* Começo do app, antes do mapa (rota boas-vindas/campus; o mapa 3D não carrega aqui, campus/main.ts): abertura
   (logo animada e "Começar"), baixar o app, do seu jeito, entrar com o Google, onde você está, universidade e
   campus. Escolhido o campus, segue sem recarregar pro pacotinho; depois o mapa carrega e vêm as boas-vindas
   (BoasVindas.tsx). O passo fica na sessão para a volta do Google cair no mesmo lugar. */
import {useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {CHAVES, gravar, sessao} from '../../../shared/armazem.ts';
import {Botao, TelaDePassos} from '../../../ui/index.ts';
import {contaDisponivel} from '../../conta.ts';
import {MODO_DEMO, prepararDemo} from '../../demo.ts';
import {instalado} from '../../instalar.ts';
import {irPara} from '../../navegacao.ts';
import {Pacotinho} from '../preguica.ts';
import {UNIVERSIDADES} from './lugares.ts';
import type {MoldeProps} from './Molde.ts';
import {PassoApp, preCarregarFiguras} from './PassoApp.tsx';
import {PassoConta} from './PassoConta.tsx';
import {PassoJeito} from './PassoJeito.tsx';
import {PassoCampus, PassoLocal, PassoUniversidade, type Escolha} from './PassosDoLugar.tsx';
import {useAberturaDoApp} from './useAberturaDoApp.ts';

const PASSOS = ['inicio', 'app', 'jeito', 'conta', 'local', 'uni', 'campus'] as const;
type Passo = typeof PASSOS[number];
const pulado = (p: Passo) => (p === 'app' && instalado()) || (p === 'conta' && !contaDisponivel);

export function Comeco() {
  const [passo, setPasso] = useState<Passo>(() => {
    const p = sessao.ler<Passo>(CHAVES.passoDoComeco, 'inicio');
    return PASSOS.includes(p) ? p : 'inicio';
  });
  const [escolha, setEscolha] = useState<Escolha>({universidade: UNIVERSIDADES[0].id, campus: 'gama', onde: null});
  const andar = (dir: 1 | -1) => {
    let i = PASSOS.indexOf(passo) + dir;
    while (i > 0 && i < PASSOS.length - 1 && pulado(PASSOS[i])) i += dir;
    const p = PASSOS[Math.max(0, Math.min(PASSOS.length - 1, i))];
    sessao.gravar(CHAVES.passoDoComeco, p);
    setPasso(p);
  };
  const seguir = () => andar(1);
  const atraso = useAberturaDoApp(passo !== 'inicio');
  useEffect(() => { if (passo === 'inicio') preCarregarFiguras(); }, [passo]);
  // o pacotinho (próxima tela) já vai baixando enquanto a pessoa escolhe universidade e campus
  useEffect(() => { if (passo === 'uni' || passo === 'campus') Pacotinho.preCarregar(); }, [passo]);

  const terminar = () => {
    gravar(CHAVES.campus, `${escolha.universidade}/${escolha.campus}`);
    sessao.apagar(CHAVES.passoDoComeco);
    // demonstração ligada (o padrão): o estudante de exemplo entra aqui e o pacotinho leva direto pro mapa
    if (MODO_DEMO) prepararDemo({comPet: false});
    // a logo volta ao estado de carregando para cobrir o mapa carregando nas boas-vindas
    document.getElementById('abertura')?.classList.remove('ab--pronta', 'saindo');
    irPara('pacotinho', {substituir: true});
  };

  // o molde é um componente só por passo (criado a cada desenho, remontaria o passo a cada tecla)
  const voltar = useRef(() => andar(-1));
  useEffect(() => { voltar.current = () => andar(-1); });
  const Molde = useMemo(() => {
    const visiveis = PASSOS.slice(1).filter((p) => !pulado(p));
    return ({children, ...p}: MoldeProps) => (
      <div className="comeco"><TelaDePassos passo={visiveis.indexOf(passo)} total={visiveis.length} aoVoltar={() => voltar.current()} {...p}>{children}</TelaDePassos></div>
    );
  }, [passo]);

  const lugar = {Molde, seguir, escolha, mudar: (parte: Partial<Escolha>) => setEscolha((e) => ({...e, ...parte}))};
  switch (passo) {
    // portal no body: dentro da .app-tela o botão ficaria por baixo da abertura
    case 'inicio': return createPortal(<div className="comecar" style={{animationDelay: `${atraso + 900}ms`}}><Botao bloco onClick={seguir}>Começar</Botao></div>, document.body);
    case 'app': return <PassoApp Molde={Molde} seguir={seguir} />;
    case 'jeito': return <PassoJeito Molde={Molde} seguir={seguir} />;
    case 'conta': return <PassoConta Molde={Molde} seguir={seguir} />;
    case 'local': return <PassoLocal {...lugar} />;
    case 'uni': return <PassoUniversidade {...lugar} />;
    case 'campus': return <PassoCampus {...lugar} seguir={terminar} />;
  }
}
