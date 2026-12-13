/* Câmera da busca do mapa: a foto pode ser um cartaz de evento, a placa de uma sala, uma sala ou o prato do RU.
   O guia dá um palpite pela hora e pelo que está aberto, sem IA; a pessoa confirma e a foto segue para a tela
   certa. A placa é lida aqui mesmo (IA, /api/onde-estou) e vira o ponto no mapa. */
import {ComOrigem, LinhaDeOndeVeio} from '../../deOndeVeio/DeOndeVeio.tsx';
import {explicacaoDaFoto} from '../../deOndeVeio/explicacao.ts';
import {useEffect, useRef, useState} from 'react';
import {fotoLocal, lerPlaca, textoDoErro} from '../../../shared/api.ts';
import {emitir} from '../../../shared/eventos.ts';
import {idDaSala, lembrarSala, salaDoDetalhe} from '../../../shared/sala-aberta.ts';
import {minutoDoDia} from '../../../shared/tempo.ts';
import {Aviso, Botao, BotaoDeFoto, Folha, Imagem, Linha, Lista, Texto} from '../../../ui/index.ts';
import {useConta} from '../../conta.ts';
import {MODO_DEMO} from '../../demo.ts';
import {abrirNoMapa, irPara} from '../../navegacao.ts';

type Tipo = 'cartaz' | 'placa' | 'sala' | 'prato';
interface Candidato {predio_id: string; predio: string; id: string; nome: string; andar: string; mapa: string}

const OPCOES: {id: Tipo; titulo: string; texto: string; icone: string}[] = [
  {id: 'cartaz', titulo: 'Cartaz de evento', texto: 'Leio título, data e local e você publica', icone: 'badges/evento'},
  {id: 'placa', titulo: 'Placa de sala', texto: 'Digo onde você está no mapa, com o andar', icone: 'acoes/minha-localizacao'},
  {id: 'sala', titulo: 'Foto de sala', texto: 'Você conta como ela está agora', icone: 'badges/aula'},
  {id: 'prato', titulo: 'Prato do RU', texto: 'Confiro com o cardápio de hoje e você avalia', icone: 'badges/ru'},
];

function palpite(): Tipo {
  const m = minutoDoDia();
  if ((m >= 660 && m <= 870) || (m >= 1050 && m <= 1170)) return 'prato';
  return salaDoDetalhe() ? 'sala' : 'cartaz';
}
/** A refeição do RU que a foto do prato mostra, pela hora. */
const refeicaoDeAgora = () => { const m = minutoDoDia(); return m < 600 ? 'cafe' : m < 960 ? 'almoco' : 'jantar'; };

const PLACA = explicacaoDaFoto('Salas que batem com a placa', 'procurou no mapa as salas com esse código');

export function FotoDaBusca() {
  const entrada = useRef<HTMLDivElement>(null);   // quem abre a câmera é o botão da busca (index.html)
  const [foto, setFoto] = useState('');
  const [tipo, setTipo] = useState<Tipo>('cartaz');
  const {usuario} = useConta();
  const [lendo, setLendo] = useState(false);
  const [candidatos, setCandidatos] = useState<Candidato[]>([]);
  const [aviso, setAviso] = useState('');
  useEffect(() => {
    const botao = document.getElementById('camera-busca');
    const abrir = () => entrada.current?.querySelector('button')?.click();
    botao?.addEventListener('click', abrir);
    return () => botao?.removeEventListener('click', abrir);
  }, []);
  const fechar = () => { URL.revokeObjectURL(foto); setFoto(''); setCandidatos([]); setAviso(''); };
  const mostrar = (c: Candidato) => { fechar(); abrirNoMapa(c.mapa); };

  const placa = async () => {
    if (!usuario && !MODO_DEMO) { setAviso('Entre com Google no Perfil para eu ler a placa: a leitura usa a sua conta.'); return; }
    setLendo(true); setAviso('');
    try {
      const d = await lerPlaca<Candidato>(await fotoLocal(foto));
      emitir('fcte-acao', 'placa');
      if (d.confianca === 'alta') { mostrar(d.candidatos[0]); return; }
      setCandidatos(d.candidatos);
      setAviso(d.candidatos.length ? `Li ${d.lido.join(', ') || 'a placa'}. Qual destes?` : 'Não achei placa de sala nessa foto. Tenta de mais perto, de frente para a placa.');
    } catch (e) { setAviso(textoDoErro(e, 'Não consegui ler agora. Escolha o lugar no mapa.')); }
    finally { setLendo(false); }
  };
  const seguir = async () => {
    if (tipo === 'placa') { await placa(); return; }
    const url = foto;
    setFoto('');   // a foto segue para a outra tela: não é liberada aqui
    if (tipo === 'cartaz') { (await import('../eventos/cartaz.ts')).definirFotoDoCartaz(url); irPara('eventos/confere'); return; }
    if (tipo === 'prato') { (await import('../avaliacoes/bandeja.ts')).definirFotoDaBandeja(url); irPara(`avaliar/${refeicaoDeAgora()}`); return; }
    URL.revokeObjectURL(url);
    emitir('fcte-acao', 'foto');
    const sala = salaDoDetalhe();
    if (sala) { lembrarSala(sala); irPara(`avaliar/lugar/${idDaSala(sala)}`); } else irPara('avaliar');
  };
  return (
    <>
      <div ref={entrada} hidden><BotaoDeFoto aoEscolher={(f) => { setTipo(palpite()); setFoto(URL.createObjectURL(f)); }}>Tirar foto</BotaoDeFoto></div>
      <Folha aberta={Boolean(foto)} aoFechar={fechar} rotulo="O que é essa foto?" titulo="O que é essa foto?" texto={`Acho que é ${OPCOES.find((o) => o.id === tipo)!.titulo.toLowerCase()}. Confere?`}>
        {foto && <Imagem src={foto} alt="Foto tirada agora" proporcao="16/9" />}
        <Lista escolha rotulo="Tipo da foto">{OPCOES.map((o) => <Linha key={o.id} icone={o.icone} titulo={o.titulo} texto={o.texto} marcado={tipo === o.id} onClick={() => setTipo(o.id)} />)}</Lista>
        {tipo === 'placa' && <Texto tipo="legenda">A foto vai ao Gemini só para ler a placa, com rostos borrados antes, e não fica guardada. Sua localização não sai do celular.</Texto>}
        {aviso && <Aviso compacto anunciar>{aviso}</Aviso>}
        {candidatos.length > 0 && (
          <ComOrigem explicacao={PLACA}>
            <Lista variante="agrupada">{candidatos.map((c) => <Linha key={`${c.predio_id}/${c.id}`} titulo={c.nome} texto={`${c.predio}, ${c.andar}`} seta onClick={() => mostrar(c)} />)}</Lista>
            <LinhaDeOndeVeio explicacao={PLACA} />
          </ComOrigem>
        )}
        <Botao bloco carregando={lendo} onClick={() => void seguir()}>{lendo ? 'Lendo a placa…' : 'Continuar'}</Botao>
      </Folha>
    </>
  );
}
