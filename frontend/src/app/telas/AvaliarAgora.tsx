/* 11 · Avaliação em tudo (Figma 59:6473), numa meia-folha sobre o mapa: um toque nas caras do
   Milton (ruim, ok, bom), marcas e foto opcionais, "Pular" sempre. Serve para o lugar tocado no
   mapa e para os pedidos na hora certa (app/gatilhos.ts): depois da aula, do almoço e do evento.
   O "Valeu!" aparece na própria folha e ela fecha sozinha: a pessoa não sai do mapa.
   Rotas: avaliar/lugar/<prédio>/<sala><span className="sep"> </span>avaliar/aula/<prédio>/<sala><span className="sep"> </span>avaliar/almoco ·
   avaliar/evento/<id>. */
import {useEffect, useRef, useState} from 'react';
import {Botao, Chip, Milton, Rostos, type Nota3} from '../../ui/componentes.tsx';
import {Icone} from '../../ui/Icone.tsx';
import {irPara, voltar} from '../navegacao.ts';
import {NOTA_DO_ROSTO, useEnviarAvaliacao} from '../avaliar.tsx';
import {registrarPulo} from '../gatilhos.ts';
import {idDaSala, salaDaRota, type SalaAberta} from '../../shared/sala-aberta.ts';
import {tipoDoLugar} from './AvaliarLugar.tsx';
import type {AlvoTipo} from '../conta.ts';
import {ler} from '../armazem.ts';

interface Pedido {
  titulo: string; sub: string; alvo: AlvoTipo; id: string; marcas: string[];
  foto?: {titulo: string; texto: string; tela: string}; nota: string; chavePulo: string;
}

const hojeISO = () => new Date().toLocaleDateString('sv-SE', {timeZone: 'America/Sao_Paulo'});

function pedidoDe(tela: string): Pedido | null {
  const p = tela.split('/');
  // (11/12) avaliar/almoco, avaliar/jantar e avaliar/cafe: cada refeição no próprio resumo
  // (o mesmo alvo que a tela do RU lê: "<refeição>-<data>")
  const REFEICAO: Record<string, [string, string]> = {almoco: ['almoco', 'o almoço'], jantar: ['jantar', 'o jantar'], cafe: ['desjejum', 'o café']};
  if (REFEICAO[p[1]]) {
    const [rid, nome] = REFEICAO[p[1]];
    return {titulo: `Como tava ${nome}?`, sub: `RU, ${new Date().toLocaleDateString('pt-BR', {weekday: 'long'})}`, alvo: 'ru', id: `${rid}-${hojeISO()}`,
      marcas: ['Comida boa', 'Porção boa', 'Fila rápida', 'Fila grande', 'Sem sal', 'Frio'], nota: 'Leva 5 segundos, entra no resumo do RU', chavePulo: 'ru',
      foto: {titulo: 'Foto do prato?', texto: 'Mostra pra galera como veio de verdade.', tela: 'avaliar/foto-prato'}};
  }
  if (p[1] === 'disciplina' && p[2]) {
    return {titulo: 'Como tá a disciplina?', sub: `${p[2].toUpperCase()}, anônimo`, alvo: 'disciplina', id: p[2].toUpperCase(),
      marcas: ['Explica bem', 'Provas justas', 'Material bom', 'Muita lista', 'Puxada'], nota: 'Anônima e moderada; sem comentário sobre pessoas', chavePulo: `disciplina/${p[2]}`};
  }
  if (p[1] === 'evento' && p[2]) {
    const nome = ler<Record<string, string>>('fcte-eventos-nomes', {})[p[2]] || 'o evento';
    return {titulo: `Como foi ${nome}?`, sub: 'Você marcou que ia', alvo: 'evento', id: p[2],
      marcas: ['Valeu a pena', 'Bem organizado', 'Lotado', 'Atrasou', 'Indico'], nota: 'Ajuda quem decide se vai no próximo', chavePulo: `evento/${p[2]}`};
  }
  if ((p[1] === 'aula' || p[1] === 'lugar') && p.length >= 4) {
    const sala = salaDaRota(p[2], p.slice(3).join('/'))!;
    const tipo = tipoDoLugar(sala);
    const aula = p[1] === 'aula';
    const ehSala = tipo.alvo === 'sala';
    return {
      titulo: `Como ${aula ? 'tava' : 'tá'} ${/^(sala|lab)/i.test(sala.nome) ? 'a' : ''} ${sala.nome}?`.replace('  ', ' '),
      sub: aula ? `${sala.predioNome}, ${ler<{nome?: string}>('fcte-aula-acabou', {}).nome || 'sua aula'} acabou agora` : [sala.predioNome, sala.andar].filter(Boolean).join(', '),
      alvo: tipo.alvo, id: idDaSala(sala), marcas: [...tipo.positivas, ...tipo.negativas],
      foto: ehSala ? {titulo: 'Tira uma foto da sala?', texto: 'Atualiza o mapa e mostra se tem projetor e tomadas.', tela: `avaliar/foto-sala/${idDaSala(sala)}`} : undefined,
      nota: aula ? 'Pergunto no máximo 1 vez por dia' : 'Leva 5 segundos, entra no resumo', chavePulo: idDaSala(sala),
    };
  }
  return null;
}

export function AvaliarAgora({tela}: {tela: string}) {
  const pedido = pedidoDe(tela);
  const [nota, setNota] = useState<Nota3 | null>(null);
  const [marcas, setMarcas] = useState<string[]>([]);
  const [feito, setFeito] = useState<'' | 'ok' | 'local' | 'repetida' | 'prototipo' | 'aprovada_ia' | 'em_analise'>('');
  // (11/12) Comentário que a triagem segurou: a folha diz por quê, em vez de "Valeu, entrou no resumo".
  const motivo = feito === 'em_analise' ? ler<{motivo?: string | null}>('fcte-ultima-avaliacao', {}).motivo || null : null;
  const segurada = feito === 'em_analise';
  const comentario = useRef<HTMLInputElement>(null);
  const {enviar, enviando, erro, folhaLogin} = useEnviarAvaliacao(null, (r) => setFeito(r as typeof feito));
  const fechar = () => voltar('');
  useEffect(() => {
    if (!feito) return;
    if (feito !== 'repetida' && feito !== 'em_analise') void import('../confete.ts').then((m) => m.estourarConfete(innerWidth / 2, innerHeight * .62));
    const t = setTimeout(fechar, feito === 'em_analise' || feito === 'aprovada_ia' ? 5200 : 2600);
    return () => clearTimeout(t);
  }, [feito]);
  useEffect(() => { if (!pedido) fechar(); }, [pedido]);
  if (!pedido) return null;
  const pular = () => { registrarPulo(pedido.chavePulo); fechar(); };
  return (
    <div className="folha-mapa" role="dialog" aria-modal="false" aria-label={pedido.titulo}>
      <div className="folha-mapa-papel">
        <span className="folha-alca" aria-hidden="true" />
        {feito ? (
          <div className="avaliar-valeu" role="status">
            <Milton tamanho={110} humor={segurada ? 'neutro' : 'feliz'} corpo gesto={segurada ? undefined : 'comemorar'} />
            <h2 className="t-h1">{feito === 'repetida' ? 'Já anotei hoje' : segurada ? 'Segurei o comentário' : 'Valeu!'}</h2>
            <p className="t-pequeno centro">{feito === 'repetida' ? 'Amanhã dá pra contar de novo.'
              : segurada ? `A nota conta, mas a triagem da IA segurou o texto${motivo ? ` (${motivo})` : ''}. Alguém da equipe confere antes de ele aparecer.`
              : feito === 'aprovada_ia' ? 'A triagem da IA leu o comentário e liberou. Entrou no resumo.'
              : feito === 'local' ? 'Guardei no seu celular. Aparece em Suas contribuições.'
              : 'Entrou no resumo e ajuda quem passa por lá hoje.'}</p>
            {feito !== 'repetida' && <span className={`etiqueta etiqueta--${segurada ? 'alerta' : 'sucesso'}`}>{segurada ? 'Em revisão' : feito === 'aprovada_ia' ? 'Aprovado pela IA' : `+1 ${feito === 'local' ? 'contribuição' : 'no resumo'}`}</span>}
          </div>
        ) : (
          <>
            <header className="topo"><Milton tamanho={36} humor={nota === 'ruim' ? 'erro' : nota === 'bom' ? 'feliz' : 'apontando'} seguir={false} />
              <div className="topo-texto"><h2 className="t-h1">{pedido.titulo}</h2><p>{pedido.sub}</p></div>
              <button type="button" className="redondo redondo--limpo" aria-label="Fechar" onClick={fechar}><Icone nome="acoes/fechar" tamanho={20} /></button>
            </header>
            <Rostos valor={nota} aoMudar={setNota} />
            {nota && (
              <>
                <p className="t-legenda">Quer contar mais? (opcional)</p>
                <div className="chips">
                  {pedido.marcas.map((m) => <Chip key={m} className="chip-contorno" ativo={marcas.includes(m)} onClick={() => setMarcas(marcas.includes(m) ? marcas.filter((x) => x !== m) : [...marcas, m])}>{m}</Chip>)}
                </div>
                <input ref={comentario} className="campo" placeholder="Comentário (opcional)" maxLength={280} />
              </>
            )}
            {pedido.foto && (
              <button type="button" className="cartao-foto" onClick={() => irPara(pedido.foto!.tela, {substituir: true})}>
                <Icone nome="acoes/camera" tamanho={22} />
                <span><strong>{pedido.foto.titulo}</strong><small>{pedido.foto.texto}</small></span>
                <em>Abrir câmera</em>
              </button>
            )}
            {erro && <p className="t-legenda erro-envio" role="alert">{erro}</p>}
            <Botao bloco disabled={!nota || enviando}
              onClick={() => nota && void enviar({alvo_tipo: pedido.alvo, alvo_id: pedido.id, nota: NOTA_DO_ROSTO[nota], marcas, comentario: comentario.current?.value || undefined})}>
              {enviando ? 'Enviando…' : nota ? 'Enviar' : 'Toque numa cara'}</Botao>
            <p className="t-legenda centro">{pedido.nota}<span className="sep"> </span><button type="button" className="link-acao" onClick={pular}>Pular</button></p>
          </>
        )}
      </div>
      {folhaLogin}
    </div>
  );
}

export const ehAvaliarAgora = (tela: string) => /^avaliar\/(almoco|jantar|cafe|evento\/|disciplina\/|aula\/|lugar\/)/.test(tela);

export type {SalaAberta};
