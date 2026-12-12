/* Busca de endereço para "Como você chega": pelo Google Maps (backend/trajeto.py) ou, sem ele no servidor,
   pela lista de bairros. O endereço só sai do aparelho para o Google, e só quando a pessoa digita. */
import {useEffect, useRef, useState} from 'react';
import {enderecos, type ErroDeApi} from '../../../../shared/api.ts';
import {semAcento} from '../../../../shared/texto.ts';
import {BAIRROS, type Casa, type LugarCasa} from '../../../casa.ts';

const novaSessao = () => crypto.randomUUID?.() || String(Math.random()).slice(2);

/** "Setor Leste, Gama - DF" -> "Gama" (o bairro para os textos do app). */
const bairroDe = (l: LugarCasa) => {
  const partes = l.regiao.split(/,| - /).map((x) => x.trim()).filter(Boolean);
  return partes.find((p) => !/^(brasília|df|go|brasil)$/i.test(p)) || l.nome;
};

export function useEndereco(c: Casa, mudar: (parte: Partial<Casa>) => void) {
  const [texto, setTexto] = useState(c.lugar ? `${c.lugar.nome}, ${c.lugar.regiao}` : c.bairro);
  const [achados, setAchados] = useState<LugarCasa[]>([]);
  const [semGoogle, setSemGoogle] = useState(false);
  const sessao = useRef(novaSessao());
  // só busca depois que a pessoa digita (ao abrir a tela, o endereço guardado não abre a lista)
  const digitou = useRef(false);
  useEffect(() => {
    const q = texto.trim();
    if (!digitou.current) return;
    if (semGoogle) {
      setAchados(q.length < 2 ? [] : BAIRROS.filter((b) => semAcento(b).includes(semAcento(q)) && b !== q).slice(0, 5).map((b) => ({id: b, nome: b, regiao: ''})));
      return;
    }
    if (q.length < 3) { setAchados([]); return; }
    let vivo = true;
    const t = setTimeout(() => {
      enderecos<LugarCasa>(q, sessao.current).then((d) => { if (vivo) setAchados(d.sugestoes); }, (e: ErroDeApi) => { if (vivo && e.status === 503) setSemGoogle(true); });
    }, 350);
    return () => { vivo = false; clearTimeout(t); };
  }, [texto, semGoogle]);

  const recalcular = {ida: undefined, volta: undefined, fonte: undefined};
  return {
    texto, achados, semGoogle, faltaGoogle: () => setSemGoogle(true),
    digitar(v: string) {
      digitou.current = true;
      setTexto(v);
      if (semGoogle) mudar({bairro: v, lugar: null});
      else if (c.lugar) mudar({lugar: null, ...recalcular});
    },
    escolher(id: string) {
      const l = achados.find((x) => x.id === id);
      if (!l) return;
      digitou.current = false;
      setAchados([]);
      if (semGoogle) { setTexto(l.nome); mudar({bairro: l.nome, lugar: null}); return; }
      setTexto(`${l.nome}, ${l.regiao}`);
      sessao.current = novaSessao();
      mudar({lugar: l, bairro: bairroDe(l), ...recalcular});
    },
    limpar() { digitou.current = false; setTexto(''); setAchados([]); },
  };
}
