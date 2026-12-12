/* Perfil > Como você chega: endereço, meio de transporte e tempo de casa até a FCTE. Com isso a folha do mapa
   diz a hora de sair de casa e o tempo da volta (app/casa.ts). Fica só neste aparelho. */
import {CHAVES} from '../../../../shared/armazem.ts';
import {useMemo, useState} from 'react';
import {DIAS_LONGOS, hhmm, minutosDe} from '../../../../shared/tempo.ts';
import {maiuscula} from '../../../../shared/texto.ts';
import {MODOS, fimDasAulas, linkMaps, minutosIda, minutosVolta, type Casa} from '../../../casa.ts';
import {lerGrade, type AulaGrade} from '../../../grade.ts';
import {voltar} from '../../../navegacao.ts';
import {useGuardado} from '../../../useGuardado.ts';
import {Acoes, Botao, Busca, Campo, CampoRotulado, Chip, Chips, Linha, Lista, Secao, Tela, Texto, Topo} from '../../../../ui/index.ts';
import {useEndereco} from './useEndereco.ts';
import {DIAS_UTEIS, inicioDasAulas, useTempos} from './useTempos.ts';

const VAZIA: Casa = {bairro: '', modo: 'onibus', minutos: 0};
const FOLGA = 5;
const hora = (m: number) => hhmm(((m % 1440) + 1440) % 1440);

function SuaSemana({c, grade}: {c: Casa; grade: AulaGrade[]}) {
  const dias = DIAS_UTEIS.filter((d) => fimDasAulas(grade, d));
  if (!dias.length || !(c.minutos > 0)) return null;
  return (
    <Secao titulo="Sua semana">
      <Lista variante="agrupada" rotulo="Hora de sair e de chegar em casa">
        {dias.map((d) => <Linha key={d} titulo={maiuscula(DIAS_LONGOS[d])}
          texto={`Sai de casa às ${hora(minutosDe(inicioDasAulas(grade, d)!) - minutosIda(c, d) - FOLGA)}, volta às ${hora(minutosDe(fimDasAulas(grade, d)!) + minutosVolta(c, d) + FOLGA)}`}
          valor={c.ida?.[d] ? `${c.ida[d]} min` : undefined} />)}
      </Lista>
    </Secao>
  );
}

function deOnde(c: Casa): string {
  if (c.fonte === 'exemplo') return 'Tempo de exemplo (demonstração). Dá para mudar o número se você sabe que é outro.';
  const como = ['carro', 'carona', 'moto'].includes(c.modo) ? ', com o trânsito de cada horário' : c.modo === 'onibus' ? ', de ônibus, no horário de cada aula' : '';
  return `Pelo Google Maps${como}. Dá para mudar o número se você sabe que é outro.`;
}

export function ComoChega() {
  const [salva, salvar] = useGuardado<Casa | null>(CHAVES.casa, null);
  const [c, setC] = useState<Casa>(salva || VAZIA);
  const [ok, setOk] = useState(false);
  const grade = useMemo(() => lerGrade(), []);
  const mudar = (parte: Partial<Casa>) => { setC((x) => ({...x, ...parte})); setOk(false); };
  const endereco = useEndereco(c, mudar);
  const {calculando, erro} = useTempos(c, grade, mudar, endereco.faltaGoogle);
  const temBairro = c.bairro.trim().length >= 2;
  const automatico = c.fonte === 'google' || c.fonte === 'exemplo';
  return (
    <Tela topo={<Topo titulo="Como você chega" subtitulo="Para eu dizer a hora de sair de casa" aoVoltar={() => voltar('perfil')} />}
      rodape={<Acoes bloco>
        <Botao bloco disabled={!temBairro || !(c.minutos > 0)} onClick={() => { salvar({...c, bairro: c.bairro.trim()}); setOk(true); }}>{ok ? 'Guardado' : 'Guardar'}</Botao>
        {salva && <Botao tipo="discreto" bloco onClick={() => { salvar(null); setC(VAZIA); endereco.limpar(); }}>Apagar</Botao>}
      </Acoes>}>
      <Secao titulo="Onde você mora">
        <Busca rotulo="Onde você mora" valor={endereco.texto} aoMudar={endereco.digitar} placeholder={endereco.semGoogle ? 'Bairro ou cidade' : 'Rua, quadra ou bairro'}
          sugestoes={endereco.achados.map((l) => ({id: l.id, titulo: l.nome, texto: l.regiao || undefined, icone: 'acoes/local'}))} aoEscolher={(s) => endereco.escolher(s.id)} />
        <Texto tipo="legenda">{endereco.semGoogle ? 'Só o bairro basta.' : 'O endereço vai só para o Google Maps calcular o tempo e fica guardado neste aparelho.'}</Texto>
      </Secao>
      <Secao titulo="Como você vem">
        <Chips rotulo="Meio de transporte">
          {MODOS.map((m) => <Chip key={m.id} contorno ativo={c.modo === m.id} onClick={() => mudar({modo: m.id, ...(c.fonte === 'manual' && c.lugar ? {fonte: undefined} : {})})}>{m.rotulo}</Chip>)}
        </Chips>
      </Secao>
      <Secao titulo="Quanto tempo leva">
        <CampoRotulado rotulo="Minutos, de porta a porta" erro={erro || undefined} ajuda={calculando ? 'Calculando…' : automatico ? deOnde(c) : undefined}>
          <Campo tipo="numero" inputMode="numeric" min={5} max={240} placeholder="40" valor={c.minutos ? String(c.minutos) : ''}
            aoMudar={(v) => mudar({minutos: Math.max(0, Math.min(240, Number(v) || 0)), ida: undefined, volta: undefined, fonte: 'manual'})} />
        </CampoRotulado>
        {c.fonte === 'manual' && c.lugar && <Acoes><Botao tipo="texto" onClick={() => mudar({fonte: undefined})}>Calcular de novo pelo Google Maps</Botao></Acoes>}
        {endereco.semGoogle && temBairro && <Acoes><Botao tipo="texto" href={linkMaps(c)} target="_blank" rel="noopener">Conferir no Google Maps</Botao></Acoes>}
      </Secao>
      <SuaSemana c={c} grade={grade} />
      <Texto tipo="legenda">Fica só neste aparelho. A hora de sair é o tempo de viagem daquele dia, mais {FOLGA} minutos de folga; no mapa, soma a caminhada até a sala.</Texto>
    </Tela>
  );
}
