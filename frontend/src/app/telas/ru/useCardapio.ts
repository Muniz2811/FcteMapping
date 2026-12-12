/* Cardápio de uma refeição: GET /api/ru/cardapio (backend/ru.py, RUmo). Fica salvo no aparelho:
   sem internet, a tela usa o último que veio. ?exemplo=1 usa o cardápio de demonstração do servidor. */
import {useEffect, useState} from 'react';
import {itensValidos, type Item} from '../../../ru/prato.ts';
import {CHAVES, gravar, ler} from '../../../shared/armazem.ts';
import {cardapio, type ErroDeApi} from '../../../shared/api.ts';
import {dataISO} from '../../../shared/tempo.ts';

export interface Refeicao {id: string; nome: string; inicio: string; fim: string}
export interface Cardapio {
  data: string; dia_semana: string; refeicao: Refeicao; refeicoes: Refeicao[];
  situacao: {estado: string; texto: string; minutos: number | null};
  cardapio: {itens: Item[]; fontes: {titulo?: string; orgao?: string}[]; indisponivel: boolean; aviso?: string; texto: string};
  links?: {mapa: string; rota: string; milton: string};
}

export function useCardapio(refeicao: string | null) {
  const [estado, setEstado] = useState<{dados: Cardapio | null; erro: string; carregando: boolean}>({dados: null, erro: '', carregando: true});
  useEffect(() => {
    let vivo = true;
    setEstado((e) => ({...e, carregando: true, erro: ''}));
    const simular = new URLSearchParams(location.search).get('exemplo') === '1' ? 'true' : undefined;
    cardapio<Cardapio>({refeicao, simular})
      .then((d) => {
        if (!vivo) return;
        setEstado({dados: d, carregando: false, erro: ''});
        gravar(CHAVES.ruCache, {...(ler<Record<string, unknown>>(CHAVES.ruCache, {}) || {}), [refeicao || '']: d, salvoEm: Date.now()});
      })
      .catch((e: ErroDeApi) => {
        if (!vivo) return;
        if (!e.offline) { setEstado({dados: null, carregando: false, erro: e.status === 429 ? 'Muitas consultas seguidas. Espere uns segundos.' : 'Não consegui carregar o cardápio.'}); return; }
        const salvo = ler<Record<string, unknown> | null>(CHAVES.ruCache, null)?.[refeicao || ''] as Cardapio | undefined;
        setEstado(salvo ? {dados: salvo, carregando: false, erro: ''} : {dados: null, carregando: false, erro: 'Sem conexão com o servidor.'});
      });
    return () => { vivo = false; };
  }, [refeicao]);
  return estado;
}

/** Os itens válidos do cardápio. */
export const itensDe = (d: Cardapio | null): Item[] => itensValidos(d?.cardapio.itens);

/** "Hoje: sáb, 12" ou, com o RU fechado hoje, "Próximo: seg, 14" (sem parecer o de hoje). */
export function diaCurto(d: Cardapio): string {
  const [a, m, dia] = d.data.split('-').map(Number);
  const nome = new Date(Date.UTC(a, m - 1, dia, 12)).toLocaleDateString('pt-BR', {weekday: 'short', timeZone: 'UTC'}).replace('.', '');
  return `${d.data === dataISO() ? 'Hoje' : 'Próximo'}: ${nome}, ${dia}`;
}
