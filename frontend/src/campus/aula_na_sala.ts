/* (11/12) Ficha da sala no mapa, pela consulta pública de turmas do SIGAA (campus/movimento.ts), no
   mesmo jeito da ficha do prédio (navegar.ts, mostrarMovimento):
   - uma linha com o movimento agora (com aula ou livre, e a próxima aula), que abre o painel;
   - o painel: os dias da semana, o gráfico de alunos por hora do dia escolhido (toca numa barra e
     diz a aula daquela hora, o professor e os alunos matriculados) e a grade do dia, aula a aula.
   Alunos = vagas ocupadas no SIGAA (é a matrícula, não quem foi). Turma em duas salas diz
   "entre S2 e I9" (o SIGAA não diz qual sala vale em qual dia). Sala sem turma no SIGAA: a caixa some. */
import {HORA_INI, alunosPorHora, carregarTurmas, gradeDaSala, hhmm, noSemestre, nomeCurto, nomeDaDisciplina, type AulaAgora} from './movimento.ts';

const ZONA = 'America/Sao_Paulo';
const CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const LONGO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const SETA = '<svg class="mov-seta" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', texto = '') => {
  const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e;
};
const professor = (a: AulaAgora) => (a.turma.docentes.length ? `Prof. ${a.turma.docentes.map(nomeCurto).join(', ')}` : '');

/** Uma aula da grade: horário, disciplina, e professor · alunos · outra sala. */
function itemAula(a: AulaAgora, agora: boolean): HTMLLIElement {
  const li = el('li', `sala-aula${agora ? ' sala-aula--agora' : ''}`);
  const juntas = [...a.salas, ...a.outras];
  li.append(
    el('span', 'sala-aula-hora', `${hhmm(a.ini)} – ${hhmm(a.fim)}${agora ? ' · agora' : ''}`),
    el('strong', '', nomeDaDisciplina(a.turma.nome)),
    el('small', '', [professor(a), `${a.turma.ocupadas} alunos matriculados`, juntas.length > 1 ? `entre ${juntas.join(' e ')}` : '']
      .filter(Boolean).join(' · ')),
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
    const quando = (dia: number) => (dia === hoje ? 'hoje' : dia === (hoje + 1) % 7 ? 'amanhã' : LONGO[dia]);

    // 1) a linha do movimento agora (abre o painel)
    const mov = el('section', `mov mov--${atual ? 'cheio' : 'calmo'}`);
    mov.setAttribute('aria-label', 'Movimento nesta sala');
    const linha = el('button', 'mov-linha');
    linha.type = 'button';
    linha.setAttribute('aria-controls', 'd-sala-painel');
    const txt = el('span', 'mov-txt');
    txt.append(
      el('strong', '', atual ? `Com aula agora · ${atual.turma.ocupadas} alunos` : 'Livre agora'),
      el('small', '', atual
        ? `${nomeDaDisciplina(atual.turma.nome)} até ${hhmm(atual.fim)}`
        : proxima ? `Próxima: ${quando(proxima.dia)} às ${hhmm(proxima.a.ini)}, ${nomeDaDisciplina(proxima.a.turma.nome)}` : 'Sem aulas marcadas nesta sala'),
    );
    const ponto = el('span', 'mov-ponto');
    ponto.setAttribute('aria-hidden', 'true');
    linha.append(ponto, txt);
    linha.insertAdjacentHTML('beforeend', SETA);
    mov.append(linha);

    // 2) o painel: dias, gráfico do dia e a grade do dia
    const painel = el('div', 'mov-painel sala-painel');
    painel.id = 'd-sala-painel';
    const dias = el('div', 'sala-dias');
    dias.setAttribute('role', 'tablist');
    dias.setAttribute('aria-label', 'Dia da semana');
    const titulo = el('p', 'sala-grafico-tit');
    const barras = el('div', 'lugar-mov-barras mov-barras');
    barras.setAttribute('role', 'group');
    const horas = el('div', 'lugar-mov-horas');
    horas.setAttribute('aria-hidden', 'true');
    horas.innerHTML = '<span>7h</span><span>12h</span><span>17h</span><span>22h</span>';
    const estimativa = el('p', 'mov-estimativa');
    estimativa.setAttribute('aria-live', 'polite');
    const tituloLista = el('h3', 'sala-semana-tit');
    const lista = el('ul', 'sala-aulas');
    painel.append(dias, titulo, barras, horas, estimativa, tituloLista, lista,
      el('p', 'sala-fonte', `Turmas ${d.ano}.${d.periodo} da consulta pública do SIGAA. Alunos = matriculados, não quem foi.`));
    mov.append(painel);

    let escolhido = grade.has(hoje) ? hoje : proxima?.dia ?? [...grade.keys()].sort()[0];
    const ehHoje = (dia: number) => dia === hoje && emAula;

    const escolherHora = (aulas: AulaAgora[], porHora: number[], i: number) => {
      barras.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
      const hora = HORA_INI + i, meio = hora * 60 + 20;
      const naHora = aulas.filter((a) => a.ini <= meio && a.fim > meio);
      const rotulo = ehHoje(escolhido) && hora === h ? `Agora (${hora}h)` : `Às ${hora}h`;
      estimativa.replaceChildren();
      if (!naHora.length) { estimativa.append(`${rotulo}: sala livre.`); return; }
      const a = naHora[0];
      const forte = el('strong', '', `${porHora[i]} alunos matriculados`);
      estimativa.append(`${rotulo}: ${nomeDaDisciplina(a.turma.nome)}, ${hhmm(a.ini)} – ${hhmm(a.fim)}. `, forte,
        professor(a) ? ` · ${professor(a)}` : '');
    };

    const pintar = () => {
      for (const b of dias.children) b.setAttribute('aria-selected', String(Number((b as HTMLElement).dataset.dia) === escolhido));
      const aulas = grade.get(escolhido) || [];
      const porHora = alunosPorHora(aulas), max = Math.max(1, ...porHora);
      const nome = escolhido === hoje ? 'hoje' : `na ${LONGO[escolhido]}`;
      titulo.textContent = `Alunos na sala por hora, ${nome}`;
      barras.setAttribute('aria-label', `Alunos nesta sala por hora, ${nome}`);
      barras.replaceChildren(...porHora.map((n, i) => {
        const b = el('button');
        b.type = 'button';
        if (ehHoje(escolhido) && HORA_INI + i === h) b.classList.add('agora');
        if (!n) b.classList.add('vazio');
        b.style.height = `${n ? Math.max(12, Math.round((n / max) * 100)) : 6}%`;
        b.setAttribute('aria-label', `${HORA_INI + i}h: ${n ? `${n} alunos` : 'livre'}`);
        b.addEventListener('click', () => escolherHora(aulas, porHora, i));
        return b;
      }));
      // começa na hora de agora (hoje) ou na primeira aula do dia
      const primeira = porHora.findIndex((n) => n > 0);
      escolherHora(aulas, porHora, ehHoje(escolhido) && h >= HORA_INI && porHora[h - HORA_INI] !== undefined ? h - HORA_INI : Math.max(0, primeira));
      tituloLista.textContent = `Aulas ${escolhido === hoje ? 'de hoje' : `de ${LONGO[escolhido]}`}`;
      lista.replaceChildren(...aulas.map((a) => itemAula(a, a === atual)));
      if (!aulas.length) lista.append(el('li', 'sala-aulas-vazio', 'Sem aula nesse dia.'));
      dispatchEvent(new Event('folha-conteudo-mudou'));
    };
    for (const dia of [1, 2, 3, 4, 5, 6]) {
      const b = el('button', `sala-dia${grade.has(dia) ? '' : ' sala-dia--livre'}${dia === hoje ? ' sala-dia--hoje' : ''}`);
      b.type = 'button';
      b.dataset.dia = String(dia);
      b.setAttribute('role', 'tab');
      b.append(el('span', '', CURTO[dia]), el('b', '', String(grade.get(dia)?.length || 0)));
      b.setAttribute('aria-label', `${LONGO[dia]}: ${grade.get(dia)?.length || 0} aulas`);
      b.addEventListener('click', () => { escolhido = dia; pintar(); });
      dias.append(b);
    }

    const abrir = (v: boolean) => { linha.setAttribute('aria-expanded', String(v)); painel.hidden = !v; dispatchEvent(new Event('folha-conteudo-mudou')); };
    linha.addEventListener('click', () => abrir(painel.hidden));
    caixa.append(mov);
    pintar();
    abrir(true);   // na sala, a grade é o assunto: o painel já vem aberto
    caixa.hidden = false;
  });
}
