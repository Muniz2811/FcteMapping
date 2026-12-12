/* Folha de editar uma aula: nome, dias, horário e a sala (procurada nas plantas). */
import {useEffect, useState} from 'react';
import {procurarSalas, type SalaIndice} from '../../../shared/salas.ts';
import {DIAS} from '../../../shared/tempo.ts';
import type {AulaGrade} from '../../grade.ts';
import {Acoes, Botao, Campo, CampoRotulado, CamposLadoALado, Chip, Chips, Folha, Linha, Lista, Texto} from '../../../ui/index.ts';

export const novaAula = (): AulaGrade => ({id: Math.random().toString(36).slice(2, 9), nome: '', dias: [], inicio: '08:00', fim: '09:50', predio: '', sala: '', local: ''});

export function EditarAula({aula, aoSalvar, aoApagar, aoFechar}: {aula: AulaGrade; aoSalvar: (a: AulaGrade) => void; aoApagar?: () => void; aoFechar: () => void}) {
  const [a, setA] = useState(aula);
  const [busca, setBusca] = useState(aula.local);
  const [achadas, setAchadas] = useState<SalaIndice[]>([]);
  useEffect(() => {
    let vivo = true;
    if (!busca.trim() || busca === a.local) { setAchadas([]); return; }
    void procurarSalas(busca, 6).then((r) => { if (vivo) setAchadas(r); });
    return () => { vivo = false; };
  }, [busca, a.local]);
  const mudar = (parte: Partial<AulaGrade>) => setA({...a, ...parte});
  const escolher = (s: SalaIndice) => { const local = `${s.predioNome}, ${s.nome}`; mudar({predio: s.predio, sala: s.codigo, local}); setBusca(local); setAchadas([]); };
  const salvar = () => aoSalvar({...a, local: busca, ...(busca === a.local ? {} : {predio: '', sala: ''})});
  return (
    <Folha aberta aoFechar={aoFechar} rotulo="Aula" titulo={aula.nome ? 'Editar aula' : 'Nova aula'}>
      <CampoRotulado rotulo="Disciplina"><Campo valor={a.nome} aoMudar={(nome) => mudar({nome})} placeholder="Ex.: Estruturas de Dados" maxLength={80} autoFocus /></CampoRotulado>
      <Chips rotulo="Dias">
        {[1, 2, 3, 4, 5, 6].map((d) => (
          <Chip key={d} contorno ativo={a.dias.includes(d)} onClick={() => mudar({dias: a.dias.includes(d) ? a.dias.filter((x) => x !== d) : [...a.dias, d].sort()})}>{DIAS[d]}</Chip>
        ))}
      </Chips>
      <CamposLadoALado>
        <CampoRotulado rotulo="Começa"><Campo tipo="hora" valor={a.inicio} aoMudar={(inicio) => mudar({inicio})} /></CampoRotulado>
        <CampoRotulado rotulo="Termina"><Campo tipo="hora" valor={a.fim} aoMudar={(fim) => mudar({fim})} /></CampoRotulado>
      </CamposLadoALado>
      <CampoRotulado rotulo="Sala"><Campo valor={busca} aoMudar={setBusca} placeholder="Ex.: I1, sala 12, LAB 3" /></CampoRotulado>
      {achadas.length > 0 && (
        <Lista variante="agrupada" rotulo="Salas encontradas">
          {achadas.map((s) => <Linha key={s.predio + s.codigo} titulo={s.nome} texto={`${s.predioNome}, ${s.andar}`} onClick={() => escolher(s)} />)}
        </Lista>
      )}
      {busca.trim() && !achadas.length && (busca !== a.local || !a.sala) && <Texto tipo="legenda">Não achei no mapa ainda. Fica com o nome que você escreveu.</Texto>}
      <Acoes bloco>
        <Botao bloco disabled={!(a.nome.trim() && a.dias.length && a.inicio)} onClick={salvar}>Salvar</Botao>
        {aoApagar && <Botao tipo="discreto" bloco onClick={aoApagar}>Apagar esta aula</Botao>}
      </Acoes>
    </Folha>
  );
}
