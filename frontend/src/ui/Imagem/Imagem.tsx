/* Imagem com proporção fixa (não pula o layout ao carregar) e um vazio no lugar quando não há foto. */
import type {ReactNode} from 'react';
import {Icone} from '../Icone/Icone.tsx';
import './Imagem.css';

export interface ImagemProps {
  src?: string | null;
  alt?: string;
  proporcao?: '1/1' | '4/3' | '3/2' | '16/9' | '3/4';
  cantos?: 'interno' | 'cartao' | 'nenhum';
  /** O que aparece sem foto (padrão: ícone de câmera). */
  vazio?: ReactNode;
  className?: string;
}

export function Imagem({src, alt = '', proporcao = '4/3', cantos = 'interno', vazio, className = ''}: ImagemProps) {
  const classes = `k-imagem k-imagem--${cantos} ${className}`.trim();
  if (!src) return <div className={`${classes} k-imagem--vazia`} style={{aspectRatio: proporcao}}>{vazio ?? <Icone nome="acoes/camera" tamanho="g" />}</div>;
  return <img className={classes} style={{aspectRatio: proporcao}} src={src} alt={alt} loading="lazy" decoding="async" />;
}
