/* Missões da semana (missoes.ts): ações reais do app, contadas só neste aparelho. Mostra as 2 mais perto
   de acabar (eram 7 cartões em fila: o Perfil virava uma lista de missões); o resto abre em "Ver todas". */
import {useState} from 'react';
import {CHAVES} from '../../../shared/armazem.ts';
import {useGuardado} from '../../useGuardado.ts';
import {progresso, VAZIO, type EstadoMissoes} from '../../missoes.ts';
import {CHAVE_MISSOES} from '../../missoes_uso.ts';
import {petPorId, type PetId} from '../../../pets/index.ts';
import {Etiqueta, Linha, Lista, Secao, Texto} from '../../../ui/index.ts';

export function MissoesDaSemana() {
  const [id] = useGuardado<PetId | null>(CHAVES.pet, null);
  const [estado] = useGuardado<EstadoMissoes>(CHAVE_MISSOES, VAZIO);
  const [todas, setTodas] = useState(false);
  if (!petPorId(id)) return null;
  const lista = progresso(estado, new Date().toLocaleDateString('sv-SE'));
  const pendentes = lista.filter((m) => !m.cumprida).sort((a, b) => b.feito / b.meta - a.feito / a.meta);
  const visiveis = todas ? lista : pendentes.slice(0, 2);
  const feitas = lista.filter((m) => m.cumprida).length;
  return (
    <Secao rotulo={`Missões da semana · ${feitas}/${lista.length}`}
      acao={lista.length > visiveis.length || todas ? {rotulo: todas ? 'Mostrar menos' : 'Ver todas', onClick: () => setTodas(!todas)} : undefined}>
      <Lista>
        {visiveis.map((m) => (
          <Linha key={m.id} titulo={m.titulo} texto={m.cumprida ? `+${m.xp} XP` : `${m.feito}/${m.meta}, +${m.xp} XP`}
            direita={m.cumprida ? <Etiqueta tom="sucesso" tamanho="p" icone="acoes/check">Feita</Etiqueta> : undefined} />
        ))}
      </Lista>
      {todas && <Texto tipo="legenda">Zera toda segunda. Sem ranking: o progresso é só seu e fica neste celular.</Texto>}
    </Secao>
  );
}
