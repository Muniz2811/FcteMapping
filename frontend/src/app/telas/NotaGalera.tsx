/* (11/12) "O que a galera diz" de qualquer alvo avaliado (evento, disciplina...): a nota com as
   estrelas, a frase do resumo da IA e os pontos em "Ver o que falaram". Mesmo cartão do RU
   (classes .nota-card.ru-nota em app.css). Sem nenhuma avaliação, mostra só o convite (ou nada). */
import {useEffect, useState} from 'react';
import {Botao} from '../../ui/componentes.tsx';
import {Icone} from '../../ui/Icone.tsx';
import {resumoDe, resumoIA, type AlvoTipo, type Resumo, type ResumoIA} from '../conta.ts';

export function NotaGalera({alvo, id, titulo = 'O que a galera diz', de, acao, vazio}: {
  alvo: AlvoTipo; id: string; titulo?: string; de: string;
  acao?: {rotulo: string; onClick: () => void}; vazio?: string;
}) {
  const [nota, setNota] = useState<Resumo | null>(null);
  const [ia, setIa] = useState<ResumoIA | null>(null);
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    let vivo = true;
    setNota(null); setIa(null); setPronto(false);
    void Promise.all([resumoDe(alvo, id), resumoIA(alvo, id)]).then(([n, r]) => {
      if (!vivo) return;
      setNota(n && n.total > 0 && n.nota !== null ? n : null);
      setIa(r && (r.frase || r.pontos.length) ? r : null);
      setPronto(true);
    });
    return () => { vivo = false; };
  }, [alvo, id]);
  if (!pronto || (!nota && !ia && !vazio && !acao)) return null;
  const n = nota?.nota != null ? nota.nota.toLocaleString('pt-BR', {minimumFractionDigits: 1, maximumFractionDigits: 1}) : '';
  return (
    <section className="nota-card ru-nota" aria-label={titulo}>
      <div className="ru-nota-topo">
        <Icone nome="abas/milton-ativo" tamanho={28} className="ru-nota-faisca" />
        <span className="ru-nota-texto">
          <h2 className="ru-nota-titulo">{titulo}</h2>
          <small>{nota ? `${nota.total} ${nota.total === 1 ? 'avaliação' : 'avaliações'} ${de}` : ia ? `${ia.base.comentarios} ${ia.base.comentarios === 1 ? 'comentário' : 'comentários'} ${de}` : vazio}</small>
        </span>
      </div>
      {nota && (
        <div className="ru-nota-linha">
          <strong className="ru-nota-num">{n}</strong>
          <span className="lugar-estrelas" role="img" aria-label={`${n} de 5 estrelas`}>
            {Array.from({length: 5}, (_, i) => <i key={i} className="lugar-estrela" style={{'--cheio': `${Math.round(Math.max(0, Math.min(1, (nota.nota || 0) - i)) * 100)}%`} as React.CSSProperties} />)}
          </span>
        </div>
      )}
      {ia?.frase && <p className="ru-nota-frase">{ia.frase}</p>}
      {ia && ia.pontos.length > 0 && (
        <details className="nota-card-mais">
          <summary>Ver o que falaram</summary>
          <ul className="nota-card-pontos">
            {ia.pontos.slice(0, 4).map((p) => <li key={p.texto} className={`nota-ponto nota-ponto--${p.sinal === '+' ? 'bom' : p.sinal === '-' ? 'ruim' : 'meio'}`}>{p.sinal === '+' ? '+' : p.sinal === '-' ? '−' : '~'} {p.texto}</li>)}
          </ul>
          <p className="ru-nota-base">Quem avaliou não aparece.</p>
        </details>
      )}
      {acao && <Botao tipo="secundario" onClick={acao.onClick}>{acao.rotulo}</Botao>}
    </section>
  );
}
