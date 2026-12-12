/* A conversa com o guia: um painel sobre o mapa (tela cheia no celular, coluna da esquerda no computador). Baixa
   no primeiro uso (shared/milton.ts) e se registra lá; a pergunta vai ao orquestrador (/api/chat) e cada parte da
   resposta diz quem respondeu (mapa, Grupo 09 ou RUmo). */
import {createRoot} from 'react-dom/client';
import {registrarConversa} from '../../shared/milton.ts';
import {abrir, fechar, ponte} from './conversa.ts';
import {Painel} from './Painel.tsx';
import '../../app/origem.css';
import './chat.css';

createRoot(document.getElementById('assistente-raiz')!).render(<Painel />);

const perguntar = (texto: string) => { abrir({focar: false}); ponte.perguntar(String(texto || '').slice(0, 1000)); };
registrarConversa({abrir, fechar, perguntar});
// "/?pergunta=…" (de um QR code ou de outro sistema) já abre a conversa com a pergunta
const inicial = new URLSearchParams(location.search).get('pergunta');
if (inicial) perguntar(inicial);
