/* Barra de abas (28/11, pedido do usuário): uma pílula flutuante na largura toda, ícone e
   nome, a aba ativa num fundo na cor dela. Mapa · RU · Milton · Eventos · Perfil.
   O Milton é uma aba como as outras (07/12): tocar abre a conversa; tocar de novo, ou em outra
   aba, fecha. */
import {useGuia} from '../pets/usarGuia.ts';
import {irPara, type Aba} from './navegacao.ts';
import {Icone, Toque} from '../ui/index.ts';
import {abrirConversa, fecharConversa} from '../shared/milton.ts';

const ABAS: {id: Aba; rotulo: string; tela: string}[] = [
  {id: 'mapa', rotulo: 'Mapa', tela: ''},
  {id: 'ru', rotulo: 'RU', tela: 'ru'},
  {id: 'milton', rotulo: 'Milton', tela: ''},
  {id: 'eventos', rotulo: 'Eventos', tela: 'eventos'},
  {id: 'perfil', rotulo: 'Perfil', tela: 'perfil'},
];

const COR: Record<string, string> = {mapa: 'var(--aba-mapa)', ru: 'var(--aba-ru)', milton: 'var(--aba-milton)', eventos: 'var(--aba-eventos)', perfil: 'var(--aba-perfil)'};

export function BarraAbas({aba, conversa}: {aba: Aba; conversa: boolean}) {
  const i = ABAS.findIndex((a) => a.id === aba);
  const g = useGuia();   // a aba do chat é o pet escolhido (Milton, Capitu, Lobato...)
  return (
    <nav className="barra-abas barra-abas--cinco" aria-label="Seções do app">
      {/* o fundo da aba ativa é um só e desliza até a aba tocada (movimento.css) */}
      <i className="aba-indicador" data-i={i} aria-hidden="true" style={{'--i': Math.max(0, i), '--cor-aba': COR[aba] || COR.mapa} as React.CSSProperties} />
      {ABAS.map((a) => {
        const ativa = a.id === aba;
        const ir = () => {
          if (a.id === 'milton') { if (conversa) fecharConversa(); else abrirConversa(); return; }
          // Com a conversa aberta, qualquer aba fecha a conversa.
          if (conversa) fecharConversa();
          // Mapa: tocar de novo fecha o que estiver aberto na folha.
          else if (ativa && a.id === 'mapa') { document.getElementById('detalhe-fechar')?.click(); return; }
          // saindo da conversa (?tela=ia) para outra aba, a aba toma o lugar dela no histórico
          irPara(a.tela, {substituir: conversa});
        };
        return (
          <Toque key={a.id} className={`aba aba-${a.id} ${ativa ? 'ativa' : ''}`}
            aria-current={ativa ? 'page' : undefined} aria-expanded={a.id === 'milton' ? conversa : undefined} onClick={ir}>
            {/* (12/12, Kampi) a aba do Milton é a faísca da logo; o pet escolhido continua na conversa */}
            {/* o mapa usa o azul do módulo (--aba-mapa), o mesmo dos botões; o desenho só dá a forma */}
            <Icone nome={`abas/${a.id}-${ativa || (a.id === 'milton' && conversa) ? 'ativo' : 'inativo'}`} tamanho={26} tinta={a.id === 'mapa'} className={a.id === 'mapa' ? 'aba-icone-mapa' : undefined} />
            <span>{a.id === 'milton' ? g.nome : a.rotulo}</span>
          </Toque>
        );
      })}
    </nav>
  );
}
