/* Perfil > Como você chega (11/12): endereço, meio de transporte e tempo de casa até a FCTE.
   Com isso a folha do mapa diz a hora de sair de casa e o tempo da volta (app/casa.ts).
   (11/12) Ligado ao Google Maps (backend/trajeto.py): a busca sugere o endereço e o tempo de cada
   dia sai do Google, com o trânsito previsto para a hora de chegar na primeira aula e de sair da
   última. Sem o Google no servidor, volta ao bairro e ao tempo digitado. Fica só neste aparelho. */
import {useEffect, useMemo, useRef, useState} from 'react';
import {voltar} from '../navegacao.ts';
import {useGuardado} from '../armazem.ts';
import {BAIRROS, CHAVE_CASA, fimDasAulas, linkMaps, minutosIda, minutosVolta, MODOS, type Casa, type LugarCasa} from '../casa.ts';
import {DIAS_LONGOS, lerGrade, type AulaGrade} from '../grade.ts';
import {Botao, BotaoIcone} from '../../ui/index.ts';
import {Chip} from '../../ui/componentes.tsx';

const horaMin = (h: string) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const minParaHora = (m: number) => `${Math.floor(((m % 1440) + 1440) % 1440 / 60)}:${String(((m % 60) + 60) % 60).padStart(2, '0')}`;

const VAZIA: Casa = {bairro: '', modo: 'onibus', minutos: 0};
const DIAS_UTEIS = [1, 2, 3, 4, 5, 6];

/** Início da primeira aula do dia ("08:00"), ou null. */
const inicioDasAulas = (grade: AulaGrade[], dia: number) => grade.filter((a) => a.dias.includes(dia)).map((a) => a.inicio).sort()[0] || null;

/** Próxima data (no fuso de Brasília) daquele dia da semana, naquela hora: "2026-12-14T08:00:00-03:00". */
function proximo(dia: number, hhmm: string): string {
  const hoje = new Date(new Date().toLocaleString('en-US', {timeZone: 'America/Sao_Paulo'}));
  const d = new Date(hoje);
  d.setDate(hoje.getDate() + ((dia - hoje.getDay() + 7) % 7 || 7));
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `${iso}T${hhmm.padStart(5, '0')}:00-03:00`;
}

/** "Setor Leste, Gama - DF" -> "Gama" (o bairro para os textos do app). */
const bairroDe = (l: LugarCasa) => {
  const partes = `${l.regiao}`.split(/,| - /).map((x) => x.trim()).filter(Boolean);
  return partes.find((p) => !/^(brasília|df|go|brasil)$/i.test(p)) || l.nome;
};

const mediana = (xs: number[]) => { const o = [...xs].sort((a, b) => a - b); return o[Math.floor(o.length / 2)] || 0; };

export function ComoChega() {
  const [salva, salvar] = useGuardado<Casa | null>(CHAVE_CASA, null);
  const [c, setC] = useState<Casa>(salva || VAZIA);
  const [ok, setOk] = useState(false);
  const grade = useMemo(() => lerGrade(), []);
  const mudar = (parte: Partial<Casa>) => { setC((x) => ({...x, ...parte})); setOk(false); };
  const pronto = c.bairro.trim().length >= 2 && c.minutos > 0;

  /* ---------- busca de endereço (Google Places) ---------- */
  const [texto, setTexto] = useState(c.lugar ? `${c.lugar.nome}, ${c.lugar.regiao}` : c.bairro);
  const [sugestoes, setSugestoes] = useState<LugarCasa[]>([]);
  const [semGoogle, setSemGoogle] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const sessao = useRef(crypto.randomUUID?.() || String(Math.random()).slice(2));
  // só busca depois que a pessoa digita (ao abrir a tela, o endereço guardado não abre a lista)
  const digitou = useRef(false);
  useEffect(() => {
    if (semGoogle || !digitou.current) return;
    const q = texto.trim();
    if (q.length < 3) { setSugestoes([]); return; }
    const t = setTimeout(() => {
      setBuscando(true);
      fetch(`/api/trajeto/enderecos?${new URLSearchParams({q, sessao: sessao.current})}`)
        .then(async (r) => {
          if (r.status === 503) { setSemGoogle(true); return; }
          if (r.ok) setSugestoes(((await r.json()) as {sugestoes: LugarCasa[]}).sugestoes);
        })
        .catch(() => {})
        .finally(() => setBuscando(false));
    }, 350);
    return () => clearTimeout(t);
  }, [texto, semGoogle]);

  const escolher = (l: LugarCasa) => {
    digitou.current = false;
    setTexto(`${l.nome}, ${l.regiao}`);
    setSugestoes([]);
    sessao.current = crypto.randomUUID?.() || String(Math.random()).slice(2);
    mudar({lugar: l, bairro: bairroDe(l), ida: undefined, volta: undefined, fonte: undefined});
  };

  /* ---------- tempo de cada dia (Google Routes, com trânsito) ---------- */
  const [calculando, setCalculando] = useState(false);
  const [erroTempo, setErroTempo] = useState('');
  useEffect(() => {
    if (!c.lugar || c.fonte === 'manual') return;
    const dias = DIAS_UTEIS.filter((d) => inicioDasAulas(grade, d));
    // sem grade: uma ida às 8h e uma volta às 18h de segunda, como referência
    const viagens = dias.length
      ? dias.flatMap((d) => [{id: `ida-${d}`, sentido: 'ida', quando: proximo(d, inicioDasAulas(grade, d)!)},
                             {id: `volta-${d}`, sentido: 'volta', quando: proximo(d, fimDasAulas(grade, d)!)}]).slice(0, 12)
      : [{id: 'ida-1', sentido: 'ida', quando: proximo(1, '08:00')}, {id: 'volta-1', sentido: 'volta', quando: proximo(1, '18:00')}];
    let vivo = true;
    setCalculando(true); setErroTempo('');
    fetch('/api/trajeto/tempos', {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({lugar: c.lugar.id, modo: c.modo, viagens})})
      .then(async (r) => {
        if (!vivo) return;
        if (!r.ok) { setErroTempo(r.status === 503 ? '' : 'Não consegui calcular agora. Digite o tempo ou tente de novo.'); if (r.status === 503) setSemGoogle(true); return; }
        const d = await r.json() as {tempos: {id: string; minutos: number | null}[]; fonte: 'google' | 'exemplo'};
        const ida: Record<number, number> = {}, volta: Record<number, number> = {};
        for (const t of d.tempos) {
          if (!t.minutos) continue;
          const [sentido, dia] = t.id.split('-');
          (sentido === 'ida' ? ida : volta)[Number(dia)] = t.minutos;
        }
        const idas = Object.values(ida);
        if (!idas.length) { setErroTempo('O Google não achou um caminho desse jeito. Tente outro meio de transporte.'); return; }
        mudar({ida, volta, minutos: mediana(idas), fonte: d.fonte});
      })
      .catch(() => { if (vivo) setErroTempo('Sem conexão. Digite o tempo ou tente de novo.'); })
      .finally(() => { if (vivo) setCalculando(false); });
    return () => { vivo = false; };
  }, [c.lugar?.id, c.modo, c.fonte === 'manual']);   // eslint-disable-line react-hooks/exhaustive-deps

  const automatico = c.fonte === 'google' || c.fonte === 'exemplo';
  const diasComAula = DIAS_UTEIS.filter((d) => fimDasAulas(grade, d));

  return (
    <div className="pagina pagina--perfil">
      <header className="topo">
        <BotaoIcone icone="acoes/voltar" rotulo="Voltar" tamanho={40} onClick={() => voltar('perfil')} />
        <div className="topo-texto"><h1 className="titulo-perfil">Como você chega</h1><p>Para eu dizer a hora de sair de casa</p></div>
      </header>

      <section className="chega-secao">
        <label className="chega-rotulo" htmlFor="chega-endereco">Onde você mora</label>
        {semGoogle ? (
          <>
            <input id="chega-endereco" className="chega-campo" list="chega-bairros" value={c.bairro} maxLength={60} placeholder="Bairro ou cidade"
                   autoComplete="address-level2" onChange={(e) => mudar({bairro: e.target.value, lugar: null})} />
            <datalist id="chega-bairros">{BAIRROS.map((b) => <option key={b} value={b} />)}</datalist>
            <small className="chega-ajuda">Só o bairro basta.</small>
          </>
        ) : (
          <div className="chega-busca">
            <input id="chega-endereco" className="chega-campo" value={texto} maxLength={120} placeholder="Rua, quadra ou bairro"
                   autoComplete="street-address" role="combobox" aria-expanded={sugestoes.length > 0} aria-controls="chega-sugestoes" aria-autocomplete="list"
                   onKeyDown={(e) => { if (e.key === 'Escape') setSugestoes([]); }}
                   onBlur={() => setTimeout(() => setSugestoes([]), 150)}
                   onChange={(e) => { digitou.current = true; setTexto(e.target.value); if (c.lugar) mudar({lugar: null, ida: undefined, volta: undefined, fonte: undefined}); }} />
            {buscando && <span className="chega-busca-girando" aria-hidden="true" />}
            {sugestoes.length > 0 && (
              <ul id="chega-sugestoes" className="chega-sugestoes" role="listbox" aria-label="Endereços">
                {sugestoes.map((s) => (
                  <li key={s.id} role="option" aria-selected={false}>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => escolher(s)}><strong>{s.nome}</strong><small>{s.regiao}</small></button>
                  </li>
                ))}
              </ul>
            )}
            <small className="chega-ajuda">O endereço vai só para o Google Maps calcular o tempo e fica guardado neste aparelho.</small>
          </div>
        )}
      </section>

      <section className="chega-secao">
        <span className="chega-rotulo" id="chega-modo">Como você vem</span>
        <div className="chips" role="radiogroup" aria-labelledby="chega-modo">
          {MODOS.map((m) => (
            <Chip key={m.id} className="chip-contorno" ativo={c.modo === m.id}
                  onClick={() => mudar({modo: m.id, ...(c.fonte === 'manual' && c.lugar ? {fonte: undefined} : {})})}>
              {m.rotulo}
            </Chip>
          ))}
        </div>
      </section>

      <section className="chega-secao">
        <label className="chega-rotulo" htmlFor="chega-min">Quanto tempo leva, de porta a porta</label>
        <div className="chega-tempo">
          <input id="chega-min" className="chega-campo" type="number" inputMode="numeric" min={5} max={240} value={c.minutos || ''} placeholder="40"
                 onChange={(e) => mudar({minutos: Math.max(0, Math.min(240, Number(e.target.value) || 0)), ida: undefined, volta: undefined, fonte: 'manual'})} />
          <span>{calculando ? 'calculando…' : 'minutos'}</span>
        </div>
        {automatico && !calculando && (
          <small className="chega-ajuda chega-ajuda--google">
            {c.fonte === 'exemplo' ? 'Tempo de exemplo (demonstração).' : `Pelo Google Maps${['carro', 'carona', 'moto'].includes(c.modo) ? ', com o trânsito de cada horário' : c.modo === 'onibus' ? ', de ônibus, no horário de cada aula' : ''}.`}
            {' '}Dá para mudar o número se você sabe que é outro.
          </small>
        )}
        {c.fonte === 'manual' && c.lugar && (
          <button type="button" className="link-acao" onClick={() => mudar({fonte: undefined})}>Calcular de novo pelo Google Maps</button>
        )}
        {erroTempo && <small className="chega-ajuda chega-ajuda--erro" role="alert">{erroTempo}</small>}
        {semGoogle && c.bairro.trim().length >= 2 && (
          <a className="link-acao" href={linkMaps(c)} target="_blank" rel="noopener">Conferir no Google Maps</a>
        )}
      </section>

      {diasComAula.length > 0 && (
        <section className="chega-secao">
          <span className="chega-rotulo">Sua semana</span>
          <small className="chega-ajuda">Pela sua grade: sair de casa para a primeira aula e chegar em casa depois da última.</small>
          <ul className="chega-voltas chega-semana">
            {diasComAula.map((d) => {
              const ini = inicioDasAulas(grade, d)!, fim = fimDasAulas(grade, d)!;
              const sai = c.minutos > 0 ? minParaHora(horaMin(ini) - minutosIda(c, d) - 5) : '';
              const chega = c.minutos > 0 ? minParaHora(horaMin(fim) + minutosVolta(c, d) + 5) : '';
              return (
                <li key={d}>
                  <span>{DIAS_LONGOS[d].replace(/^./, (x) => x.toUpperCase())}</span>
                  <small>{sai && <>sai <b>{sai}</b>{automatico && c.ida?.[d] ? ` · ${c.ida[d]} min` : ''}</>}</small>
                  <small>{chega && <>em casa <b>{chega}</b>{automatico && c.volta?.[d] ? ` · ${c.volta[d]} min` : ''}</>}</small>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="chega-rodape">
        <Botao bloco disabled={!pronto} onClick={() => { salvar({...c, bairro: c.bairro.trim()}); setOk(true); }}>{ok ? 'Guardado' : 'Guardar'}</Botao>
        {salva && <Botao tipo="discreto" onClick={() => { salvar(null); setC(VAZIA); setTexto(''); }}>Apagar</Botao>}
      </div>
      <p className="fonte">Fica só neste aparelho. A hora de sair é o tempo de viagem daquele dia, mais 5 minutos de folga; no mapa, soma a caminhada até a sala.</p>
    </div>
  );
}
