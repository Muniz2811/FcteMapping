/* Conectado ao SIGAA (cookie de sessão com a senha cifrada, no máximo 24 h): mostra e deixa desconectar. */
import {useEffect, useState} from 'react';
import {estadoImportacaoSigaa} from '../../grade.ts';
import {sairDoSigaa} from '../../../shared/api.ts';
import {Linha} from '../../../ui/index.ts';

export function ConexaoSigaa() {
  const [conectado, setConectado] = useState(false);
  useEffect(() => { void estadoImportacaoSigaa().then((e) => setConectado(Boolean(e.ativo && e.conectado))); }, []);
  if (!conectado) return null;
  return <Linha icone="sistema/grade" titulo="Conectado ao SIGAA" texto="Toque para desconectar e apagar a senha guardada neste navegador" seta
    onClick={() => { void sairDoSigaa().then(() => setConectado(false)); }} />;
}
