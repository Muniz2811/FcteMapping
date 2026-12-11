/* Perfil > Como você chega (11/12): bairro, meio de transporte e tempo de casa até a FCTE.
   Com isso a folha do mapa diz a hora de sair de casa e o tempo da volta (app/casa.ts).
   Fica só neste aparelho. */
import {useState} from 'react';
import {BotaoRedondo, Botao, Chip} from '../../ui/componentes.tsx';
import {voltar} from '../navegacao.ts';
import {useGuardado} from '../armazem.ts';
import {BAIRROS, CHAVE_CASA, fimDasAulas, linkMaps, MODOS, type Casa} from '../casa.ts';
import {DIAS_LONGOS, lerGrade} from '../grade.ts';

const horaMin = (h: string) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const minParaHora = (m: number) => `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`;

const VAZIA: Casa = {bairro: '', modo: 'onibus', minutos: 0};

export function ComoChega() {
  const [salva, salvar] = useGuardado<Casa | null>(CHAVE_CASA, null);
  const [c, setC] = useState<Casa>(salva || VAZIA);
  const [ok, setOk] = useState(false);
  const grade = lerGrade();
  const mudar = (parte: Partial<Casa>) => { setC({...c, ...parte}); setOk(false); };
  const pronto = c.bairro.trim().length >= 2 && c.minutos > 0;
  return (
    <div className="pagina pagina--perfil">
      <header className="topo">
        <BotaoRedondo icone="acoes/voltar" rotulo="Voltar" tamanho={40} onClick={() => voltar('perfil')} />
        <div className="topo-texto"><h1 className="titulo-perfil">Como você chega</h1><p>Para eu dizer a hora de sair de casa</p></div>
      </header>

      <section className="chega-secao">
        <label className="chega-rotulo" htmlFor="chega-bairro">Onde você mora</label>
        <input id="chega-bairro" className="chega-campo" list="chega-bairros" value={c.bairro} maxLength={60} placeholder="Bairro ou cidade"
               autoComplete="address-level2" onChange={(e) => mudar({bairro: e.target.value})} />
        <datalist id="chega-bairros">{BAIRROS.map((b) => <option key={b} value={b} />)}</datalist>
        <small className="chega-ajuda">Só o bairro basta. Não guardo endereço.</small>
      </section>

      <section className="chega-secao">
        <span className="chega-rotulo" id="chega-modo">Como você vem</span>
        <div className="chips" role="radiogroup" aria-labelledby="chega-modo">
          {MODOS.map((m) => (
            <Chip key={m.id} className="chip-contorno" ativo={c.modo === m.id} onClick={() => mudar({modo: m.id})}>
              {m.rotulo}
            </Chip>
          ))}
        </div>
      </section>

      <section className="chega-secao">
        <label className="chega-rotulo" htmlFor="chega-min">Quanto tempo leva, de porta a porta</label>
        <div className="chega-tempo">
          <input id="chega-min" className="chega-campo" type="number" inputMode="numeric" min={5} max={240} value={c.minutos || ''} placeholder="40"
                 onChange={(e) => mudar({minutos: Math.max(0, Math.min(240, Number(e.target.value) || 0))})} />
          <span>minutos</span>
        </div>
        {c.bairro.trim().length >= 2 && (
          <a className="link-acao" href={linkMaps(c)} target="_blank" rel="noopener">Conferir no Google Maps</a>
        )}
      </section>

      {grade.length > 0 && (
        <section className="chega-secao">
          <span className="chega-rotulo">Quando você vai embora</span>
          <small className="chega-ajuda">Pela sua grade: no fim da última aula de cada dia. Perto da hora, o mapa diz quando você chega em casa.</small>
          <ul className="chega-voltas">
            {[1, 2, 3, 4, 5, 6].map((d) => {
              const fim = fimDasAulas(grade, d);
              if (!fim) return null;
              const chega = c.minutos > 0 ? minParaHora(horaMin(fim) + c.minutos + 5) : '';
              return <li key={d}><span>{DIAS_LONGOS[d].replace(/^./, (x) => x.toUpperCase())}</span><strong>{fim.replace(/^0/, '')}</strong><small>{chega && `em casa ${chega}`}</small></li>;
            })}
          </ul>
        </section>
      )}

      <div className="chega-rodape">
        <Botao bloco disabled={!pronto} onClick={() => { salvar({...c, bairro: c.bairro.trim()}); setOk(true); }}>{ok ? 'Guardado' : 'Guardar'}</Botao>
        {salva && <Botao tipo="texto" onClick={() => { salvar(null); setC(VAZIA); }}>Apagar</Botao>}
      </div>
      <p className="fonte">Fica só neste aparelho. A hora de sair é o seu tempo de viagem, mais a caminhada até a sala e 5 minutos de folga.</p>
    </div>
  );
}
