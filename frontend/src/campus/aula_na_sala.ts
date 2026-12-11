/* (11/12) Ficha da sala no mapa: a aula de agora e a próxima, pela consulta pública de turmas do
   SIGAA (campus/movimento.ts): disciplina, professor e quantos alunos. Turma em duas salas diz
   "84 alunos, entre S2 e I9" (o SIGAA não diz qual sala vale em qual dia). Sala sem turma: nada. */
import {carregarTurmas, hhmm, movimentoDaSala, nomeCurto, nomeDaDisciplina, type AulaAgora} from './movimento.ts';

const ZONA = 'America/Sao_Paulo';

function linha(rotulo: string, a: AulaAgora): HTMLElement {
  const li = document.createElement('li');
  li.innerHTML = '<span class="lugar-aula-rot"></span><strong></strong><small></small>';
  const juntas = [...a.salas, ...a.outras];
  li.querySelector('.lugar-aula-rot')!.textContent = rotulo;
  li.querySelector('strong')!.textContent = nomeDaDisciplina(a.turma.nome);
  li.querySelector('small')!.textContent = [
    `${hhmm(a.ini)} às ${hhmm(a.fim)}`,
    a.turma.docentes.length ? `Prof. ${a.turma.docentes.map(nomeCurto).join(', ')}` : '',
    `${a.turma.ocupadas} alunos${juntas.length > 1 ? `, entre ${juntas.join(' e ')}` : ''}`,
  ].filter(Boolean).join(' · ');
  return li;
}

/** Preenche a caixa #d-lugar da ficha da sala; some quando a sala não tem turma no SIGAA. */
export function mostrarAulaNaSala(predio: string, sala: string): void {
  const caixa = document.getElementById('d-lugar');
  if (!caixa) return;
  caixa.hidden = true;
  caixa.replaceChildren();
  const agora = new Date();
  const data = agora.toLocaleDateString('sv-SE', {timeZone: ZONA});
  const [h, m] = agora.toLocaleTimeString('pt-BR', {timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false}).split(':').map(Number);
  const chave = `${predio}/${sala}`;
  caixa.dataset.sala = chave;
  void carregarTurmas().then((d) => {
    const mov = d ? movimentoDaSala(d, predio, sala, data, h * 60 + m) : null;
    if (!mov || caixa.dataset.sala !== chave || (!mov.agora && !mov.proxima)) return;
    const sec = document.createElement('section');
    sec.className = `lugar-mov lugar-mov--${mov.agora ? 'cheio' : 'calmo'}`;
    sec.setAttribute('aria-label', 'Aulas nesta sala');
    sec.innerHTML = '<div class="lugar-mov-cab"><span class="lugar-mov-ponto" aria-hidden="true"></span><strong></strong><small>SIGAA</small></div><ul class="lugar-aulas"></ul>';
    sec.querySelector('strong')!.textContent = mov.agora ? `Com aula agora, ${mov.agora.turma.ocupadas} alunos` : 'Livre agora';
    const ul = sec.querySelector('ul')!;
    if (mov.agora) ul.append(linha('Agora', mov.agora));
    if (mov.proxima) ul.append(linha('Depois', mov.proxima));
    caixa.append(sec);
    caixa.hidden = false;
    dispatchEvent(new Event('folha-conteudo-mudou'));
  });
}
