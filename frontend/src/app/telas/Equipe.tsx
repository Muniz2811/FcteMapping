/* (11/12) Tela da equipe (?tela=equipe, link no Perfil só para quem é admin):
   - "Para revisar": o que a checagem automática (regras + IA, backend/moderacao.py) segurou, com o
     motivo; Publicar ou Remover (POST /api/moderacao/<tipo>/<id>). A IA nunca remove sozinha.
   - "IA do app": chamadas, falhas e tempo de cada função de IA (GET /api/ia/estado, sem conteúdo).
   Quem não é da equipe recebe 401/403 e vê o aviso. */
import {useEffect, useState} from 'react';
import {voltar} from '../navegacao.ts';
import {Acoes, Aviso, Botao, CabecalhoDeCartao, Cartao, Esqueleto, Estado, Etiqueta, Linha, Lista, Secao, Tela, Texto, Topo} from '../../ui/index.ts';
import {ErroDeApi, decidirModeracao, estadoDaIA, filaDaModeracao} from '../../shared/api.ts';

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
      const [f, i] = await Promise.allSettled([filaDaModeracao<{avaliacoes?: Record<string, string | number>[]; eventos?: Record<string, string>[]}>(), estadoDaIA<EstadoIA>()]);
      if (!vivo) return;
      const semAcesso = f.status === 'rejected' && (!(f.reason instanceof ErroDeApi) || [0, 401, 403].includes(f.reason.status));
      if (semAcesso) { setErro('Só a equipe vê esta tela. Entre com o e-mail da equipe.'); return; }
      if (f.status === 'fulfilled') {
        const d = f.value;
        setFila([
          ...(d.avaliacoes || []).map((a) => ({id: String(a.id), tipo: 'avaliacao' as const, motivo: String(a.moderacao_motivo || ''), por: String(a.moderado_por || ''),
            titulo: `${ALVO[String(a.alvo_tipo)] || a.alvo_tipo} ${a.alvo_id}${a.nota ? `, nota ${a.nota}` : ''}`, texto: String(a.comentario || ''), quando: String(a.criado_em || '')})),
          ...(d.eventos || []).map((e) => ({id: e.id, tipo: 'evento' as const, motivo: e.moderacao_motivo || '', por: e.moderado_por || '',
            titulo: `Evento: ${e.titulo}`, texto: [e.local, e.inscricao_url].filter(Boolean).join(' · '), quando: e.criado_em || ''})),
        ]);
      } else setFila([]);
      if (i.status === 'fulfilled') setIa(i.value);
    })();
    return () => { vivo = false; };
  }, []);

  const decidir = async (it: ItemFila, decisao: 'publicar' | 'remover') => {
    const ok = await decidirModeracao(it.tipo, it.id, decisao).then(() => true, () => false);
    setFeito((f) => ({...f, [it.id]: ok ? (decisao === 'publicar' ? 'Publicado' : 'Removido') : 'Não deu certo, tente de novo'}));
  };

  const pendentes = fila ? fila.filter((i) => !feito[i.id]).length : 0;
  const topo = <Topo titulo="Equipe" subtitulo="Moderação e uso da IA" aoVoltar={() => voltar('perfil')} />;
  if (erro) return <Tela topo={topo}><Estado tipo="erro" titulo="Só a equipe vê esta tela" texto="Entre com o e-mail da equipe." /></Tela>;
  return (
    <Tela topo={topo}>
      <Secao titulo={`Para revisar${fila ? ` (${pendentes})` : ''}`}>
        {!fila && <Esqueleto forma="cartao" linhas={2} rotulo="Carregando a fila" />}
        {fila?.length === 0 && <Texto tipo="legenda">Nada esperando. A checagem automática deu conta de tudo.</Texto>}
        <Lista>
          {(fila || []).map((it) => (
            <Cartao key={it.id} como="article"
              cabecalho={<CabecalhoDeCartao titulo={it.titulo} legenda={`${it.motivo || 'sem motivo'}${it.por ? ` · ${it.por === 'ia' ? 'IA' : it.por}` : ''}`} />}
              acoes={feito[it.id] ? undefined : (
                <Acoes>
                  <Botao onClick={() => void decidir(it, 'publicar')}>Publicar</Botao>
                  <Botao tipo="secundario" onClick={() => void decidir(it, 'remover')}>Remover</Botao>
                </Acoes>
              )}>
              {it.texto && <Texto>{it.texto}</Texto>}
              {feito[it.id] && <Aviso compacto anunciar tom={feito[it.id].startsWith('Não') ? 'perigo' : 'sucesso'}>{feito[it.id]}</Aviso>}
            </Cartao>
          ))}
        </Lista>
      </Secao>

      <Secao titulo="IA do app">
        {ia && <Texto tipo="legenda">{ia.ativa ? `Ligada, modelo ${ia.modelo}` : 'Desligada neste servidor: o app usa só as regras.'} Últimas 500 chamadas, sem conteúdo.</Texto>}
        {ia && Object.keys(ia.funcoes).length === 0 && <Texto tipo="legenda">Nenhuma chamada desde que o servidor ligou.</Texto>}
        {ia && Object.keys(ia.funcoes).length > 0 && (
          <Lista variante="agrupada" rotulo="Funções de IA">
            {Object.entries(ia.funcoes).map(([nome, f]) => (
              <Linha key={nome} titulo={NOME_FUNCAO[nome] || nome} texto={`${f.chamadas} chamadas · ${f.falhas} ${f.falhas === 1 ? 'falha' : 'falhas'}`}
                valor={`${(f.ms_mediana / 1000).toLocaleString('pt-BR', {maximumFractionDigits: 1})} s`}
                direita={f.falhas / f.chamadas > 0.2 ? <Etiqueta tom="perigo" tamanho="p">Falhando</Etiqueta> : undefined} />
            ))}
          </Lista>
        )}
      </Secao>
    </Tela>
  );
}
