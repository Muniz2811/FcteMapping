/* (11/12) Tela da equipe (?tela=equipe, link no Perfil só para quem é admin):
   - "Para revisar": o que a checagem automática (regras + IA, backend/moderacao.py) segurou, com o
     motivo; Publicar ou Remover (POST /api/moderacao/<tipo>/<id>). A IA nunca remove sozinha.
   - "IA do app": chamadas, falhas e tempo de cada função de IA (GET /api/ia/estado, sem conteúdo).
   Quem não é da equipe recebe 401/403 e vê o aviso. */
import {useEffect, useState} from 'react';
import {Botao, BotaoRedondo, Milton} from '../../ui/componentes.tsx';
import {comConta} from '../conta.ts';
import {voltar} from '../navegacao.ts';

interface ItemFila {id: string; motivo: string; por: string; tipo: 'avaliacao' | 'evento'; titulo: string; texto: string; quando: string}
interface EstadoIA {ativa: boolean; modelo: string | null; funcoes: Record<string, {chamadas: number; falhas: number; ms_mediana: number; ms_p95: number; tokens: number}>}

const NOME_FUNCAO: Record<string, string> = {
  moderacao: 'Moderação', resumo: 'Resumo das avaliações', bandeja_ru: 'Bandeja do RU', cartaz: 'Leitura de cartaz',
  placa: 'Placa da sala', fala_dia: 'Fala do seu dia', chat: 'Conversa',
};
const ALVO: Record<string, string> = {sala: 'Sala', local: 'Lugar', ru: 'RU', evento: 'Evento', disciplina: 'Disciplina'};

export function Equipe() {
  const [fila, setFila] = useState<ItemFila[] | null>(null);
  const [ia, setIa] = useState<EstadoIA | null>(null);
  const [erro, setErro] = useState('');
  const [feito, setFeito] = useState<Record<string, string>>({});

  useEffect(() => {
    let vivo = true;
    void (async () => {
      const [rf, ri] = await Promise.all([fetch('/api/moderacao', await comConta()), fetch('/api/ia/estado', await comConta())]).catch(() => [null, null]);
      if (!vivo) return;
      if (!rf || !ri || [401, 403].includes(rf.status)) { setErro('Só a equipe vê esta tela. Entre com o e-mail da equipe.'); return; }
      if (rf.ok) {
        const d = await rf.json();
        setFila([
          ...(d.avaliacoes || []).map((a: Record<string, string | number>) => ({id: String(a.id), tipo: 'avaliacao' as const, motivo: String(a.moderacao_motivo || ''), por: String(a.moderado_por || ''),
            titulo: `${ALVO[String(a.alvo_tipo)] || a.alvo_tipo} ${a.alvo_id}${a.nota ? `, nota ${a.nota}` : ''}`, texto: String(a.comentario || ''), quando: String(a.criado_em || '')})),
          ...(d.eventos || []).map((e: Record<string, string>) => ({id: e.id, tipo: 'evento' as const, motivo: e.moderacao_motivo || '', por: e.moderado_por || '',
            titulo: `Evento: ${e.titulo}`, texto: [e.local, e.inscricao_url].filter(Boolean).join(' · '), quando: e.criado_em || ''})),
        ]);
      } else setFila([]);
      if (ri.ok) setIa(await ri.json());
    })();
    return () => { vivo = false; };
  }, []);

  const decidir = async (it: ItemFila, decisao: 'publicar' | 'remover') => {
    const r = await fetch(`/api/moderacao/${it.tipo}/${it.id}`, await comConta({method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({decisao})})).catch(() => null);
    setFeito((f) => ({...f, [it.id]: r?.ok ? (decisao === 'publicar' ? 'Publicado' : 'Removido') : 'Não deu certo, tente de novo'}));
  };

  return (
    <div className="pagina">
      <header className="topo">
        <BotaoRedondo icone="acoes/voltar" rotulo="Voltar" onClick={() => voltar('perfil')} />
        <div className="topo-texto"><h1 className="t-h1">Equipe</h1><p>Moderação e uso da IA</p></div>
      </header>
      {erro ? (
        <div className="vazio"><Milton tamanho={64} humor="erro" /><p className="t-pequeno centro">{erro}</p></div>
      ) : (
        <>
          <section className="equipe-secao" aria-label="Para revisar">
            <h2 className="equipe-titulo">Para revisar{fila ? ` (${fila.filter((i) => !feito[i.id]).length})` : ''}</h2>
            {!fila && <p className="t-legenda">Carregando…</p>}
            {fila?.length === 0 && <p className="t-legenda">Nada esperando. A checagem automática deu conta de tudo.</p>}
            {fila?.map((it) => (
              <article key={it.id} className="equipe-item">
                <div className="equipe-item-topo">
                  <strong>{it.titulo}</strong>
                  <span className="equipe-motivo">{it.motivo || 'sem motivo'}{it.por ? ` · ${it.por === 'ia' ? 'IA' : it.por}` : ''}</span>
                </div>
                {it.texto && <p className="equipe-texto">{it.texto}</p>}
                {feito[it.id]
                  ? <p className="equipe-feito" role="status">{feito[it.id]}</p>
                  : <div className="equipe-acoes">
                      <Botao onClick={() => void decidir(it, 'publicar')}>Publicar</Botao>
                      <Botao tipo="secundario" onClick={() => void decidir(it, 'remover')}>Remover</Botao>
                    </div>}
              </article>
            ))}
          </section>

          <section className="equipe-secao" aria-label="IA do app">
            <h2 className="equipe-titulo">IA do app</h2>
            {ia && <p className="t-legenda">{ia.ativa ? `Ligada, modelo ${ia.modelo}` : 'Desligada neste servidor: o app usa só as regras.'} Últimas 500 chamadas, sem conteúdo.</p>}
            {ia && Object.keys(ia.funcoes).length === 0 && <p className="t-legenda">Nenhuma chamada desde que o servidor ligou.</p>}
            {ia && Object.keys(ia.funcoes).length > 0 && (
              <table className="equipe-tabela">
                <thead><tr><th>Função</th><th>Chamadas</th><th>Falhas</th><th>Tempo</th></tr></thead>
                <tbody>
                  {Object.entries(ia.funcoes).map(([nome, f]) => (
                    <tr key={nome}>
                      <td>{NOME_FUNCAO[nome] || nome}</td>
                      <td>{f.chamadas}</td>
                      <td className={f.falhas / f.chamadas > 0.2 ? 'equipe-ruim' : ''}>{f.falhas}</td>
                      <td>{(f.ms_mediana / 1000).toLocaleString('pt-BR', {maximumFractionDigits: 1})} s</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </div>
  );
}
