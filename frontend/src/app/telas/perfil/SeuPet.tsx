/* O pet do pacotinho (Pacotinho.tsx), escolhido uma vez e sem troca: o palco com o pet vivo, a fase,
   a frase do momento e o XP das missões. Sem pet, um convite para abrir o pacotinho. */
import {useEffect, useState, type CSSProperties} from 'react';
import {irPara} from '../../navegacao.ts';
import {CHAVES, ler} from '../../../shared/armazem.ts';
import {useGuardado} from '../../useGuardado.ts';
import {lerGrade} from '../../grade.ts';
import {CHAVE_FALTAS, projecao, situacao, type RegistroFaltas} from '../../faltas.ts';
import {fase, reacaoDoPet, VAZIO, type EstadoMissoes} from '../../missoes.ts';
import {CHAVE_CONQUISTA, CHAVE_MISSOES, type Conquista} from '../../missoes_uso.ts';
import {carregarOferta} from '../../salas_livres.ts';
import {petPorId, type PetId} from '../../../pets/index.ts';
import {PetVivo} from '../../../pets/PetVivo.tsx';
import {BarraDeProgresso, Linha, Texto} from '../../../ui/index.ts';

/** Pontos de XP onde cada fase começa (missoes.ts). */
const INICIO_DA_FASE = [0, 100, 300, 700];

/** Matérias da grade em risco de faltas (no limite, passou, ou a projeção estoura). */
function useFaltasEmRisco(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    let vivo = true;
    void carregarOferta().catch(() => null).then((o) => {
      if (!vivo) return;
      const periodo: [string, string] = o?.periodo || ['2026-08-17', '2026-12-19'];
      const reg = ler<RegistroFaltas>(CHAVE_FALTAS, {});
      const hoje = new Date().toLocaleDateString('sv-SE');
      const vistas = new Set<string>();
      let risco = 0;
      for (const a of lerGrade()) {
        if (vistas.has(a.nome)) continue;
        vistas.add(a.nome);
        const s = situacao(reg, a, periodo);
        if (s.nivel === 'risco' || s.nivel === 'estourou' || projecao(reg, a, periodo, hoje)?.estoura) risco++;
      }
      setN(risco);
    });
    return () => { vivo = false; };
  }, []);
  return n;
}

export function SeuPet() {
  const [id] = useGuardado<PetId | null>(CHAVES.pet, null);
  const pet = petPorId(id);
  const [missoes] = useGuardado<EstadoMissoes>(CHAVE_MISSOES, VAZIO);
  const [conquista, setConquista] = useGuardado<Conquista | null>(CHAVE_CONQUISTA, null);
  const faltasEmRisco = useFaltasEmRisco();
  const f = fase(missoes.xp);
  const nova = conquista && Date.now() - conquista.quando < 24 * 3600_000 ? conquista : null;
  const reacao = reacaoDoPet({hora: new Date().getHours(), faltasEmRisco, missaoAgora: Boolean(nova), subiuDeFase: nova?.subiu});
  // A comemoração toca uma vez: depois de vista, a conquista sai.
  useEffect(() => { if (nova) { const t = setTimeout(() => setConquista(null), 6000); return () => clearTimeout(t); } }, [nova, setConquista]);
  if (!pet) return <Linha titulo="Abrir o pacotinho" texto="Escolha um pet do Cerrado pra te acompanhar" seta onClick={() => irPara('pacotinho/perfil')} />;
  const inicio = INICIO_DA_FASE[f.indice];
  return (
    <section className="perfil-pet" style={{'--cor-fundo-pagina': pet.carta.fundo, '--fundo2': pet.carta.fundo2, '--cor-texto-primario': pet.carta.tinta} as CSSProperties} aria-label="Seu pet">
      {/* palco noturno do tema escuro (app.css): céu, holofote na cor do pet, chão e vaga-lumes */}
      <i className="perfil-pet-cena" aria-hidden="true"><i className="ceu" /><i className="luz" /><i className="chao" /><b /><b /><b /><b /><b /><b /></i>
      <PetVivo key={pet.id} id={pet.id} className="perfil-pet-vivo" gesto={reacao.gesto} vez={1} />
      <div className="perfil-pet-texto">
        <Texto como="small" tipo="rotulo" className="perfil-pet-rotulo">Seu pet · {f.nome}</Texto>
        <Texto como="strong" tipo="corpo-forte" className="perfil-pet-nome">{pet.nome}</Texto>
        <Texto como="small" tipo="legenda" className="perfil-pet-especie">{pet.especie}</Texto>
        <q className="perfil-pet-frase">{reacao.frase}</q>
        <BarraDeProgresso tom="herdado" rotulo={`${missoes.xp} pontos de missão`}
          valor={f.proxima ? missoes.xp - inicio : 1} max={f.proxima ? f.proxima - inicio : 1} />
        <Texto como="small" tipo="legenda" tom="herdado">{f.proxima ? `${f.falta} XP para a próxima fase` : 'Fase máxima'}</Texto>
      </div>
    </section>
  );
}
