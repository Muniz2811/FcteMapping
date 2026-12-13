/* As salas de aula sem turma agora (oferta do SIGAA), no dia de hoje da Sua semana. */
import {useEffect, useState} from 'react';
import {hhmm, minutoDoDia} from '../../../shared/tempo.ts';
import {Chip, Chips, Esqueleto, Secao, Texto} from '../../../ui/index.ts';
import {salasVazias, type SalaVazia} from '../../ilha/lugares.ts';

export function SalasAgora({data}: {data: string}) {
  const [bloco] = useState(() => Math.floor(minutoDoDia() / 15) * 15);
  const [salas, setSalas] = useState<SalaVazia[] | null | undefined>(undefined);   // undefined: buscando
  useEffect(() => { let vivo = true; void salasVazias(data, bloco).then((l) => { if (vivo) setSalas(l); }).catch(() => { if (vivo) setSalas(null); }); return () => { vivo = false; }; }, [data, bloco]);
  if (salas === null) return null;
  const com = salas?.filter((s) => s.lugar).slice(0, 6);
  return (
    <Secao titulo={`Salas vazias às ${hhmm(bloco)}`}>
      {!com ? <Esqueleto linhas={2} rotulo="Vendo as salas vazias" /> : <>
        {com.length ? <Chips>{com.map((s) => <Chip key={s.nome} href={`/#${s.lugar!.predio}/${s.lugar!.sala}`}>{`${s.nome}, ${s.ate === null ? 'resto do dia' : `até ${hhmm(s.ate)}`}`}</Chip>)}</Chips>
          : <Texto tipo="apoio">Todas as salas de aula da UAC têm turma nesse horário.</Texto>}
        <Texto tipo="legenda">Sem turma no SIGAA. A sala pode estar trancada.</Texto>
      </>}
    </Secao>
  );
}
