/* Etiqueta (selo): estado curto ao lado de um título ("Aberto até 14h", "IA", "Novo").
   Não é clicável; filtro clicável é Chip. */
import type {ReactNode} from 'react';
import {Icone} from '../Icone/Icone.tsx';
import './Etiqueta.css';

export type TomEtiqueta = 'sutil' | 'acao' | 'sucesso' | 'alerta' | 'perigo' | 'ia' | 'contorno';

export interface EtiquetaProps {tom?: TomEtiqueta; icone?: string; tamanho?: 'p' | 'm'; className?: string; children: ReactNode}

export function classesDaEtiqueta(tom: TomEtiqueta = 'sutil', tamanho: 'p' | 'm' = 'm'): string {
  return `k-etiqueta k-etiqueta--${tom} k-etiqueta--${tamanho}`;
}

export function Etiqueta({tom = 'sutil', icone, tamanho = 'm', className = '', children}: EtiquetaProps) {
  return <span className={`${classesDaEtiqueta(tom, tamanho)} ${className}`.trim()}>{icone && <Icone nome={icone} tamanho="p" />}{children}</span>;
}
