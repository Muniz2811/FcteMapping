// Leaflet antes dos estilos do app: as regras da coleta sobrescrevem as dele, como antes.
import 'leaflet/dist/leaflet.css';
import '../styles/tokens/index.css';
import '../styles/base.css';
import '../styles/style.css';
import {exigirLogin} from '../shared/login.ts';

// A coleta é feita com a conta Google: cada envio fica ligado a quem enviou (editar e apagar
// são só de quem enviou ou da equipe). Sem sessão, a página mostra "Entrar com Google".
if (await exigirLogin('A coleta é feita com sua conta Google. Assim só você (e a equipe) pode editar ou apagar o que enviou.')) {
  await import('./app.ts');
}
