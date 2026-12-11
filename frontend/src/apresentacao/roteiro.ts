/* Roteiro da apresentação: cada passo diz o capítulo, a estação 3D, o modo da cena, a tomada da
   câmera e o texto do cartão. Conteúdo só do "apresentação gp 09.md" (Grupo 09), mais a parte
   comum aos dois grupos (o app Coleta), marcada com o selo "Comum". */
type V3 = [number, number, number];

export type Selo = 'comum' | 'g09' | 'g04' | null;
export interface Passo {
  cap: number;               // 0 capa, 1–6 critérios, 7 encerramento
  cena: number;              // estação (0 campus, 1–6)
  modo: number;              // estado da cena
  pos: V3; alvo: V3; fov?: number; // tomada relativa ao centro da estação
  selo: Selo;
  titulo: string;
  corpo?: string;            // HTML curto
  fala?: string;             // balão do mascote
  demo?: boolean;
  capa?: boolean;
}

export const CAPITULOS = ['Problema e proposta', 'Arquitetura', 'Demonstração', 'Produção e custos', 'Monitoramento e drift', 'Avaliação e resultados'];

const li = (...itens: string[]) => `<ul>${itens.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const tabela = (cab: string[], linhas: string[][]) =>
  `<table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

export const ROTEIRO: Passo[] = [
  {cap: 0, cena: 0, modo: 0, pos: [-14, 66, 118], alvo: [-26, 0, 6], selo: null, capa: true,
    titulo: 'FCTE Campus', corpo: 'Um RAG que responde sobre o campus só com documento oficial, e mostra a fonte.',
    fala: 'Oi! Eu guio vocês. Use → para avançar.'},

  // 1 · Problema e proposta
  {cap: 1, cena: 1, modo: 0, pos: [0, 13, 34], alvo: [0, 6, 0], selo: 'g09',
    titulo: 'A informação existe, mas está espalhada',
    corpo: li('Onde fica um laboratório, o horário de um serviço, quem procurar no apoio estudantil…',
      'As respostas estão em páginas e PDFs da UnB e da FCTE, com nomes que o estudante não conhece.',
      '<b>Público:</b> estudantes da FCTE (Gama), principalmente calouros, visitantes e a equipe que mapeia o campus.'),
    fala: 'Calouro sofre pra achar as coisas…'},
  {cap: 1, cena: 1, modo: 1, pos: [26, 16, 42], alvo: [12, 6, -5], selo: 'g09',
    titulo: 'A proposta: responder só com documento oficial',
    corpo: li('Cada documento vira trecho com fonte, página e seção.',
      'O LLM entende a pergunta e escreve a resposta. <b>O RAG é o que impede a invenção.</b>',
      '<b>Impacto:</b> resposta confiável e com fonte em segundos, e a sala aparece no mapa do app.')},
  {cap: 1, cena: 1, modo: 2, pos: [0, 15, 38], alvo: [0, 6, 0], selo: 'g09',
    titulo: 'Por que LLM com RAG',
    corpo: tabela(['Entrega 3 · 15 perguntas', 'Gemini sozinho', 'Nosso RAG'], [
      ['Respondíveis cobertas', '4/12', '<b>12/12</b>'], ['Fatos inventados', '3', '<b>0</b>'], ['Citações rastreáveis', '0/9', '<b>16/16</b>']]),
    fala: 'Sozinho, o Gemini inventou 3 fatos.'},
  {cap: 1, cena: 1, modo: 3, pos: [0, 17, 36], alvo: [0, 6, 2], selo: 'g09',
    titulo: 'Critério de sucesso, definido antes de medir',
    corpo: tabela(['Meta', 'Alvo'], [['Hit@5: evidência certa entre os 5 trechos', '≥ 0,80'], ['Fundamentação', '≥ 0,95'], ['Rastreabilidade da citação', '1,0'],
      ['Reconhecer ausência', '1,0'], ['Precisão dos trechos', '≥ 0,50']]) + '<p class="fonte">backend/avaliacao/gabarito.json</p>'},

  // 2 · Arquitetura
  {cap: 2, cena: 2, modo: 0, pos: [-18, 22, 32], alvo: [-14, 2, 4], selo: 'comum',
    titulo: 'A parte comum: o app Coleta',
    corpo: li('Um só app para os dois grupos: mapa 3D do campus, o Milton (chat) e o perfil do estudante.',
      'Backend do app com login Google e Supabase.',
      'O app chama o RAG de cada grupo: o do <b>Grupo 09</b> para o campus e o <b>RUmo (Grupo 04)</b> para o fluxo do curso.'),
    fala: 'Esta parte é dos dois grupos.'},
  {cap: 2, cena: 2, modo: 0, pos: [18, 24, 34], alvo: [15, 2, -1], selo: 'g09',
    titulo: 'O nosso RAG: VM Azure com reserva leve',
    corpo: li('<b>POST /perguntar</b> com Bearer → Caddy (HTTPS) → API FastAPI no systemd.',
      'Gemini faz o Pesquisador e o Redator.',
      'Traces com tempo, tokens e custo vão para o Databricks.',
      '<b>Se a VM cair</b>, o app usa o RAG light no Render (BM25 sobre o Supabase).')},
  {cap: 2, cena: 2, modo: 1, pos: [0.5, 21, -8], alvo: [0.5, 2, -42], selo: 'g09',
    titulo: 'Ingestão: scripts 01 a 07',
    corpo: li('Baixa as fontes oficiais e extrai o texto preservando página e seção.',
      'Valida o catálogo: <b>62 fontes aprovadas, 57 indexáveis</b>.',
      'Quebra em <b>453 trechos</b>, gera embeddings E5 e grava no Chroma.')},
  {cap: 2, cena: 2, modo: 2, pos: [0, 24, -34], alvo: [0, 2, -72], selo: 'g09',
    titulo: 'Consulta: do pedido à resposta citada',
    corpo: li('O <b>Pesquisador</b> planeja subconsultas.',
      'A <b>busca híbrida</b> (E5 densa + BM25, fusão RRF) recupera.',
      'O <b>reranker</b> reordena 20 candidatos.',
      'O <b>Redator</b> responde só com os trechos e cita cada afirmação; as citações são conferidas antes de sair.',
      'Perguntas de lugar usam o inventário do mapa.'),
    fala: 'Cada afirmação sai com a fonte.'},
  {cap: 2, cena: 2, modo: 2, pos: [-14, 14, -52], alvo: [-6, 3, -72], selo: 'g09',
    titulo: 'Papel de cada modelo',
    corpo: tabela(['Componente', 'Modelo'], [['Embeddings', 'multilingual-e5-small (local, revisão fixa)'], ['Lexical', 'BM25: nomes, siglas e salas'],
      ['Reranker', 'mmarco-mMiniLMv2-L12 cross-encoder (local)'], ['Pesquisador', 'Gemini 3.5 Flash-Lite'], ['Redator', 'Gemini 3.5 Flash-Lite, saída em JSON'],
      ['Leitura de grade', 'OCR + Gemini (visão)']])},
  {cap: 2, cena: 2, modo: 3, pos: [0, 9, -76], alvo: [0, 4.5, -104], selo: 'g09',
    titulo: 'Decisões, todas medidas',
    corpo: li('Multiagente: recall de <b>69% para 85%</b>.', 'Reranker com <b>20 candidatos</b>: o menor que não perde evidência.',
      'Revisor e grafo <b>desligados</b>.', 'E5 small cabe na VM de 4 GB; Gemini por API sai mais barato que GPU.'),
    fala: 'Nada aqui foi no chute.'},

  // 3 · Demonstração
  {cap: 3, cena: 3, modo: 0, pos: [0, 30, 42], alvo: [0, 4, 0], selo: 'comum', demo: true,
    titulo: 'Demonstração: o app de verdade',
    corpo: 'Modo demonstração com grade, fluxo e eventos de exemplo, guardados só no navegador. As perguntas são reais.',
    fala: 'Olha onde clicar!'},

  // 4 · Produção, automação e custos
  {cap: 4, cena: 4, modo: 0, pos: [0, 20, 40], alvo: [0, 4, 0], selo: 'g09',
    titulo: 'Deploy',
    corpo: tabela(['Peça', 'Onde'], [['RAG completo', 'VM Azure Standard_B2als_v2 (2 vCPU, 4 GB), systemd atrás do Caddy'],
      ['RAG light (reserva)', 'Render, imagem Docker do perfil light'], ['Observabilidade', 'Databricks (MLflow gerenciado)']])},
  {cap: 4, cena: 4, modo: 0, pos: [26, 18, 36], alvo: [6, 5, 0], selo: 'g09',
    titulo: 'Containers: onde fazem sentido',
    corpo: li('O Dockerfile (dois estágios, perfis light e full) é montado no CI a cada push e roda a reserva no Render.',
      'O RAG completo roda no systemd, de propósito: a VM de 4 GB carrega os modelos (~940 MB) e o índice uma vez só.',
      'O deploy troca só o código, em cerca de 10 s.',
      'Container gerenciado sempre ligado cobraria o mês inteiro, e partir a frio recarregaria os modelos.')},
  {cap: 4, cena: 4, modo: 1, pos: [-1, 20, 12], alvo: [-1, 3, -34], selo: 'g09',
    titulo: 'CI/CD no GitHub Actions',
    corpo: li('<b>CI em todo push:</b> testes no Python 3.12 e 3.13, integridade catálogo × trechos × gabarito, <b>portão de qualidade da busca</b> (hit@5, recall e MRR), imagem Docker, segredos e dependências.',
      '<b>CD só com o CI verde:</b> SSH com chave restrita ao script, reindexa só se precisar, espera o /health com o commit novo e <b>volta sozinho</b> se falhar. Smoke test com 5 perguntas.'),
    fala: 'Se quebrar, volta sozinho.'},
  {cap: 4, cena: 4, modo: 2, pos: [46, 20, 18], alvo: [46, 6, -30], selo: 'g09',
    titulo: 'Custos: US$ 27/mês + US$ 1,18 por mil perguntas',
    corpo: li('VM: US$ 0,0376/h ≈ <b>US$ 27/mês</b>.', 'Gemini: <b>US$ 0,0012 por pergunta</b> (US$ 0,067 nas 57 perguntas da última semana).',
      'Render, Supabase, Databricks e Actions: US$ 0.',
      '<b>Construir × comprar:</b> compramos o LLM, a observabilidade e o banco; construímos busca, reranker e deploy. Só o Azure AI Search Basic custaria <b>US$ 74/mês</b>.')},

  // 5 · Monitoramento, drift e retreino
  {cap: 5, cena: 5, modo: 0, pos: [0, 13, 30], alvo: [-1, 7, 0], selo: 'g09',
    titulo: 'Um trace por pergunta',
    corpo: li('<b>fcte-campus-rag</b>: passos, tempo, tokens e custo em US$, com filtros por origem e modo.',
      '<b>fcte-campus-ci</b>: portão de recuperação a cada push, resumo semanal do uso real e avaliação online com 31 perguntas na API publicada.')},
  {cap: 5, cena: 5, modo: 1, pos: [-23, 18, 8], alvo: [-23, 6, -30], selo: 'g09',
    titulo: 'Uso real da última semana',
    corpo: li('p50 <b>15 s</b> · p95 <b>29,6 s</b> · p99 <b>32,9 s</b>.', 'Cerca de <b>2.500 tokens</b> por pergunta.')},
  {cap: 5, cena: 5, modo: 2, pos: [4, 14, -8], alvo: [4, 6, -34], selo: 'g09',
    titulo: 'Alertas viram issue no GitHub',
    corpo: li('<b>Saúde, a cada 30 min:</b> RAG, RUmo e app; a issue fecha sozinha quando o serviço volta.', '<b>Drift semanal:</b> relatório com a métrica que desviou.',
      '<b>Portão de qualidade:</b> o CI fica vermelho e o deploy não acontece.', '<b>Deploy:</b> rollback automático se o /health não subir.'),
    fala: 'Plim! Alguém vai ser avisado.'},
  {cap: 5, cena: 5, modo: 3, pos: [46, 20, -2], alvo: [46, 6, -32], selo: 'g09',
    titulo: 'Detecção de drift',
    corpo: tabela(['Tipo', 'Sinal', 'Limite'], [['Qualidade', 'rastreabilidade, fonte, recusa; hit@5, recall, MRR', 'queda > 0,10'], ['Desempenho', 'latência p95', 'alta > 50%'],
      ['Uso e custo', 'tokens e custo por pergunta', 'alta > 50%']]) + '<p>Semana atual contra a média das 4 anteriores. Como as perguntas da avaliação são fixas, uma queda isola a mudança do <b>modelo ou da base</b>.</p>'},
  {cap: 5, cena: 5, modo: 4, pos: [-44, 26, -38], alvo: [-44, 2, -72], selo: 'g09',
    titulo: 'Retreino: por que não agora',
    corpo: li('<b>Pouco dado:</b> 453 trechos e 26 perguntas com evidência; treinar decora o gabarito.',
      '<b>Avaliação sem folga:</b> as perguntas que medem seriam as mesmas de treino.',
      '<b>O que pesa já se resolve sem treino:</b> o Pesquisador reformula e o reranker ordena.')},
  {cap: 5, cena: 5, modo: 4, pos: [-28, 20, -46], alvo: [-44, 2, -72], selo: 'g09',
    titulo: 'Plano de retreino',
    corpo: li('<b>Coletar</b> pares reais dos traces com uma marcação útil/não.', '<b>Ampliar</b> com perguntas sintéticas, sempre com um teste separado.',
      '<b>Treinar</b> o E5-small com algumas centenas de pares.', '<b>Só publicar se passar</b>: experimento, portão do CI e avaliação online, com revisão fixa para voltar.'),
    fala: 'Quando tiver dado, a gente treina.'},

  // 6 · Avaliação e resultados
  {cap: 6, cena: 6, modo: 0, pos: [-3, 30, 40], alvo: [-3, 2, 6], selo: 'g09',
    titulo: 'Experimento do reranker',
    corpo: '<p>26 perguntas, 32 evidências, os mesmos planos do Pesquisador em todos os braços. Altura = evidências encontradas.</p>' +
      li('Com 15 ou 10 candidatos, uma evidência se perde.', 'Convencional (perfil light): qualquer corte perde, fica com 30.', 'Grafo perde para a produção em qualquer número.')},
  {cap: 6, cena: 6, modo: 1, pos: [6, 20, 38], alvo: [2, 4, 12], selo: 'g09',
    titulo: '20 candidatos e Revisor desligado',
    corpo: li('<b>25/32 em 6,3 s:</b> o menor número que mantém as evidências, confirmado em 07/12 e 10/12.',
      '<b>Revisor:</b> 0 rodadas de correção nas 16 perguntas reais; a única correção foi num erro injetado de propósito.',
      'Custava de 1 a 9 s e uma chamada a mais ao Gemini. A validação automática das citações continua ligada.'),
    fala: 'Mais rápido, sem perder qualidade.'},
  {cap: 6, cena: 6, modo: 2, pos: [46, 20, 30], alvo: [46, 3, 2], selo: 'g09',
    titulo: '4 de 5 metas atingidas',
    corpo: tabela(['Meta', 'Resultado'], [['Hit@5 ≥ 0,80', '12/12; 88% no multiagente ✅'], ['Fundamentação ≥ 0,95', '46/46 fatos ✅'], ['Rastreabilidade 1,0', '16/16; 1,0 online ✅'],
      ['Ausência 1,0', '3/3 ✅'], ['Precisão ≥ 0,50', '28% antes do reranker ❌ virou o reranker']]),
    fala: 'A que faltou virou decisão.'},
  {cap: 6, cena: 6, modo: 2, pos: [60, 14, 26], alvo: [46, 3, 2], selo: 'g09',
    titulo: 'Erros, limitações e próximos passos',
    corpo: li('<b>Coloquiais:</b> vocabulário diferente dos documentos; o multiagente ajuda, mas oscila.',
      '<b>Localização</b> na busca documental fica em até 50%, por isso vai para o inventário do mapa.',
      '<b>Limitações:</b> p95 de ~30 s, amostra pequena (26 perguntas), dependência do Gemini (houve HTTP 503).',
      '<b>Próximos:</b> reranker int8, testar gpt-oss-20b na Groq, ampliar o gabarito com perguntas reais.')},

  {cap: 7, cena: 0, modo: 0, pos: [-70, 40, 66], alvo: [-12, 0, 0], selo: null, capa: true,
    titulo: 'Obrigado!', corpo: 'Grupo 09 · FCTE Campus', fala: 'Valeu, pessoal!'},
];
