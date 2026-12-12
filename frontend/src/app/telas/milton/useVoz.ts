/* Escuta por voz (Web Speech API do navegador, pt-BR): o texto vai aparecendo e, no fim da fala, `aoOuvir`
   recebe a pergunta. O áudio não passa pelo nosso servidor. */
import {useEffect, useRef, useState} from 'react';

type Reconhecedor = {lang: string; interimResults: boolean; continuous: boolean; start(): void; abort(): void;
  onresult: ((e: {results: ArrayLike<ArrayLike<{transcript: string}> & {isFinal: boolean}>}) => void) | null; onerror: ((e: {error: string}) => void) | null; onend: (() => void) | null};

export function useVoz(aoOuvir: (texto: string) => void): {texto: string; erro: string} {
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState('');
  const entregar = useRef(aoOuvir);
  useEffect(() => { entregar.current = aoOuvir; });
  useEffect(() => {
    const W = window as unknown as {SpeechRecognition?: new () => Reconhecedor; webkitSpeechRecognition?: new () => Reconhecedor};
    const Classe = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Classe) { setErro('Este navegador não me deixa ouvir. Digita a pergunta que eu respondo.'); return; }
    const r = new Classe();
    let final = '';
    r.lang = 'pt-BR'; r.interimResults = true; r.continuous = false;
    r.onresult = (e) => {
      let t = '';
      for (let i = 0; i < e.results.length; i++) { t += e.results[i][0].transcript; if (e.results[i].isFinal) final = t; }
      setTexto(t);
    };
    r.onerror = (e) => setErro(e.error === 'not-allowed' ? 'Preciso da permissão do microfone pra te ouvir.' : 'Não consegui te ouvir. Tenta de novo?');
    r.onend = () => { if (final.trim()) entregar.current(final.trim()); };
    try { r.start(); } catch { setErro('Não consegui abrir o microfone.'); }
    return () => { r.onend = null; try { r.abort(); } catch { /* já parou */ } };
  }, []);
  return {texto, erro};
}
