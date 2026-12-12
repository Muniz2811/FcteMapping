/* Formulário: campos rotulados, um erro geral no alto (anunciado) e as ações no pé. */
import type {FormEvent, ReactNode} from 'react';
import {Aviso} from '../Aviso/Aviso.tsx';
import './Formulario.css';

export interface FormularioProps {
  aoEnviar: () => void;
  /** Erro que não é de um campo só ("Sem conexão"). */
  erro?: ReactNode;
  /** Uma fileira Acoes (o botão de enviar é type="submit"). */
  acoes: ReactNode;
  rotulo?: string;
  /** Para um botão de enviar fora do formulário (no pé da tela): `<Botao type="submit" form={id}>`. */
  id?: string;
  className?: string;
  children: ReactNode;
}

export function Formulario({aoEnviar, erro, acoes, rotulo, id, className = '', children}: FormularioProps) {
  const enviar = (e: FormEvent) => { e.preventDefault(); aoEnviar(); };
  return (
    <form id={id} className={`k-formulario ${className}`.trim()} onSubmit={enviar} aria-label={rotulo} noValidate>
      {erro && <Aviso tom="perigo" anunciar>{erro}</Aviso>}
      {children}
      {acoes}
    </form>
  );
}
