/* Foto da bandeja do RU: a IA diz quais itens do cardápio de hoje vieram e o tamanho da porção, e isso vira
   sugestão de marcas (POST /api/ru/bandeja). Vai com rostos borrados e não fica guardada. */
import {useEffect, useState} from 'react';
import {fotoLocal, lerBandeja, textoDoErro} from '../../../shared/api.ts';
import {useConta} from '../../conta.ts';
import {MODO_DEMO} from '../../demo.ts';

/* Foto tirada antes de a folha abrir (câmera da busca do mapa, telas/mapa). */
let esperando = '';
export function definirFotoDaBandeja(url: string): void { esperando = url; }

export function useBandeja(ligada: boolean, aoSugerir: (marcas: string[]) => void) {
  const {usuario} = useConta();
  const [texto, setTexto] = useState('');
  const [lendo, setLendo] = useState(false);
  const ler = async (foto: Blob) => {
    if (!usuario && !MODO_DEMO) { setTexto('Entre com Google no Perfil para eu olhar a foto: a leitura usa a sua conta.'); return; }
    setLendo(true); setTexto('Olhando a bandeja…');
    try {
      const d = await lerBandeja(foto);
      aoSugerir(d.marcas_sugeridas);
      const faltou = d.faltou.length ? ` Não vi: ${d.faltou.join(', ')}.` : '';
      setTexto(d.itens.length ? `Vi na bandeja: ${d.itens.join(', ')}.${faltou} (IA, pode errar)` : 'Não reconheci itens do cardápio de hoje nessa foto.');
    } catch (e) { setTexto(textoDoErro(e, 'Não consegui olhar a foto agora.')); }
    finally { setLendo(false); }
  };
  useEffect(() => {
    if (!ligada || !esperando) return;
    const url = esperando;
    esperando = '';
    void fotoLocal(url).then(ler).finally(() => URL.revokeObjectURL(url));
  }, [ligada]);   // eslint-disable-line react-hooks/exhaustive-deps
  return {texto, lendo, ler};
}
