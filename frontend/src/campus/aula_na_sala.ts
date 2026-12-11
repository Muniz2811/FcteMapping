/* (11/12) Ficha da sala no mapa, pela consulta pública de turmas do SIGAA (campus/movimento.ts):
   1) movimento: com aula ou livre agora, alunos por hora no dia e a próxima aula (mesmo em outro dia);
   2) aulas na semana: a grade da sala dia a dia, com horário, disciplina, professor e alunos.
   Turma em duas salas diz "entre S2 e I9" (o SIGAA não diz qual sala vale em qual dia).
   Sala sem turma no SIGAA: a caixa some. */
import {HORA_INI, alunosPorHora, carregarTurmas, gradeDaSala, hhmm, noSemestre, nomeCurto, nomeDaDisciplina, type AulaAgora} from './movimento.ts';

const ZONA = 'America/Sao_Paulo';
const CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const LONGO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', texto = '') => {
  const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e;
};

/** Uma aula da grade: horário em cima, disciplina, e professor · alunos · outra sala. */
function itemAula(a: AulaAgora, agora: boolean): HTMLLIElement {
  const li = el('li', `sala-aula${agora ? ' sala-aula--agora' : ''}`);
  const juntas = [...a.salas, ...a.outras];
  li.append(
    el('span', 'sala-aula-hora', `${hhmm(a.ini)} – ${hhmm(a.fim)}${agora ? ' · agora' : ''}`),
    el('strong', '', nomeDaDisciplina(a.turma.nome)),
    el('small', '', [
      a.turma.docentes.length ? `Prof. ${a.turma.docentes.map(nomeCurto).join(', ')}` : '',
      `${a.turma.ocupadas} alunos`,
      juntas.length > 1 ? `entre ${juntas.join(' e ')}` : '',
    ].filter(Boolean).join(' · ')),
  );
  return li;
}

export function mostrarAulaNaSala(predio: string, sala: string): void {
  const caixa = document.getElementById('d-lugar');
  if (!caixa) return;
  caixa.hidden = true;
  caixa.replaceChildren();
  const chave = `${predio}/${sala}`;
  caixa.dataset.sala = chave;
  const agoraD = new Date();
  const data = agoraD.toLocaleDateString('sv-SE', {timeZone: ZONA});
  const [h, m] = agoraD.toLocaleTimeString('pt-BR', {timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false}).split(':').map(Number);
  const minuto = h * 60 + m;
  const hoje = new Date(`${data}T12:00:00`).getDay();

  void carregarTurmas().then((d) => {
    if (!d || caixa.dataset.sala !== chave) return;
    const grade = gradeDaSala(d, predio, sala);
    if (!grade.size) return;
    const emAula = noSemestre(data);
    const doDia = emAula ? grade.get(hoje) || [] : [];
    const atual = doDia.find((a) => a.ini <= minuto && a.fim > minuto) || null;

    // próxima aula: ainda hoje, ou o próximo dia da semana com aula
    let proxima: {a: AulaAgora; dia: number} | null = null;
    for (let i = 0; i < 7 && !proxima; i++) {
      const dia = (hoje + i) % 7;
      const a = (grade.get(dia) || []).find((x) => i > 0 || x.ini >= (atual ? atual.fim : minuto));
      if (a) proxima = {a, dia};
    }

    // 1) movimento
    const mov = el('section', `lugar-mov lugar-mov--${atual ? 'cheio' : 'calmo'}`);
    mov.setAttribute('aria-label', 'Movimento nesta sala');
    const cab = el('div', 'lugar-mov-cab');
    cab.append(el('span', 'lugar-mov-ponto'), el('strong', '', atual ? `Com aula agora · ${atual.turma.ocupadas} alunos` : 'Livre agora'), el('small', '', 'SIGAA'));
    cab.firstElementChild!.setAttribute('aria-hidden', 'true');
    mov.append(cab);
    const frase = atual
      ? `${nomeDaDisciplina(atual.turma.nome)} até ${hhmm(atual.fim)}.`
      : proxima
        ? `Próxima aula ${proxima.dia === hoje ? 'hoje' : proxima.dia === (hoje + 1) % 7 ? 'amanhã' : `na ${LONGO[proxima.dia]}`} às ${hhmm(proxima.a.ini)}: ${nomeDaDisciplina(proxima.a.turma.nome)}.`
        : 'Sem aulas marcadas nesta sala.';
    mov.append(el('p', 'lugar-mov-txt', frase));
    if (doDia.length) {
      const porHora = alunosPorHora(doDia), max = Math.max(1, ...porHora);
      const barras = el('div', 'lugar-mov-barras');
      barras.setAttribute('role', 'img');
      barras.setAttribute('aria-label', `Alunos nesta sala por hora hoje; o máximo é ${max}`);
      barras.innerHTML = porHora.map((n, i) => `<i class="${HORA_INI + i === h ? 'agora' : ''}${n ? '' : ' vazio'}" style="height:${n ? Math.max(10, Math.round((n / max) * 100)) : 6}%"></i>`).join('');
      const horas = el('div', 'lugar-mov-horas');
      horas.setAttribute('aria-hidden', 'true');
      horas.innerHTML = '<span>7h</span><span>12h</span><span>17h</span><span>22h</span>';
      mov.append(barras, horas);
    }
    caixa.append(mov);

    // 2) aulas na semana
    const sem = el('section', 'sala-semana');
    sem.setAttribute('aria-label', 'Aulas nesta sala na semana');
    sem.append(el('h3', 'sala-semana-tit', 'Aulas na semana'));
    const dias = el('div', 'sala-dias');
    dias.setAttribute('role', 'tablist');
    const lista = el('ul', 'sala-aulas');
    const comAula = [1, 2, 3, 4, 5, 6];
    let escolhido = grade.has(hoje) ? hoje : proxima?.dia ?? [...grade.keys()].sort()[0];
    const pintar = () => {
      for (const b of dias.children) b.setAttribute('aria-selected', String(Number((b as HTMLElement).dataset.dia) === escolhido));
      lista.replaceChildren(...(grade.get(escolhido) || []).map((a) => itemAula(a, a === atual)));
      if (!grade.get(escolhido)?.length) lista.append(el('li', 'sala-aulas-vazio', 'Sem aula nesse dia.'));
      dispatchEvent(new Event('folha-conteudo-mudou'));
    };
    for (const dia of comAula) {
      const b = el('button', `sala-dia${grade.has(dia) ? '' : ' sala-dia--livre'}${dia === hoje ? ' sala-dia--hoje' : ''}`);
      b.type = 'button';
      b.dataset.dia = String(dia);
      b.setAttribute('role', 'tab');
      b.append(el('span', '', CURTO[dia]), el('b', '', String(grade.get(dia)?.length || 0)));
      b.setAttribute('aria-label', `${LONGO[dia]}: ${grade.get(dia)?.length || 0} aulas`);
      b.addEventListener('click', () => { escolhido = dia; pintar(); });
      dias.append(b);
    }
    sem.append(dias, lista, el('p', 'sala-fonte', `Turmas ${d.ano}.${d.periodo} da consulta pública do SIGAA; alunos = vagas ocupadas.`));
    caixa.append(sem);
    pintar();
    caixa.hidden = false;
    dispatchEvent(new Event('folha-conteudo-mudou'));
  });
}
