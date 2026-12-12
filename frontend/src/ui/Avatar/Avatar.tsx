/* Avatar: quem fala ou de quem é a coisa. Foto, iniciais, ícone ou o pet guia (Milton).
   Para o pet animado grande use <Milton>; o Avatar é o rostinho redondo de lista, chat e cartão. */
import {Icone} from '../Icone/Icone.tsx';
import {Milton} from '../Milton/Milton.tsx';
import './Avatar.css';

export interface AvatarProps {
  foto?: string;
  iniciais?: string;
  icone?: string;
  /** O pet guia (ícone com capelo da IA). */
  pet?: boolean;
  tamanho?: number;
  rotulo?: string;
  /** sutil: fundo suave (lista, chat); acao: na cor da aba, letra grande (o topo do Perfil). */
  tom?: 'sutil' | 'acao';
  className?: string;
}

export function Avatar({foto, iniciais, icone, pet = false, tamanho = 32, rotulo = '', tom = 'sutil', className = ''}: AvatarProps) {
  const estilo = {width: tamanho, height: tamanho};
  const aria = rotulo ? {role: 'img', 'aria-label': rotulo} : {'aria-hidden': true as const};
  if (pet) return <span className={`k-avatar k-avatar--pet ${className}`} style={estilo} {...aria}><Milton tamanho={tamanho} seguir={false} ia /></span>;
  if (foto) return <img className={`k-avatar ${className}`} style={estilo} src={foto} alt={rotulo} />;
  return (
    <span className={`k-avatar k-avatar--fundo k-avatar--${tom} ${className}`} style={estilo} {...aria}>
      {icone ? <Icone nome={icone} tamanho={Math.round(tamanho * .6)} /> : (iniciais || '?').slice(0, 2).toUpperCase()}
    </span>
  );
}
