/* Configurações e Acessibilidade do Perfil: conta, termos, avisos, tema, voz, modo leve, modo avançado,
   alto contraste e texto maior. Cada ajuste é uma Linha com Interruptor ou com o valor atual. */
import {useEffect, useState, type ReactNode} from 'react';
import {flushSync} from 'react-dom';
import {trocarTemaDe} from '../../tema-transicao.ts';
import {fonte} from '../../FonteDeDados.ts';
import {CHAVES} from '../../../shared/armazem.ts';
import {useGuardado} from '../../useGuardado.ts';
import {MODO_LEVE, altoContraste, definirAltoContraste, definirModoAvancado, definirModoLeve, definirTextoMaior, modoAvancado, textoMaior} from '../../../shared/modo.ts';
import {definirTema, ouvirTema, preferenciaDeTema} from '../../../shared/tema.ts';
import {Folha, Interruptor, Linha, Lista, Secao, Titulo} from '../../../ui/index.ts';

const TEMAS = [
  {id: 'auto', nome: 'Automático', texto: 'Igual ao celular'},
  {id: 'claro', nome: 'Claro', texto: 'Papel creme'},
  {id: 'escuro', nome: 'Escuro', texto: 'Azul profundo'},
] as const;

function useTema(): [string, (p: string, el: Element | null, depois: () => void) => void] {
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

export function Configuracoes({conta}: {conta: ReactNode}) {
  const [tema, mudarTema] = useTema();
  const [escolher, setEscolher] = useState(false);
  const [avisos, setAvisos] = useGuardado(CHAVES.avisos, true);
  const [voz, setVoz] = useGuardado(CHAVES.voz, true);
  const [leve, setLeve] = useState(MODO_LEVE);
  const [avancado, setAvancado] = useState(modoAvancado);
  return (
    <Secao rotulo="Configurações">
      <Lista variante="agrupada">
        {conta}
        <Linha icone="sistema/privacidade" titulo="Termos e privacidade" texto="O que o app guarda, onde e como apagar" seta href="/assets/termos.html" novaAba />
        {fonte.perfil.ajustesSemServico && <Chave icone="sistema/avisos" titulo="Avisos" texto="Aula 15 min antes, fila do RU" ligado={avisos} aoMudar={setAvisos} />}
        <Linha icone="sistema/tema" titulo="Tema" valor={TEMAS.find((t) => t.id === tema)?.nome ?? 'Automático'} seta onClick={() => setEscolher(true)} />
        <Chave icone="sistema/voz" titulo="Respostas por voz" ligado={voz} aoMudar={setVoz} />
        <Chave icone="sistema/leve" titulo="Modo leve" texto="Menos detalhe no mapa, para celular mais fraco" ligado={leve}
          aoMudar={(v) => { definirModoLeve(v); setLeve(v); setTimeout(() => location.reload(), 250); }} />
        <Chave icone="sistema/avancado" titulo="Modo avançado" texto="Mostra fontes e detalhes técnicos das respostas" ligado={avancado}
          aoMudar={(v) => { definirModoAvancado(v); setAvancado(modoAvancado()); }} />
      </Lista>

      <Folha aberta={escolher} aoFechar={() => setEscolher(false)} rotulo="Tema">
        <Titulo nivel={2}>Tema</Titulo>
        <Lista escolha rotulo="Tema">
          {TEMAS.map((t) => (
            <Linha key={t.id} titulo={t.nome} texto={t.texto} marcado={tema === t.id}
              onClick={(e) => { if (t.id === tema) setEscolher(false); else mudarTema(t.id, e.currentTarget, () => setEscolher(false)); }} />
          ))}
        </Lista>
      </Folha>
    </Secao>
  );
}

/** (08/12) Alto contraste e texto maior: mudam na hora (shared/modo.ts). */
export function Acessibilidade() {
  const [contraste, setContraste] = useState(altoContraste);
  const [maior, setMaior] = useState(textoMaior);
  return (
    <Secao rotulo="Acessibilidade">
      <Lista variante="agrupada">
        <Chave icone="sistema/contraste" titulo="Alto contraste" texto="Texto mais escuro, bordas fortes e foco bem visível" ligado={contraste}
          aoMudar={(v) => { definirAltoContraste(v); setContraste(v); }} />
        <Chave icone="sistema/acessibilidade" titulo="Texto maior" texto="Aumenta letras e botões das telas" ligado={maior}
          aoMudar={(v) => { definirTextoMaior(v); setMaior(v); }} />
      </Lista>
    </Secao>
  );
}
