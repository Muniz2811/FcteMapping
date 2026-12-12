/* (11/12) Ficha da sala no mapa, simples (pedido): os dias da semana, o movimento do dia escolhido
   (alunos por hora, pelas turmas do SIGAA em campus/movimento.ts) e o que tem na sala nesse dia,
   nos mesmos cartões da "Minha semana" (AgendaDia.tsx): as aulas, com professor e matriculados, e
   os eventos marcados nesta sala. Alunos = vagas ocupadas no SIGAA (é a matrícula, não quem foi).
   Sala sem turma e sem evento: a caixa some. */
import {HORA_INI, alunosPorHora, carregarTurmas, gradeDaSala, hhmm, noSemestre, nomeCurto, nomeDaDisciplina, type AulaAgora} from './movimento.ts';
import {urlFigma} from '../ui/figma-urls.ts';

const ZONA = 'America/Sao_Paulo';
const CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const LONGO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

interface EventoNaSala {titulo: string; ini: number; fim: number | null; data: string}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', texto = '') => {
  const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e;
};
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const minutoEm = (iso: string) => {
  const [h, m] = new Date(iso).toLocaleTimeString('pt-BR', {timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false}).split(':').map(Number);
  return h * 60 + m;
};

/** Um cartão no jeito da "Minha semana": horário e etiqueta em cima, título e uma linha embaixo. */
function cartao(tipo: 'aula' | 'evento', quando: string, titulo: string, sub: string, agora = false): HTMLLIElement {
  const li = el('li', 'ag-item');
  const c = el('div', `ag-cartao ag-c--${tipo}${agora ? ' sala-agora' : ''}`);
  const ico = el('span', 'ag-ico ag-ico--cor');
  ico.setAttribute('aria-hidden', 'true');
  ico.style.setProperty('--ic', `url("${urlFigma(tipo === 'aula' ? 'glifos/aula' : 'glifos/evento')}")`);
  const corpo = el('span', 'ag-corpo');
  const topo = el('span', 'ag-topo');
  topo.append(el('span', 'ag-hora', quando), el('span', 'ag-etiqueta', agora ? 'Agora' : tipo === 'aula' ? 'Aula' : 'Evento'));
  corpo.append(topo, el('strong', '', titulo));
  if (sub) corpo.append(el('small', '', sub));
  c.append(ico, corpo);
  li.append(c);
  return li;
}

/** Eventos desta sala nos próximos 7 dias, pelo local ("UAC, Auditório"). */
async function eventosDaSala(nomes: string[], predio: string): Promise<EventoNaSala[]> {
  try {
    const {listarEventos} = await import('../app/conta.ts');
    const chaves = nomes.map(norm).filter((n) => n.length >= 2);
    const hoje = new Date().toLocaleDateString('sv-SE', {timeZone: ZONA});
    const limite = new Date(Date.now() + 7 * 864e5).toLocaleDateString('sv-SE', {timeZone: ZONA});
    return (await listarEventos())
      .filter((e) => {
        const local = norm(e.local || '');
        const partes = local.split(/[,·–-]/).map((p) => p.trim());
        return local.includes(norm(predio)) && partes.some((p) => chaves.includes(p));
      })
      .map((e) => ({titulo: e.titulo, ini: minutoEm(e.inicio), fim: e.fim ? minutoEm(e.fim) : null,
        data: new Date(e.inicio).toLocaleDateString('sv-SE', {timeZone: ZONA})}))
      .filter((e) => e.data >= hoje && e.data <= limite);
  } catch {
    return [];
  }
}

export function mostrarAulaNaSala(predio: string, sala: string, nomeSala = ''): void {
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

  void carregarTurmas().then(async (d) => {
    if (!d || caixa.dataset.sala !== chave) return;
    const grade = gradeDaSala(d, predio, sala);
    const nomes = [...new Set([sala, nomeSala, ...[...grade.values()].flat().flatMap((a) => a.salas)].filter(Boolean))];
    const eventos = await eventosDaSala(nomes, predio);
    if (caixa.dataset.sala !== chave || (!grade.size && !eventos.length)) return;
    const emAula = noSemestre(data);
    const atual = emAula ? (grade.get(hoje) || []).find((a) => a.ini <= minuto && a.fim > minuto) || null : null;
    // data de cada dia da semana nos próximos 7 dias (hoje conta), para casar os eventos
    const dataDoDia = (dia: number) => new Date(Date.now() + ((dia - hoje + 7) % 7) * 864e5).toLocaleDateString('sv-SE', {timeZone: ZONA});
    const eventosDoDia = (dia: number) => eventos.filter((e) => e.data === dataDoDia(dia)).sort((a, b) => a.ini - b.ini);

    const card = el('section', 'sala-card');
    card.setAttribute('aria-label', 'Movimento e aulas nesta sala');

    // uma linha só: livre ou com aula agora
    const status = el('p', `sala-status sala-status--${atual ? 'cheio' : 'calmo'}`);
    status.append(el('span', 'mov-ponto'), el('strong', '', atual ? `Com aula agora, até ${hhmm(atual.fim)}` : 'Livre agora'));
    status.firstElementChild!.setAttribute('aria-hidden', 'true');

    const dias = el('div', 'sala-dias');
    dias.setAttribute('role', 'tablist');
    dias.setAttribute('aria-label', 'Dia da semana');
    const barras = el('div', 'lugar-mov-barras sala-barras');
    barras.setAttribute('role', 'img');
    const horas = el('div', 'lugar-mov-horas');
    horas.setAttribute('aria-hidden', 'true');
    horas.innerHTML = '<span>7h</span><span>12h</span><span>17h</span><span>22h</span>';
    const lista = el('ul', 'ag-linha sala-lista');
    card.append(status, dias, barras, horas, lista);

    let escolhido = grade.has(hoje) || eventosDoDia(hoje).length ? hoje : [1, 2, 3, 4, 5, 6].find((x) => grade.has(x) || eventosDoDia(x).length) ?? 1;
    const pintar = () => {
      for (const b of dias.children) b.setAttribute('aria-selected', String(Number((b as HTMLElement).dataset.dia) === escolhido));
      const aulas = grade.get(escolhido) || [];
      const porHora = alunosPorHora(aulas), max = Math.max(1, ...porHora);
      const ehHoje = escolhido === hoje && emAula;
      barras.setAttribute('aria-label', `Alunos nesta sala por hora, ${escolhido === hoje ? 'hoje' : `na ${LONGO[escolhido]}`}; no máximo ${max}`);
      barras.innerHTML = porHora.map((n, i) => `<i class="${ehHoje && HORA_INI + i === h ? 'agora' : ''}${n ? '' : ' vazio'}" style="height:${n ? Math.max(12, Math.round((n / max) * 100)) : 6}%"></i>`).join('');
      const itens = [
        ...aulas.map((a: AulaAgora) => ({ini: a.ini, li: cartao('aula', `${hhmm(a.ini)} – ${hhmm(a.fim)}`, nomeDaDisciplina(a.turma.nome),
          [a.turma.docentes.length ? `Prof. ${a.turma.docentes.map(nomeCurto).join(', ')}` : '', `${a.turma.ocupadas} matriculados`].filter(Boolean).join(' · '),
          ehHoje && a === atual)})),
        ...eventosDoDia(escolhido).map((e) => ({ini: e.ini, li: cartao('evento', `${hhmm(e.ini)}${e.fim ? ` – ${hhmm(e.fim)}` : ''}`, e.titulo, '')})),
      ].sort((a, b) => a.ini - b.ini);
      lista.replaceChildren(...itens.map((x) => x.li));
      if (!itens.length) lista.append(el('li', 'sala-aulas-vazio', 'Sala livre o dia todo.'));
      dispatchEvent(new Event('folha-conteudo-mudou'));
    };
    for (const dia of [1, 2, 3, 4, 5, 6]) {
      const n = (grade.get(dia)?.length || 0) + eventosDoDia(dia).length;
      const b = el('button', `sala-dia${n ? '' : ' sala-dia--livre'}${dia === hoje ? ' sala-dia--hoje' : ''}`);
      b.type = 'button';
      b.dataset.dia = String(dia);
      b.setAttribute('role', 'tab');
      b.append(el('span', '', CURTO[dia]), el('b', '', String(n)));
      b.setAttribute('aria-label', `${LONGO[dia]}: ${n} ${n === 1 ? 'item' : 'itens'}`);
      b.addEventListener('click', () => { escolhido = dia; pintar(); });
      dias.append(b);
    }
    caixa.append(card);
    pintar();
    caixa.hidden = false;
  });
}
