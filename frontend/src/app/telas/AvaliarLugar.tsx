/* 07 · Avaliações (Figma 41:1608) com dados reais, para qualquer lugar clicado no mapa:
   Resumo (41:1609: estrelas, resumo, marcas +/−, recentes) · Avaliar (41:1697: "Como estava
   agora?", estrelas, marcas, comentário), Entrar com Google (41:1777), Obrigado (41:1876).
   Rota: local/<predio>/<sala>[/avaliar]. Tudo público sai das views sem autor. */
import {useEffect, useState} from 'react';
import {Botao, BotaoRedondo, Milton, Rosto, notaParaRosto} from '../../ui/componentes.tsx';
import {Icone} from '../../ui/Icone.tsx';
import {irPara, voltar} from '../navegacao.ts';
import {contaDisponivel, detalhesDe, resumoDe, resumoIA, type AlvoTipo, type Recente, type Resumo, type ResumoIA} from '../conta.ts';
import {MODO_DEMO} from '../demo.ts';
import {idDaSala, type SalaAberta} from '../../shared/sala-aberta.ts';

/* Marcas de cada tipo de lugar: as positivas aparecem em verde no resumo, as outras em laranja. */
interface Tipo {alvo: AlvoTipo; icone: string; positivas: string[]; negativas: string[]}
export function tipoDoLugar(l: SalaAberta): Tipo {
  const t = `${l.categoria} ${l.nome}`.toLowerCase();
  if (/banheiro|sanit|wc|vesti/.test(t)) return {alvo: 'local', icone: 'badges/banheiro', positivas: ['Limpo', 'Tinha papel', 'Acessível'], negativas: ['Sem sabonete', 'Fila', 'Cheiro']};
  if (/sala|aula|laborat|lab\b|audit|anfit/.test(t)) return {alvo: 'sala', icone: 'badges/aula', positivas: ['Ar funcionando', 'Projetor ok', 'Muitas tomadas'], negativas: ['Projetor falhou', 'Poucas tomadas', 'Barulho', 'Cadeiras ruins']};
  if (/cantina|lanch|caf|copa|restaur/.test(t)) return {alvo: 'local', icone: 'badges/ru', positivas: ['Comida boa', 'Preço justo', 'Rápido'], negativas: ['Fila', 'Caro', 'Fechado']};
  return {alvo: 'local', icone: 'destaques/local', positivas: ['Limpo', 'Tranquilo', 'Aberto'], negativas: ['Cheio', 'Barulho', 'Fechado']};
}

const quandoFoi = (iso: string) => {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  return dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`;
};

export function AvaliarLugar({lugar, abrirAvaliar}: {lugar: SalaAberta; abrirAvaliar: boolean}) {
  const tipo = tipoDoLugar(lugar);
  const id = idDaSala(lugar);
  const [resumo, setResumo] = useState<Resumo | null | undefined>(undefined);
  const [marcasPub, setMarcasPub] = useState<{marca: string; vezes: number}[]>([]);
  const [recentes, setRecentes] = useState<Recente[]>([]);
  const [falam, setFalam] = useState<ResumoIA | null>(null);
  useEffect(() => {
    void resumoDe(tipo.alvo, id).then(setResumo).catch(() => setResumo(null));
    void resumoIA(tipo.alvo, id).then(setFalam);
    void detalhesDe(tipo.alvo, id).then((d) => { setMarcasPub(d.marcas); setRecentes(d.recentes); }).catch(() => {});
  }, [tipo.alvo, id]);

  useEffect(() => { if (abrirAvaliar) irPara(`avaliar/lugar/${id}`, {substituir: true}); }, [abrirAvaliar, id]);
  const tem = resumo && resumo.total > 0 && resumo.nota !== null;
  const linha = [lugar.predioNome, lugar.andar].filter(Boolean).join(', ');
  const positiva = (m: string) => tipo.positivas.includes(m);

  return (
    <div className="pagina">
      <header className="topo topo--local">
        <BotaoRedondo icone="acoes/voltar" rotulo="Voltar" tamanho={36} onClick={() => voltar('')} />
        <Icone nome={tipo.icone} tamanho={40} />
        <div className="topo-texto"><h1>{lugar.nome}</h1><p>{linha || lugar.categoria}</p></div>
      </header>

      <section className="cartao cartao--grande resumo-local">
        <header className="topo"><Milton tamanho={32} seguir={false} humor={resumo === undefined ? 'pensando' : 'neutro'} ia />
          <div className="topo-texto">
            <h2 className="t-h2">{resumo === undefined ? 'Vendo as avaliações…' : tem ? `Resumo de ${resumo!.total} ${resumo!.total === 1 ? 'avaliação' : 'avaliações'}` : 'Ninguém avaliou ainda'}</h2>
            <p className="t-legenda">{tem && resumo!.ultima ? `última ${quandoFoi(resumo!.ultima)}` : 'últimos 30 dias'}</p>
          </div>
        </header>
        {tem && <div className="nota-linha"><Rosto nota={notaParaRosto(resumo!.nota!)} tamanho={36} /><strong>{resumo!.nota! >= 4 ? 'Bom' : resumo!.nota! >= 2.5 ? 'Ok' : 'Ruim'}</strong><small>{resumo!.nota!.toLocaleString('pt-BR')} de 5</small></div>}
        <p className="t-corpo">{!contaDisponivel && !MODO_DEMO ?'O resumo de todo mundo ainda não está ligado neste site. Sua avaliação fica guardada no seu celular.'
          : tem ? `Quem passou por aqui deu ${resumo!.nota!.toLocaleString('pt-BR')} de 5.${marcasPub[0] ? ` O mais citado: “${marcasPub[0].marca.toLowerCase()}”.` : ''}`
          : 'Seja a primeira pessoa a contar como está. Leva 5 segundos.'}</p>
        {falam?.frase && (
          <div className="resumo-ia">
            <p className="t-pequeno forte">O que falam daqui: {falam.frase}</p>
            {falam.pontos.length > 0 && <div className="chips">{falam.pontos.map((p) => (
              <span key={p.texto} className={`etiqueta etiqueta--${p.sinal === '+' ? 'sucesso' : p.sinal === '-' ? 'alerta' : 'sutil'}`}>{p.sinal === '~' ? '' : `${p.sinal === '+' ? '+' : '−'} `}{p.texto.toLowerCase()}</span>
            ))}</div>}
            <p className="fonte">Resumo feito por IA a partir de {falam.base.comentarios} comentários publicados; pode errar.</p>
          </div>
        )}
        {marcasPub.length > 0 && (
          <div className="chips">{marcasPub.map((m) => (
            <span key={m.marca} className={`etiqueta etiqueta--${positiva(m.marca) ? 'sucesso' : 'alerta'}`}>{positiva(m.marca) ? '+' : '−'} {m.marca.toLowerCase()}</span>
          ))}</div>
        )}
        <p className="fonte">Fonte: avaliações de alunos no app</p>
      </section>

      {recentes.length > 0 && <>
        <h2 className="t-h2">Recentes</h2>
        <ul className="lista-simples">
          {recentes.map((r) => (
            <li key={r.id} className="cartao"><p className="t-legenda">{r.nota >= 4 ? 'Bom' : r.nota >= 2.5 ? 'Ok' : 'Ruim'}<span className="sep"> </span>{quandoFoi(r.criado_em)}</p><p className="t-pequeno forte">{r.comentario}</p></li>
          ))}
        </ul>
      </>}

      <div className="rodape-fixo"><Botao bloco onClick={() => irPara(`avaliar/lugar/${id}`)}>Avaliar</Botao></div>
    </div>
  );
}
