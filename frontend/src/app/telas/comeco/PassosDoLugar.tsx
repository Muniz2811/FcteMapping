/* Onde você está, sua universidade e seu campus. Com a localização, o mais perto já vem marcado. */
import {useState} from 'react';
import {CHAVES, gravar} from '../../../shared/armazem.ts';
import {semAcento} from '../../../shared/texto.ts';
import {Botao, Campo, Linha, Lista, Opcao, Texto} from '../../../ui/index.ts';
import {MapaDesenhado} from './MapaDesenhado.tsx';
import type {PassoProps} from './Molde.ts';
import {UNIVERSIDADES, distanciaAte, km, textoKm, type Ponto} from './lugares.ts';

export interface Escolha {universidade: string; campus: string; onde: Ponto | null}
type Props = PassoProps & {escolha: Escolha; mudar: (parte: Partial<Escolha>) => void};

export function PassoLocal({Molde, seguir, mudar}: Props) {
  const [pedindo, setPedindo] = useState(false);
  const usar = () => {
    if (!('geolocation' in navigator)) { seguir(); return; }
    setPedindo(true);
    navigator.geolocation.getCurrentPosition((pos) => {
      const onde = {lat: pos.coords.latitude, lon: pos.coords.longitude};
      gravar(CHAVES.localizacao, true);
      const u = [...UNIVERSIDADES].sort((a, b) => distanciaAte(a, onde) - distanciaAte(b, onde))[0];
      const c = u.campi.filter((x) => x.pronto).sort((a, b) => km(onde, a) - km(onde, b))[0];
      mudar({onde, universidade: u.id, ...(c ? {campus: c.id} : {})});
      seguir();
    }, () => { gravar(CHAVES.localizacao, false); seguir(); }, {enableHighAccuracy: false, timeout: 15000, maximumAge: 300000});
  };
  return (
    <Molde titulo="Onde você está?" subtitulo="Pra achar a universidade e o campus mais perto de você."
      acoes={<>
        <Botao bloco onClick={usar} disabled={pedindo}>{pedindo ? 'Esperando o celular…' : 'Usar minha localização'}</Botao>
        <Botao tipo="discreto" bloco onClick={seguir}>Escolher na mão</Botao>
      </>}>
      <MapaDesenhado />
    </Molde>
  );
}

export function PassoUniversidade({Molde, seguir, escolha, mudar}: Props) {
  const [busca, setBusca] = useState('');
  const {onde} = escolha;
  const achadas = UNIVERSIDADES.filter((u) => semAcento(`${u.nome} ${u.completo}`).includes(semAcento(busca))).sort((a, b) => distanciaAte(a, onde) - distanciaAte(b, onde));
  return (
    <Molde titulo="Sua universidade" subtitulo={onde ? 'A mais perto de você já está marcada.' : 'Escolha onde você estuda para ver o mapa do seu campus.'}
      acoes={<Botao bloco disabled={!achadas.some((u) => u.id === escolha.universidade)} onClick={seguir}>Avançar</Botao>}>
      <Campo tipo="busca" limpar valor={busca} aoMudar={setBusca} placeholder="Buscar universidade" aria-label="Buscar universidade" />
      {achadas.length > 0 && (
        <Lista escolha rotulo="Universidade">
          {achadas.map((u) => <Linha key={u.id} inicio={<img className="comeco-simbolo" src={`/assets/marca/${u.id}-simbolo.svg`} alt="" />} titulo={u.completo}
            texto={onde ? textoKm(distanciaAte(u, onde)) : undefined} marcado={escolha.universidade === u.id} onClick={() => mudar({universidade: u.id})} />)}
        </Lista>
      )}
      <Texto tipo="apoio">{achadas.length ? 'Outras universidades em breve.' : 'Ainda não chegamos nessa. Por enquanto, só a UnB.'}</Texto>
    </Molde>
  );
}

export function PassoCampus({Molde, seguir, escolha, mudar}: Props) {
  const universidade = UNIVERSIDADES.find((u) => u.id === escolha.universidade)!;
  return (
    <Molde titulo="Seu campus" subtitulo="Onde você passa a maior parte do tempo." acoes={<Botao bloco disabled={!escolha.campus} onClick={seguir}>Avançar</Botao>}>
      <Lista escolha colunas={2} rotulo={`Campi da ${universidade.nome}`}>
        {universidade.campi.map((c) => <Opcao key={c.id} radio vertical tinta={c.pronto} figura={c.pronto ? 'predios/predio-azul' : 'predios/predio'} titulo={c.nome} ativo={escolha.campus === c.id} desligado={!c.pronto}
          texto={[c.extenso, !c.pronto && 'em breve', escolha.onde && textoKm(km(escolha.onde, c))].filter(Boolean).join(', ')} onClick={() => mudar({campus: c.id})} />)}
      </Lista>
    </Molde>
  );
}
