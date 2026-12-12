/* Perfil > Configurações (avisos, tema, voz, modo leve, modo avançado e, nele, a demonstração) e
   Perfil > Acessibilidade (alto contraste e texto maior). Cada ajuste é uma Linha com Interruptor ou com o
   valor atual; o tema abre uma Folha de escolha. */
import {useEffect, useState} from 'react';
import {flushSync} from 'react-dom';
import {irPara, voltar} from '../../navegacao.ts';
import {emitir} from '../../../shared/eventos.ts';
import {trocarTemaDe} from '../../tema-transicao.ts';
import {fonte} from '../../FonteDeDados.ts';
import {CHAVES} from '../../../shared/armazem.ts';
import {useGuardado} from '../../useGuardado.ts';
import {MODO_DEV, MODO_LEVE, altoContraste, definirAltoContraste, definirModoAvancado, definirModoLeve, definirTextoMaior, modoAvancado, textoMaior} from '../../../shared/modo.ts';
import {definirTema, ouvirTema, preferenciaDeTema} from '../../../shared/tema.ts';
import {Folha, Interruptor, Linha, Lista, Tela, Titulo, Topo} from '../../../ui/index.ts';
import {Demonstracao} from './Demonstracao.tsx';

const TEMAS = [
  {id: 'auto', nome: 'Automático', texto: 'Igual ao celular'},
  {id: 'claro', nome: 'Claro', texto: 'Papel creme'},
  {id: 'escuro', nome: 'Escuro', texto: 'Azul profundo'},
] as const;

export const nomeDoTema = (id: string): string => TEMAS.find((t) => t.id === id)?.nome ?? 'Automático';

export function useTema(): [string, (p: string, el: Element | null, depois: () => void) => void] {
  const [pref, setPref] = useState(preferenciaDeTema);
  useEffect(() => ouvirTema(setPref), []);
  const mudar = (p: string, el: Element | null, depois: () => void) => {
    trocarTemaDe(el, () => { definirTema(p); flushSync(() => { setPref(p); depois(); }); });
  };
  return [pref, mudar];
}

/** Ajuste liga/desliga: a linha inteira é o rótulo da chave. */
function Chave({icone, titulo, texto, ligado, aoMudar}: {icone: string; titulo: string; texto?: string; ligado: boolean; aoMudar: (v: boolean) => void}) {
  return <Linha rotulo icone={icone} titulo={titulo} texto={texto} direita={<Interruptor ligado={ligado} aoMudar={aoMudar} />} />;
}

export function TelaDeAjustes() {
  const [tema, mudarTema] = useTema();
  const [escolher, setEscolher] = useState(false);
  const [avisos, setAvisos] = useGuardado(CHAVES.avisos, true);
  const [voz, setVoz] = useGuardado(CHAVES.voz, true);
  const [leve, setLeve] = useState(MODO_LEVE);
  const [avancado, setAvancado] = useState(modoAvancado);
  return (
    <Tela topo={<Topo titulo="Configurações" subtitulo="Tema, voz e como o app funciona" aoVoltar={() => voltar('perfil')} />}>
      <Lista variante="agrupada">
        <Linha icone="sistema/tema" titulo="Tema" valor={nomeDoTema(tema)} seta onClick={() => setEscolher(true)} />
        <Chave icone="sistema/voz" titulo="Respostas por voz" ligado={voz} aoMudar={setVoz} />
        {fonte.perfil.ajustesSemServico && <Chave icone="sistema/avisos" titulo="Avisos" texto="Aula 15 min antes, fila do RU" ligado={avisos} aoMudar={setAvisos} />}
      </Lista>
      <Lista variante="agrupada">
        <Chave icone="sistema/leve" titulo="Modo leve" texto="Menos detalhe no mapa, para celular mais fraco" ligado={leve}
          aoMudar={(v) => { definirModoLeve(v); setLeve(v); setTimeout(() => location.reload(), 250); }} />
        <Chave icone="sistema/avancado" titulo="Modo avançado" texto="Mostra fontes e detalhes técnicos das respostas" ligado={avancado}
          aoMudar={(v) => { definirModoAvancado(v); setAvancado(modoAvancado()); }} />
      </Lista>
      {avancado && <Demonstracao />}
      {MODO_DEV && (
        <Lista variante="agrupada">
          <Linha icone="sistema/configuracoes" titulo="Ajustes do mapa" texto="Desenvolvimento: motor, hora, tempo e botões" seta
            onClick={() => { irPara(''); emitir('mapa-ajustes'); }} />
        </Lista>
      )}

      <Folha aberta={escolher} aoFechar={() => setEscolher(false)} rotulo="Tema">
        <Titulo nivel={2}>Tema</Titulo>
        <Lista escolha rotulo="Tema">
          {TEMAS.map((t) => (
            <Linha key={t.id} titulo={t.nome} texto={t.texto} marcado={tema === t.id}
              onClick={(e) => { if (t.id === tema) setEscolher(false); else mudarTema(t.id, e.currentTarget, () => setEscolher(false)); }} />
          ))}
        </Lista>
      </Folha>
    </Tela>
  );
}

/** Resumo da acessibilidade para a linha do Perfil ("Alto contraste ligado"). */
export function resumoDeAcessibilidade(): string {
  const ligados = [altoContraste() && 'alto contraste', textoMaior() && 'texto maior'].filter(Boolean) as string[];
  return ligados.length ? `${ligados.join(' e ').replace(/^./, (c) => c.toUpperCase())} ${ligados.length > 1 ? 'ligados' : 'ligado'}` : 'Contraste e tamanho do texto';
}

/** (08/12) Alto contraste e texto maior: mudam na hora (shared/modo.ts). */
export function TelaDeAcessibilidade() {
  const [contraste, setContraste] = useState(altoContraste);
  const [maior, setMaior] = useState(textoMaior);
  return (
    <Tela topo={<Topo titulo="Acessibilidade" subtitulo="Muda na hora, em todas as telas" aoVoltar={() => voltar('perfil')} />}>
      <Lista variante="agrupada">
        <Chave icone="sistema/contraste" titulo="Alto contraste" texto="Texto mais escuro, bordas fortes e foco bem visível" ligado={contraste}
          aoMudar={(v) => { definirAltoContraste(v); setContraste(v); }} />
        <Chave icone="sistema/acessibilidade" titulo="Texto maior" texto="Aumenta letras e botões das telas" ligado={maior}
          aoMudar={(v) => { definirTextoMaior(v); setMaior(v); }} />
      </Lista>
    </Tela>
  );
}
