/* Uma pergunta do guia com as respostas em pé, uma por linha, cada uma com a sua legenda ("Almoço" / "11:00 às
   14:30"). Uma escolha: o toque na linha já responde. Várias (`multipla`): cada linha tem a caixa de marcar e o
   botão "Ver" manda as marcadas juntas. Serve ao grupo do RU, à refeição e ao curso. */
import {useState, type ReactNode} from 'react';
import {Acoes, Botao, Linha, Lista, Marcador, Texto} from '../../ui/index.ts';

export interface Opcao {chave: string; titulo: ReactNode; legenda?: ReactNode}

export interface OpcoesProps {
  pergunta: ReactNode;
  opcoes: Opcao[];
  /** Uma escolha: a chave tocada. */
  aoEscolher?: (chave: string) => void;
  /** Várias: as chaves marcadas, na ordem das opções. */
  aoConfirmar?: (chaves: string[]) => void;
  multipla?: boolean;
  /** Texto do botão das várias. */
  confirmar?: string;
}

export function Opcoes({pergunta, opcoes, aoEscolher, aoConfirmar, multipla = false, confirmar = 'Ver'}: OpcoesProps) {
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const rotulo = typeof pergunta === 'string' ? pergunta : 'Escolha uma opção';
  const alternar = (chave: string, sim: boolean) => setMarcadas((m) => (sim ? [...m, chave] : m.filter((c) => c !== chave)));
  return (
    <>
      <Texto tipo="corpo-forte">{pergunta}</Texto>
      <Lista variante="agrupada" rotulo={rotulo}>
        {opcoes.map((o) => (multipla
          ? <Linha key={o.chave} rotulo titulo={o.titulo} texto={o.legenda}
            direita={<Marcador marcado={marcadas.includes(o.chave)} aoMudar={(sim) => alternar(o.chave, sim)} ariaLabel={typeof o.titulo === 'string' ? o.titulo : o.chave} />} />
          : <Linha key={o.chave} titulo={o.titulo} texto={o.legenda} seta onClick={() => aoEscolher?.(o.chave)} />))}
      </Lista>
      {multipla && (
        <Acoes>
          <Botao tamanho="sm" disabled={!marcadas.length} onClick={() => aoConfirmar?.(opcoes.map((o) => o.chave).filter((c) => marcadas.includes(c)))}>
            {marcadas.length > 1 ? `${confirmar} as ${marcadas.length}` : confirmar}
          </Botao>
        </Acoes>
      )}
    </>
  );
}
