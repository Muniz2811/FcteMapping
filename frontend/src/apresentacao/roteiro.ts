/* Roteiro da apresentação do Grupo 04: cada passo diz o capítulo, a estação 3D, o modo da cena, a tomada
   da câmera e o texto do cartão. Conteúdo: o app Kampi como está hoje e o RUmo (API e RAG do Grupo 04).
   O Grupo 09 aparece só como crédito: cedeu a API do RAG do campus, que o app usa.
   Números do RUmo: documentação do residencia-grupo-4 (Entregas 1 a 6). */
type V3 = [number, number, number];

export interface Passo {
  cap: number;               // 0 capa, 1–9 capítulos, 10 encerramento
  cena: number;              // estação (0 campus, 1 problema, 2 IA, 3 arquitetura, 4 demonstração, 5 RUmo)
  modo: number;              // estado da cena
  pos: V3; alvo: V3; fov?: number; // tomada relativa ao centro da estação
  titulo: string;
  corpo?: string;            // HTML curto
  demo?: boolean;
  capa?: boolean;
}

const CAPITULOS = ['Problema e proposta', 'O app hoje', 'IA no app', 'Arquitetura', 'Demonstração', 'RUmo', 'API e RAG do RUmo', 'Produção', 'Resultados'];
/** Capítulo do encerramento (depois do último da lista). */
export const CAP_FIM = CAPITULOS.length + 1;

const li = (...itens: string[]) => `<ul>${itens.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const tabela = (cab: string[], linhas: string[][]) =>
  `<table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

/** Funções do app que usam IA, em três famílias (1 conversa, 2 visão, 3 cuidado). Fonte: backend (assistente.py,
    redacao.py, sugestoes_dia.py, visao_app.py, ru_ia.py, grade_sigaa.py, moderacao.py, faces.py, estrategia.py). */
export const FUNCOES_IA: [string, string, number][] = [
  ['Milton, o chat', 'roteia e redige preso às fontes', 1],
  ['Busca que entende frase', '“como chego na cantina” vira rota ou pergunta', 1],
  ['Sugestões do dia', 'nos vãos da grade, com o porquê', 1],
  ['Grade por print ou PDF', 'o comprovante do SIGAA vira a semana', 2],
  ['Cartaz vira evento', 'título, data, local e temas', 2],
  ['Placa da sala', '“onde estou?”, com o andar', 2],
  ['Bandeja do RU', 'itens do cardápio e porção', 2],
  ['De onde veio', 'cada etapa, dado e modelo', 3],
  ['Moderação', 'na dúvida, fica para a equipe', 3],
  ['Resumo das avaliações', '“o que falam daqui”', 3],
  ['Rosto borrado antes', 'a foto sai sem rostos', 3],
  ['Telemetria por função', 'chamadas, falhas, p95, tokens', 3],
];

/** Cartaz de cada capítulo (como o banner do Kampi): cor sólida de fundo, faixa de baixo em onda (só nos
    capítulos do mapa) e o título gigante em duas linhas, a segunda em destaque. Valores: nomes de tokens. */
export interface Cartaz {fundo: string; base?: string; tinta: string; destaque: string; l1: string; l2: string}
const AZUL = '--pal-azul-450', PAPEL = '--pal-papel-50', BRANCO = '--pal-branco', IPE = '--pal-ipe-225', GRAFITE = '--pal-grafite-725';
export const CARTAZ: Record<number, Cartaz> = {
  0: {fundo: AZUL, base: PAPEL, tinta: BRANCO, destaque: IPE, l1: 'Se perdeu', l2: 'no campus?'},
  1: {fundo: IPE, tinta: GRAFITE, destaque: AZUL, l1: 'Tudo', l2: 'espalhado'},
  2: {fundo: AZUL, base: PAPEL, tinta: BRANCO, destaque: IPE, l1: 'O campus', l2: 'no bolso'},
  3: {fundo: '--pal-marrom-475', tinta: BRANCO, destaque: IPE, l1: 'IA que', l2: 'ajuda'},
  4: {fundo: '--pal-turquesa-375', tinta: BRANCO, destaque: GRAFITE, l1: 'Cada peça', l2: 'no lugar'},
  5: {fundo: AZUL, tinta: BRANCO, destaque: IPE, l1: 'Bora ver', l2: 'ao vivo'},
  6: {fundo: '--pal-terracota-350', tinta: BRANCO, destaque: GRAFITE, l1: 'O que comer,', l2: 'o que cursar'},
  7: {fundo: '--pal-lilas-450', tinta: BRANCO, destaque: IPE, l1: 'Por dentro', l2: 'do RUmo'},
  8: {fundo: GRAFITE, tinta: BRANCO, destaque: IPE, l1: 'No ar', l2: 'e de olho'},
  9: {fundo: IPE, tinta: GRAFITE, destaque: '--pal-terracota-550', l1: 'Medido,', l2: 'não chutado'},
  10: {fundo: AZUL, base: PAPEL, tinta: BRANCO, destaque: IPE, l1: 'Obrigado!', l2: 'Grupo 04'},
};

/** Quem apresenta (docs/sobre/equipe.md do residencia-grupo-4), com a foto do perfil no GitHub. */
const EQUIPE: [string, string, string][] = [
  ['Maykon Júnio', 'maykonjuso', 'Product Owner · app e integração'],
  ['Gabriel Maciel', 'GabrielMacielBR', 'Scrum Master · orquestrador e API'],
  ['Keila Alves', 'keilogger', 'agentes e recuperação'],
  ['Gabriella Oliveira', 'Gabizinha88', 'avaliação e alergênicos'],
];
function equipe(): string {
  return `<div class="ap-equipe">${EQUIPE.map(([nome, gh, papel]) =>
    `<figure><img src="https://github.com/${gh}.png?size=240" alt="" loading="lazy"><figcaption><b>${nome}</b><span>@${gh}</span><small>${papel}</small></figcaption></figure>`).join('')}</div>`;
}

export const CREDITO_G09 = 'O <b>Grupo 09</b> cedeu a API do RAG do campus deles: o app a usa nas perguntas sobre serviços da UnB e da FCTE e para ler a grade do SIGAA.';

export const ROTEIRO: Passo[] = [
  {cap: 0, cena: 0, modo: 0, pos: [120, 150, 250], alvo: [-10, -10, 0], capa: true,
    titulo: 'Kampi', corpo: 'Um app para a vida no campus, com o RUmo respondendo sobre o RU e o curso. Grupo 04.'},
  {cap: 0, cena: 0, modo: 0, pos: [-150, 170, 230], alvo: [-10, -10, 0],
    titulo: 'Quem somos', corpo: equipe()},

  // 1 · Problema e proposta
  {cap: 1, cena: 1, modo: 0, pos: [0, 40, 74], alvo: [0, 5, 0],
    titulo: 'A vida no campus está espalhada',
    corpo: li('Onde fica a sala? O que tem no RU hoje? Quanto custa para o meu grupo? O que dá para cursar no próximo semestre?',
      'As respostas estão em PDFs e páginas da UnB, no SIGAA e no cardápio, com nomes que o estudante não conhece.',
      '<b>Público:</b> estudantes da FCTE (Gama), principalmente calouros e visitantes.')},
  {cap: 1, cena: 1, modo: 1, pos: [8, 38, 72], alvo: [3, 5, -2],
    titulo: 'A proposta: um app e um guia',
    corpo: li('Mapa do campus, semana, RU, eventos e perfil num lugar só.',
      'O <b>Milton</b>, o guia, responde em conversa e mostra de onde veio cada resposta.',
      'RU e curso vêm do <b>RUmo</b>, o nosso RAG: cardápio, preços, alergênicos, fluxograma e turmas.')},

  // 2 · O app hoje (o campus da capa é o mesmo mapa do app)
  {cap: 2, cena: 0, modo: 1, pos: [90, 170, 250], alvo: [-10, -10, 0],
    titulo: 'O mapa do campus',
    corpo: li('O campus inteiro em 2.5D, desenhado das plantas da UnB, com prédios por dentro e andar por andar.',
      'Busca de sala, laboratório e serviço; rota a pé até a porta, inclusive pela escada.',
      'Sem login: abre e já mostra o dia.')},
  {cap: 2, cena: 0, modo: 1, pos: [-160, 150, 200], alvo: [-20, -10, 0],
    titulo: 'Sua semana e o dia',
    corpo: li('A grade vem de um print ou PDF do SIGAA e vira a <b>Sua semana</b>: aula, sala e trajeto.',
      'Faltas com projeção: avisa antes de chegar no limite.',
      'Nos vãos do dia, a IA sugere café, almoço, estudo numa sala vazia ou um evento, e diz o porquê.')},
  {cap: 2, cena: 0, modo: 1, pos: [200, 140, 120], alvo: [0, -10, -20],
    titulo: 'RU, eventos e perfil',
    corpo: li('<b>RU:</b> cardápio do dia montado no prato, preço do seu grupo e avaliação da refeição.',
      '<b>Eventos:</b> do campus, filtrados pelos seus interesses; um cartaz fotografado vira evento.',
      '<b>Perfil:</b> o pet evolui com as missões, e “O que o Milton sabe de você” mostra e apaga o que ele aprendeu.')},

  // 3 · IA no app
  {cap: 3, cena: 2, modo: 0, pos: [0, 40.7, 76.1], alvo: [0, 6, 0],
    titulo: 'Muito mais que um chat',
    corpo: `<p>${FUNCOES_IA.length} funções do app usam IA, em três famílias:</p>` + li('<b>Conversa</b>: o Milton, a busca que entende frase e as sugestões do dia.',
      '<b>Visão</b>: fotos e documentos que viram dado (grade, cartaz, placa, sala, bandeja).',
      '<b>Cuidado</b>: moderação, resumos, privacidade e o “De onde veio”.')},
  {cap: 3, cena: 2, modo: 1, pos: [5, 22.8, 53.7], alvo: [5, 7, 4],
    titulo: 'Conversa',
    corpo: li('<b>Milton:</b> regras e um LLM roteiam cada parte da pergunta para o RUmo, para o inventário do mapa ou para o dia do estudante.',
      'O <b>LLM principal redige</b> a resposta preso às fontes: número ou citação fora do material derruba a redação.',
      'Faltou um detalhe (café, almoço ou jantar? qual curso?), ele pergunta com botões em vez de chutar.',
      'Respostas em componentes: preço do seu grupo, lista, passos da rota.')},
  {cap: 3, cena: 2, modo: 2, pos: [5, 22.8, 53.7], alvo: [5, 7, 4],
    titulo: 'Visão: fotos que viram dado',
    corpo: li('<b>Grade por print ou PDF</b> do SIGAA vira a Sua semana.',
      '<b>Cartaz</b> → evento com título, data, local e temas.',
      '<b>Placa da sala</b> → “onde estou?”, com o andar que o GPS não sabe.',
      '<b>Bandeja do RU</b> → itens do cardápio de hoje e tamanho da porção.')},
  {cap: 3, cena: 2, modo: 3, pos: [5, 22.8, 53.7], alvo: [5, 7, 4],
    titulo: 'Cuidado: IA que sugere, não decide',
    corpo: li('<b>De onde veio:</b> toque longo em qualquer conteúdo de IA mostra cada etapa, o dado e o modelo usados.',
      '<b>Moderação</b> de comentários e eventos: na dúvida, fica pendente para a equipe.',
      '<b>Privacidade:</b> rostos e placas borrados antes de a foto sair; a grade só vai para IA paga ou local, nunca para um modelo gratuito.',
      '<b>Telemetria por função:</b> chamadas, falhas, p95 e tokens.')},

  // 4 · Arquitetura do app
  {cap: 4, cena: 3, modo: 0, pos: [24, 120, 140], alvo: [24, 0, 0],
    titulo: 'Arquitetura do app',
    corpo: li('<b>App Kampi</b> (PWA) e <b>backend do app</b> (FastAPI) no Render, com login Google e Supabase.',
      'O backend fala com a <b>API do RUmo</b> com o token só no servidor; o navegador nunca chama o RUmo direto.',
      'Fotos, moderação e o dia vão ao <b>Gemini</b>; a conversa, ao LLM principal do chat.') +
      `<p class="fonte">${CREDITO_G09}</p>`},
  {cap: 4, cena: 3, modo: 0, pos: [-39, 66, 74], alvo: [-39, 0, -4],
    titulo: 'Quem responde o quê',
    corpo: tabela(['Pergunta', 'Vai para'], [['“O que tem no almoço do RU?”', 'RUmo'], ['“Quanto custa o jantar para o grupo II?”', 'RUmo, tabela oficial'],
      ['“Quais disciplinas posso cursar?”', 'RUmo, grafo do curso'], ['“Onde fica o LEMA?”', 'inventário do mapa'], ['“Qual o banheiro mais perto?”', 'mapa, pela sua posição'],
      ['“Onde fica a DASU?”', 'API do Grupo 09']]) +
      '<p class="fonte">Regras primeiro; quando elas não bastam, um LLM roteia.</p>'},

  // 5 · Demonstração
  {cap: 5, cena: 4, modo: 0, pos: [0, 30, 42], alvo: [0, 4, 0], demo: true,
    titulo: 'Demonstração: o app de verdade',
    corpo: 'Modo demonstração com grade, fluxo e eventos de exemplo, guardados só no navegador. As perguntas são reais.'},

  // 6 · RUmo: problema e metas
  {cap: 6, cena: 5, modo: 0, pos: [0, 36, 74.1], alvo: [0, 3, 0],
    titulo: 'RUmo: o que comer e o que cursar',
    corpo: li('A informação é oficial, mas está <b>espalhada</b> (CAD, DAC, DDS, SAA, coordenações), em <b>formatos difíceis</b> (cardápio em PDF, fluxograma em imagem), <b>muda toda semana</b> e <b>depende do perfil</b> (grupo I a IV, curso e ingresso).',
      'Sem ela, o estudante pergunta no WhatsApp e recebe resposta errada.',
      '<b>Impacto:</b> alimentação e curso em dia são fatores de permanência (PNAES, Lei 14.914/2024).')},
  {cap: 6, cena: 5, modo: 1, pos: [0, 25.2, 56.4], alvo: [0, 5, 0],
    titulo: 'Por que LLM com RAG',
    corpo: li('No primeiro protótipo, um modelo pequeno disse que o almoço custava <b>R$ 10,00</b>; o valor oficial é <b>R$ 4,50</b>.') +
      tabela(['Entrega 3', 'LLM sozinho', 'RUmo'], [['Alucinação numérica', '0,26', '<b>0,00</b>'], ['Fidelidade (RAGAS)', '0,00', '<b>0,97</b>'], ['Citação válida', '0,00', '<b>0,92</b>'], ['ROUGE-L', '0,24', '<b>0,42</b>']])},
  {cap: 6, cena: 5, modo: 5, pos: [0, 29.8, 56.4], alvo: [0, 4, 0],
    titulo: 'Critério de sucesso, antes de medir',
    corpo: tabela(['Meta (Entrega 1)', 'Alvo'], [['Hit@1, Hit@5, MRR', '≥ 0,80, ≥ 0,90, ≥ 0,85'], ['Citação válida (ALCE)', '≥ 0,95'], ['Fidelidade (RAGAS)', '≥ 0,90'],
      ['Valores sem fonte', '0'], ['Recusa fora da base', '1,0'], ['Completude multi-hop', '≥ 0,85']])},

  // 7 · API e RAG do RUmo
  {cap: 7, cena: 3, modo: 4, pos: [30.2, 59.8, 74.9], alvo: [28, 0, 8],
    titulo: 'A API do RUmo',
    corpo: li('<b>POST /perguntar</b>: a pergunta em linguagem natural, com <b>?trace=true</b> para ver agentes, ferramentas e validação.',
      '<b>Rotas determinísticas</b>, sem LLM e em menos de 1 s: grafo do curso, progresso, turmas, calendário, preços, Minha semana e cartão proativo.',
      '<b>/saude</b>: modelo, modo da busca, agentes e estado do cardápio.',
      'Nada é guardado no servidor (<b>persistido_em_servidor: false</b>); o perfil fica no aparelho.')},
  {cap: 7, cena: 3, modo: 1, pos: [20, 45.8, 13.6], alvo: [20, 2, -44],
    titulo: 'Ingestão',
    corpo: li('<b>58 fontes</b> no catálogo, <b>56 indexadas</b>: extração de PDF, HTML e tabelas.',
      'Chunking estruturado em <b>2.001 trechos</b>, cada um com fonte e seção.',
      'Índice: <b>ChromaDB</b> (HNSW, cosseno) com <b>bge-m3</b> de 1.024 dimensões, mais <b>BM25</b>, fundidos por RRF (k = 60).',
      'O cardápio é sincronizado toda semana.')},
  {cap: 7, cena: 3, modo: 2, pos: [26, 80.6, 90.1], alvo: [26, 0, 13],
    titulo: 'Da pergunta à resposta',
    corpo: li('O <b>Orquestrador</b> decompõe a pergunta (regras e o classificador <b>d1-omni-600M</b>).',
      '<b>Agente RU</b> e <b>Agente Fluxo</b> rodam em paralelo.',
      'Datas, preços, alergênicos e pré-requisitos vêm de <b>ferramentas determinísticas</b>; o resto, da <b>busca híbrida</b>.',
      'O <b>Groq gpt-oss-20b</b> redige com citação, o <b>Validador</b> (sem LLM) confere valores e fontes e o <b>Sintetizador</b> junta tudo.')},
  {cap: 7, cena: 3, modo: 2, pos: [50.8, 53, 69.5], alvo: [30, 0, 13],
    titulo: 'Papel de cada modelo',
    corpo: tabela(['Componente', 'Modelo e função'], [['Embeddings', 'BAAI/bge-m3: busca por significado'], ['Lexical', 'BM25 com sinônimos: datas, códigos, valores'],
      ['Roteamento', 'LiquidAI/d1-omni-600M: decompõe e roteia (limiar 0,60)'], ['Redação', 'openai/gpt-oss-20b na Groq (local: Qwen2.5-7B)'],
      ['Validador', 'regras, sem LLM: valores e citações'], ['Fallback', 'modo extrativo determinístico'], ['Alergênicos', 'leitura visual dos ícones do cardápio']])},
  {cap: 7, cena: 3, modo: 3, pos: [0, 20.2, -55.7], alvo: [0, 4, -104],
    titulo: 'Decisões e alternativas',
    corpo: tabela(['Decisão', 'Por quê'], [['bge-m3 em vez de e5-base', 'Hit@1 0,969 contra 0,875 em português'], ['Busca híbrida', 'o vetor erra datas e códigos; BM25 acerta'],
      ['Grafo para pré-requisitos', 'o LLM falhava no encadeamento em cascata'], ['Validador sem LLM', 'sem latência extra e sem alucinar ao conferir'],
      ['gpt-oss-20b na Groq', '1,4–1,9 s por resposta; o modelo pequeno inventava'], ['VM em vez de HF Spaces ou Container Apps', 'plano pago no HF; 403 no GHCR; sem partida a frio']])},

  // 8 · Produção
  {cap: 8, cena: 5, modo: 2, pos: [-4, 28.6, 49.7], alvo: [-4, 3, 0],
    titulo: 'Deploy e containers',
    corpo: li('<b>VM Azure Standard_B2s_v2</b> (2 vCPU, 8 GiB) com 3 containers: <b>rumo-api</b>, <b>Caddy</b> (HTTPS) e <b>Watchtower</b>.',
      'Imagem em <b>2 camadas no GHCR</b>: a base pesada (torch, ChromaDB, pesos do bge-m3 e do d1-omni) muda pouco; a da aplicação sai em 2–3 min, contra ~60 min antes.',
      'O Watchtower checa o GHCR a cada 120 s e troca o container sozinho.',
      '<b>Reserva leve</b> no Render: BM25 em 512 MB.')},
  {cap: 8, cena: 5, modo: 2, pos: [-12.7, 30.4, 51.3], alvo: [-6, 3, 0],
    titulo: 'CI/CD e custos',
    corpo: li('<b>CI:</b> 415 testes (Python e Node) e o <b>portão de recuperação BM25</b> a cada PR (hit@1 0,906, hit@5 1,000, MRR 0,936).',
      '<b>CD:</b> docker-base e docker-api publicam no GHCR; o Watchtower implanta.') +
      tabela(['Item', 'Custo'], [['VM B2s_v2 (Chile Central)', 'US$ 0,116/h ≈ US$ 85/mês, coberta pelo Azure for Students'], ['Groq gpt-oss-20b', 'US$ 0,075 / 0,30 por milhão de tokens (entrada / saída)'],
        ['GHCR, Render, Pages, Actions', 'US$ 0']]) + '<p class="fonte">Compramos o LLM (Groq); construímos busca, agentes, validador e deploy.</p>'},
  {cap: 8, cena: 5, modo: 3, pos: [0, 28.8, 53.3], alvo: [0, 4, 2],
    titulo: 'Logs, métricas e alertas',
    corpo: li('<b>Uma linha JSON por requisição</b>, sem PII: id, rota, status, latência, backend usado, se degradou e o tipo do erro.',
      '<b>/saude</b> com backend, chunks, agentes e cardápio; <b>trace</b> por pergunta com subperguntas, rotas e tempos.',
      'Traces no Databricks (<b>/Shared/rumo-rag</b>); resumo semanal e avaliação online com as 32 perguntas-ouro em <b>/Shared/rumo-ci</b>.',
      '<b>Alertas:</b> saúde a cada 30 min, drift semanal e portão de recuperação no CI.')},
  {cap: 8, cena: 5, modo: 3, pos: [10.3, 28.8, 51.7], alvo: [2, 4, 2],
    titulo: 'Drift e atualização',
    corpo: li('<b>Drift:</b> a semana atual contra a média das 4 anteriores, em qualidade (avaliação online), latência e custo.',
      '<b>O que muda é a base:</b> o cardápio é sincronizado toda semana com trava e espera entre tentativas; se a coleta falhar, o agente avisa em vez de responder com dado velho.',
      '<b>Sem retreino de modelo:</b> fontes novas entram pelo catálogo e pelo índice, e só publicam se o portão do CI passar.')},

  // 9 · Resultados
  {cap: 9, cena: 5, modo: 4, pos: [0, 25.7, 54.6], alvo: [0, 5, 0],
    titulo: 'Recuperação: 32 perguntas-ouro',
    corpo: tabela(['Configuração', 'Hit@1', 'Hit@5', 'MRR'], [['BM25', '0,906', '0,969', '0,932'], ['e5-base híbrida', '0,906', '1,000', '0,944'], ['bge-m3 vetorial', '0,969', '1,000', '0,984'],
      ['<b>bge-m3 híbrida (final)</b>', '0,938', '1,000', '0,969']]) + '<p class="fonte">Híbrida mesmo com MRR menor: o vetor puro falha em datas e códigos.</p>'},
  {cap: 9, cena: 5, modo: 6, pos: [0, 30.4, 54.6], alvo: [0, 4, 0],
    titulo: 'Resultados × metas',
    corpo: tabela(['Meta', 'Resultado'], [['Hit@1, Hit@5, MRR', '0,938, 1,000, 0,969 ✅'], ['Fidelidade ≥ 0,90', '0,97 ✅'], ['Valores sem fonte = 0', '0 ✅'],
      ['Completude multi-hop ≥ 0,85', '0,90 ✅'], ['Citação válida ≥ 0,95', '0,92 ❌ ajustar'], ['Recusa fora da base = 1,0', '0,00 ❌ ajustar']])},
  {cap: 9, cena: 5, modo: 6, pos: [22.2, 25.5, 48.1], alvo: [4, 4, 0],
    titulo: 'Erros e limitações',
    corpo: li('<b>Raciocínio em cascata:</b> o RAG achava Cálculo 1 → Cálculo 2, mas esquecia o 3º semestre; resolvido com o grafo curricular.',
      '<b>Vocabulário não literal:</b> “doença celíaca” contra “dietas especializadas” na fonte.',
      '<b>Sem LLM do RUmo</b>, a resposta saía em trechos crus; no app, o LLM principal redige preso às fontes.',
      '<b>Sem calorias:</b> o RU não publica ficha técnica (confirmado pela DRU).')},

  {cap: CAP_FIM, cena: 0, modo: 0, pos: [-120, 150, 250], alvo: [-10, -10, 0], capa: true,
    titulo: 'Obrigado!', corpo: 'Grupo 04. Obrigado ao Grupo 09, que cedeu a API do RAG do campus.'},
];
