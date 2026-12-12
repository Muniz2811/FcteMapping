/* Uma chave do armazém como estado do React: relê quando outra tela ou outra aba grava a mesma. */
import {useCallback, useEffect, useState} from 'react';
import {gravar, ler} from '../shared/armazem.ts';
import {ouvir} from '../shared/eventos.ts';

export function useGuardado<T>(chave: string, padrao: T): [T, (v: T) => void] {
  const [valor, setValor] = useState<T>(() => ler(chave, padrao));
  const mudar = useCallback((v: T) => { gravar(chave, v); setValor(v); }, [chave]);
  useEffect(() => {
    const reler = () => setValor(ler(chave, padrao));
    const parar = ouvir('fcte-preferencia', (k) => { if (k === chave) reler(); });
    const outraAba = (e: StorageEvent) => { if (e.key === chave) reler(); };
    addEventListener('storage', outraAba);
    return () => { parar(); removeEventListener('storage', outraAba); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  return [valor, mudar];
}
