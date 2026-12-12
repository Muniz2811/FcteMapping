/* Ajustes do mapa (o botão de engrenagem no mapa, ou o aviso "mapa-ajustes"): tudo que dá para ligar,
   desligar e testar num lugar só. Era o painel montado por texto em campus/config.ts.
   - Aparência: tema, animação de abertura e modo leve.
   - Tempo e hora: o mapa reage ao tempo? efeitos, postes piscando e o teste de outra hora e tempo.
   - Elementos da tela: guia, botão do tempo, nomes dos prédios e interior dos prédios ao aproximar.
   Cada escolha fica no aparelho e vale na hora. */
import {useEffect, useReducer, useState} from 'react';
import {ouvir} from '../../shared/eventos.ts';
import {gravarLigado, lerTexto, ligado} from '../../shared/armazem.ts';
import {definirTema, ouvirTema, preferenciaDeTema} from '../../shared/tema.ts';
import {climaDoMapa} from '../../shared/clima-controle.ts';
import {controleDoMapa} from '../../shared/controle-mapa.ts';
import {MODO_LEVE, definirModoLeve} from '../../shared/modo.ts';
import {ELEMENTOS_DO_MAPA, mostrarElemento} from '../../shared/elementos-do-mapa.ts';
import {Esqueleto, Folha, Interruptor, Linha, Lista, Secao, Segmentado} from '../../ui/index.ts';
import {SimularTempo} from './SimularTempo.tsx';

type Tema = 'auto' | 'claro' | 'escuro';
const TEMAS: {id: Tema; rotulo: string}[] = [{id: 'auto', rotulo: 'Automático'}, {id: 'claro', rotulo: 'Claro'}, {id: 'escuro', rotulo: 'Escuro'}];

function Chave({titulo, texto, ligado: sim, aoMudar}: {titulo: string; texto?: string; ligado: boolean; aoMudar: (v: boolean) => void}) {
  return <Linha rotulo titulo={titulo} texto={texto} direita={<Interruptor ligado={sim} aoMudar={aoMudar} />} />;
}

export function AjustesDoMapa() {
  const [aberta, setAberta] = useState(false);
  const [, redesenhar] = useReducer((n: number) => n + 1, 0);
  const [tema, setTema] = useState(preferenciaDeTema);
  useEffect(() => {
    const parar = [ouvir('mapa-ajustes', () => setAberta(true)), ouvir('clima-pronto', redesenhar), ouvirTema(setTema)];
    return () => parar.forEach((p) => p());
  }, []);
  const clima = climaDoMapa();
  const feito = (f: () => void) => { f(); redesenhar(); };

  return (
    <Folha aberta={aberta} aoFechar={() => setAberta(false)} rotulo="Configurações" titulo="Configurações">
      <Secao rotulo="Aparência">
        <Segmentado rotulo="Tema" variante="pilula" opcoes={TEMAS} valor={tema as Tema} aoMudar={(t) => { definirTema(t); setTema(t); }} />
        <Lista variante="agrupada">
          <Chave titulo="Animação de abertura" texto="A câmera desce até o campus ao abrir"
            ligado={(lerTexto('sem-intro') ?? (MODO_LEVE ? 'sim' : 'nao')) !== 'sim'} aoMudar={(v) => feito(() => gravarLigado('sem-intro', !v))} />
          <Chave titulo="Modo leve" texto="Para celular mais fraco: menos detalhe e resolução menor (recarrega o mapa)" ligado={MODO_LEVE}
            aoMudar={(v) => { definirModoLeve(v); location.reload(); }} />
        </Lista>
      </Secao>

      <Secao rotulo="Tempo e hora">
        {clima ? <>
          <Lista variante="agrupada">
            <Chave titulo="O mapa reage ao tempo e à hora" texto="Sol, noite com postes acesos, chuva, neblina e estação reais"
              ligado={clima.reativo} aoMudar={(v) => feito(() => clima.definirReativo(v))} />
            <Chave titulo="Chuva e neblina na tela" texto="Gotas, névoa e relâmpagos por cima do mapa" ligado={clima.efeitos} aoMudar={(v) => feito(() => clima.definirEfeitos(v))} />
            <Chave titulo="Postes piscando à noite" texto="Alguns postes com lâmpada falhando, como no campus" ligado={clima.pisca} aoMudar={(v) => feito(() => clima.definirPisca(v))} />
          </Lista>
          <SimularTempo clima={clima} aoMudar={redesenhar} />
        </> : <Esqueleto forma="lista" quantos={3} rotulo="Carregando o tempo" />}
      </Secao>

      <Secao rotulo="Elementos da tela">
        <Lista variante="agrupada">
          {ELEMENTOS_DO_MAPA.map((e) => <Chave key={e.chave} titulo={e.rotulo} texto={e.dica} ligado={ligado(e.chave)} aoMudar={(v) => feito(() => mostrarElemento(e, v))} />)}
          <Chave titulo="Interior dos prédios ao aproximar" texto="Desligado, aproximar mostra só o prédio por fora (mais leve)"
            ligado={controleDoMapa()?.interior() ?? true} aoMudar={(v) => feito(() => controleDoMapa()?.definirInterior(v))} />
        </Lista>
      </Secao>
    </Folha>
  );
}
