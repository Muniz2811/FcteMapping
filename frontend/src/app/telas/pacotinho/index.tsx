/* Pacotinho do Cerrado: na primeira abertura a pessoa rasga o pacotinho, os adesivos da marca saem voando, depois
   as cinco cartas, e ela escolhe o pet que a acompanha no app. A escolha é para sempre (CHAVES.pet; com conta,
   sobe para `preferencias`). Com movimento reduzido tudo acontece sem animação. */
import {useEffect, useState} from 'react';
import {PETS, carregarPet, carregarPlayer, petPorId, type PetId} from '../../../pets/index.ts';
import {PetVivo} from '../../../pets/PetVivo.tsx';
import {CHAVES, gravar, ler} from '../../../shared/armazem.ts';
import {Acoes, Botao, Texto, Titulo} from '../../../ui/index.ts';
import {irPara} from '../../navegacao.ts';
import {useGuardado} from '../../useGuardado.ts';
import {Adesivos, Motivo} from './Adesivos.tsx';
import {corDaCarta} from './Carta.tsx';
import {Fileira} from './Fileira.tsx';
import {Pacote} from './Pacote.tsx';
import {petNaAbertura} from './petNaAbertura.ts';
import './pacotinho.css';

type Fase = 'fechado' | 'abrindo' | 'cartas' | 'escolhido';
const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const destino = (tela: string) => (tela === 'pacotinho/perfil' ? 'perfil' : ler(CHAVES.boasVindas, false) ? '' : 'boas-vindas/quem');

export function Pacotinho({tela}: {tela: string}) {
  const [pet] = useGuardado<PetId | null>(CHAVES.pet, null);
  const [fase, setFase] = useState<Fase>('fechado');
  const [escolha, setEscolha] = useState<PetId | null>(null);
  const [boca, setBoca] = useState<{x: number; y: number} | null>(null);     // de onde saem os adesivos
  const [meio, setMeio] = useState({x: 0, y: 0});                            // de onde saem as cartas
  // Do Perfil só chega quem ainda não escolheu ("Agora não"): volta pra lá no fim.
  const doPerfil = tela === 'pacotinho/perfil';
  const sair = () => {
    if (escolha && fase === 'escolhido' && !doPerfil) petNaAbertura(escolha);   // o mapa carrega atrás do pet, não da logo
    irPara(destino(tela), {substituir: true});
  };

  // Baixa os bichos enquanto a pessoa olha o pacote fechado.
  useEffect(() => { void carregarPlayer(); for (const p of PETS) void carregarPet(p.id); }, []);
  // Já tem pet (escolheu antes, ou a conta trouxe de outro aparelho): não tem pacotinho de novo.
  useEffect(() => { if (pet && fase === 'fechado') irPara(destino(tela), {substituir: true}); }, [pet, fase, tela]);

  const abrir = (r: DOMRect) => {
    setMeio({x: r.left + r.width / 2, y: r.top + r.height * .45});
    setFase('abrindo');
    // 1) a fita sai e os adesivos sobem devagar pela boca do pacote; 2) só então vêm as cartas
    setBoca({x: r.left + r.width / 2, y: r.top + r.height * .2});
    setTimeout(() => setFase('cartas'), reduzido() ? 0 : 2700);
  };
  const depois = () => { if (!doPerfil) gravar(CHAVES.pacotinhoDepois, true); sair(); };

  const escolhido = petPorId(escolha);
  const cartas = fase === 'cartas';
  return (
    <div className={`pacotinho pacotinho--${fase}`}>
      {fase !== 'escolhido' && (
        <header className="pacotinho-cab">
          <Titulo alinhar="centro">{cartas ? 'Escolha seu pet' : 'Chegou um pacotinho!'}</Titulo>
          <Texto tom="secundario" alinhar="centro">{cartas ? 'Ele te acompanha no app. Escolha com carinho: não dá pra trocar depois.' : 'Puxe a fita de cima pra abrir.'}</Texto>
        </header>
      )}
      <Adesivos origem={boca} />
      <div className="pacotinho-palco">
        {fase !== 'escolhido' && <Pacote aberto={fase !== 'fechado'} aoAbrir={abrir} />}
        {cartas && <Fileira origem={meio} escolha={escolha} aoEscolher={setEscolha} />}
        {fase === 'escolhido' && escolhido && (
          <div className="pacotinho-final" style={corDaCarta(escolhido.id)}>
            <div className="pacotinho-final-pet"><Motivo tipo={escolhido.carta.motivo} /><PetVivo id={escolhido.id} gesto="emote-happy" vez={1} salto={1} formatura /></div>
            <Titulo alinhar="centro">{escolhido.nome} vai com você!</Titulo>
            <Texto tom="secundario" alinhar="centro">{escolhido.frase}</Texto>
          </div>
        )}
      </div>
      <footer className="pacotinho-rodape">
        <Acoes bloco>
          {cartas && <Botao bloco disabled={!escolha} onClick={() => { if (escolha) { gravar(CHAVES.pet, escolha); setFase('escolhido'); } }}>{escolhido ? `Escolher ${escolhido.nome}` : 'Toque numa carta'}</Botao>}
          {fase === 'escolhido' ? <Botao bloco onClick={sair}>{doPerfil ? 'Voltar pro perfil' : 'Bora'}</Botao> : <Botao tipo="discreto" bloco onClick={depois}>{doPerfil ? 'Cancelar' : 'Agora não'}</Botao>}
        </Acoes>
      </footer>
      <div className="pacotinho-narra" aria-live="polite">{cartas ? 'Pacotinho aberto: cinco pets para escolher.' : fase === 'escolhido' && escolhido ? `${escolhido.nome} é seu pet.` : ''}</div>
    </div>
  );
}
