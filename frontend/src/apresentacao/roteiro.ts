/* Roteiro da apresentação: cada passo diz o capítulo, a estação 3D, o modo da cena, a tomada da
   câmera e o texto do cartão. Conteúdo só do "apresentação gp 09.md" (Grupo 09), mais a parte
   comum aos dois grupos (o app), com o selo "Comum". Depois da demonstração vêm as partes
   específicas: Grupo 09 e o espaço do Grupo 04 (cartões tracejados para eles preencherem). */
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

export const CAPITULOS = ['Problema e proposta', 'IA no app', 'Arquitetura', 'Demonstração', 'Grupo 09 · RAG do campus', 'Grupo 04 · RUmo'];

const li = (...itens: string[]) => `<ul>${itens.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const tabela = (cab: string[], linhas: string[][]) =>
  `<table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

export const ROTEIRO: Passo[] = [
  {cap: 0, cena: 0, modo: 0, pos: [-14, 66, 118], alvo: [-26, 0, 6], selo: null, capa: true,
    titulo: 'Kampi', corpo: 'Um app para a vida no campus: mapa, aulas, RU e eventos, com IA do começo ao fim. Grupos 09 e 04.',
    fala: 'Oi! Eu guio vocês. Use → para avançar.'},

  // ===================== PARTE GERAL (comum aos dois grupos) =====================
  // 1 · Problema e proposta
  {cap: 1, cena: 1, modo: 0, pos: [0, 13, 34], alvo: [0, 6, 0], selo: 'comum',
    titulo: 'A vida no campus está espalhada',
    corpo: li('Onde fica a sala, o laboratório ou o serviço? O que tem no RU hoje? Quantas faltas ainda cabem? O que dá para cursar no próximo semestre?',
      'As respostas estão em páginas e PDFs da UnB e da FCTE, no SIGAA e no cardápio, com nomes que o estudante não conhece.',
      '<b>Público:</b> estudantes da FCTE (Gama), principalmente calouros, visitantes e a equipe que mapeia o campus.'),
    fala: 'Calouro sofre pra achar as coisas…'},
  {cap: 1, cena: 1, modo: 1, pos: [26, 16, 42], alvo: [12, 6, -5], selo: 'comum',
    titulo: 'A proposta: um app, um guia, dois RAGs',
    corpo: li('Mapa 3D do campus, aulas, faltas, RU, eventos e perfil num só lugar.',
      'O <b>Milton</b> responde com fonte, usando o RAG certo para cada assunto:',
      '<b>Grupo 09</b>: campus e serviços, com os documentos oficiais da UnB e da FCTE.',
      '<b>Grupo 04 (RUmo)</b>: curso, fluxo e RU.',
      'E a IA vai além do chat: fotos, moderação e o resumo do dia.'),
    fala: 'Um app, dois cérebros.'},

  // 2 · IA no app
  {cap: 2, cena: 2, modo: 0, pos: [0, 30, 58], alvo: [0, 5, 0], selo: 'comum',
    titulo: 'Muito mais que um chat',
    corpo: '<p>12 funções do app usam IA, em três famílias:</p>' + li('<b>Conversa</b>: o Milton, a busca e a fala do dia.',
      '<b>Visão</b>: fotos e documentos que viram dado (grade, cartaz, placa, sala, bandeja).',
      '<b>Cuidado</b>: moderação, resumos e proteção da privacidade.'),
    fala: 'Olha quanta coisa tem IA!'},
  {cap: 2, cena: 2, modo: 1, pos: [5, 10, 38], alvo: [5, 6, 6], selo: 'comum',
    titulo: 'Conversa',
    corpo: li('<b>Milton:</b> um roteador decide quem responde, entre o RAG do Grupo 09, o RUmo do Grupo 04, o inventário do mapa ou o dia do estudante.',
      '<b>Busca que entende frase:</b> “da biblioteca para o banheiro” vira rota; pergunta vira conversa com o Milton.',
      '<b>Fala do dia:</b> o Gemini resume aulas, RU e eventos. A grade só vai para o modelo pago, nunca para um gratuito.')},
  {cap: 2, cena: 2, modo: 2, pos: [5, 10, 38], alvo: [5, 6, 6], selo: 'comum',
    titulo: 'Visão: fotos que viram dado',
    corpo: li('<b>Grade por print ou PDF</b> do SIGAA: OCR local e Gemini, pelo RAG do Grupo 09.',
      '<b>Cartaz</b> → evento com título, data, local e temas.',
      '<b>Placa da sala</b> → “onde estou?”, com o andar que o GPS não sabe.',
      '<b>Foto da coleta</b> → categoria e objetos. É ela que responde “onde tem tomada?”.',
      '<b>Bandeja do RU</b> → itens do cardápio de hoje e tamanho da porção.')},
  {cap: 2, cena: 2, modo: 3, pos: [5, 10, 38], alvo: [5, 6, 6], selo: 'comum',
    titulo: 'Cuidado: IA que sugere, não decide',
    corpo: li('<b>Moderação</b> de comentários e eventos: regras e IA. Na dúvida, fica pendente para a equipe; a IA nunca remove sozinha.',
      '<b>Resumo das avaliações</b>: “o que falam daqui”, avisando que pode errar.',
      '<b>Privacidade</b>: rostos e placas borrados antes de a foto sair, e a foto não fica guardada. A pessoa confere tudo antes de publicar.',
      '<b>Telemetria por função</b>: chamadas, falhas, p95 e tokens de cada uso da IA.'),
    fala: 'A IA ajuda, gente confere.'},

  // 3 · Arquitetura geral
  {cap: 3, cena: 3, modo: 0, pos: [10, 92, 84], alvo: [12, 0, 2], selo: 'comum',
    titulo: 'Arquitetura geral',
    corpo: li('<b>App Kampi</b> (PWA) e <b>backend do app</b> no Render, com login Google e Supabase.',
      'O backend chama o <b>RAG de cada grupo</b> pelo mesmo contrato <b>/perguntar</b>, com o token só no servidor.',
      'Cada RAG roda na sua <b>VM Azure</b>; os traces dos dois vão para o mesmo <b>Databricks</b>.',
      'Fotos, moderação e a fala do dia vão direto ao <b>Gemini</b>.'),
    fala: 'Cada grupo cuida do seu RAG.'},
  {cap: 3, cena: 3, modo: 0, pos: [-30, 42, 36], alvo: [-28, 0, -4], selo: 'comum',
    titulo: 'Quem responde o quê',
    corpo: tabela(['Pergunta', 'Vai para'], [['“Onde fica a DASU e qual o horário?”', 'RAG do Grupo 09'], ['“O que tem no almoço do RU?”', 'RUmo (Grupo 04)'],
      ['“Quais disciplinas posso cursar?”', 'RUmo (Grupo 04)'], ['“Onde fica o LEMA?”', 'inventário do mapa'], ['“Onde tem tomada?”', 'objetos das fotos revisadas']]) +
      '<p class="fonte">Regras primeiro; quando elas não bastam, um LLM roteia.</p>'},
  {cap: 3, cena: 3, modo: 4, pos: [22, 66, 30], alvo: [22, 0, -16], selo: 'g09',
    titulo: 'Por dentro do RAG do Grupo 09',
    corpo: li('<b>Caddy</b> (HTTPS) recebe o <b>/perguntar</b> com Bearer e passa à <b>API FastAPI</b> no systemd.',
      'O <b>Pesquisador</b> (Gemini) divide e reformula a pergunta.',
      'A <b>busca híbrida</b> (E5 + BM25, fusão RRF) lê o Chroma: 453 trechos de 57 fontes oficiais.',
      'O <b>reranker</b> reordena 20 candidatos; o <b>Redator</b> (Gemini) cita cada afirmação; a <b>validação</b> confere as citações.',
      'Se a VM cair, o app usa a <b>reserva leve</b> no Render.'),
    fala: 'Olha a pergunta passando!'},
  {cap: 3, cena: 3, modo: 5, pos: [22, 66, 68], alvo: [22, 0, 20], selo: 'g04',
    titulo: 'Por dentro do RUmo (Grupo 04)',
    corpo: li('O <b>Orquestrador</b> decompõe a pergunta (regras e o classificador <b>d1-omni-600M</b>).',
      '<b>Agente RU</b> e <b>Agente Fluxo</b> rodam em paralelo.',
      'Datas, preços, alergênicos e pré-requisitos vêm de <b>ferramentas determinísticas</b>; o resto, da <b>busca híbrida</b> (bge-m3 + BM25) sobre 2.001 trechos de 56 fontes.',
      'O <b>Groq gpt-oss-20b</b> redige com citação, o <b>Validador</b> (sem LLM) confere valores e fontes e o <b>Sintetizador</b> junta tudo.'),
    fala: 'Dois agentes trabalhando juntos.'},

  // 4 · Demonstração
  {cap: 4, cena: 4, modo: 0, pos: [0, 30, 42], alvo: [0, 4, 0], selo: 'comum', demo: true,
    titulo: 'Demonstração: o app de verdade',
    corpo: 'Modo demonstração com grade, fluxo e eventos de exemplo, guardados só no navegador. As perguntas são reais.',
    fala: 'Olha onde clicar!'},

  // ===================== GRUPO 09 · RAG do campus =====================
  // G09 · problema e metas
  {cap: 5, cena: 1, modo: 1, pos: [26, 16, 42], alvo: [12, 6, -5], selo: 'g09',
    titulo: 'RAG do Grupo 09: só documento oficial',
    corpo: li('Nossa parte: campus e serviços. Onde fica um laboratório, o horário de um serviço, quem procurar no apoio estudantil.',
      'Cada documento vira trecho com fonte, página e seção.',
      'O LLM entende a pergunta e escreve a resposta. <b>O RAG é o que impede a invenção.</b>',
      '<b>Impacto:</b> resposta confiável e com fonte em segundos, e a sala aparece no mapa do app.'),
    fala: 'Agora, o RAG do Grupo 09.'},
  {cap: 5, cena: 1, modo: 2, pos: [0, 15, 38], alvo: [0, 6, 0], selo: 'g09',
    titulo: 'Por que LLM com RAG',
    corpo: tabela(['Entrega 3 · 15 perguntas', 'Gemini sozinho', 'Nosso RAG'], [
      ['Respondíveis cobertas', '4/12', '<b>12/12</b>'], ['Fatos inventados', '3', '<b>0</b>'], ['Citações rastreáveis', '0/9', '<b>16/16</b>']]),
    fala: 'Sozinho, o Gemini inventou 3 fatos.'},
  {cap: 5, cena: 1, modo: 3, pos: [0, 17, 36], alvo: [0, 6, 2], selo: 'g09',
    titulo: 'Critério de sucesso, definido antes de medir',
    corpo: tabela(['Meta', 'Alvo'], [['Hit@5: evidência certa entre os 5 trechos', '≥ 0,80'], ['Fundamentação', '≥ 0,95'], ['Rastreabilidade da citação', '1,0'],
      ['Reconhecer ausência', '1,0'], ['Precisão dos trechos', '≥ 0,50']]) + '<p class="fonte">backend/avaliacao/gabarito.json</p>'},

  // G09 · arquitetura do RAG
  {cap: 5, cena: 3, modo: 1, pos: [4, 28, 0], alvo: [4, 2, -42], selo: 'g09',
    titulo: 'Ingestão: scripts 01 a 07',
    corpo: li('Baixa as fontes oficiais e extrai o texto preservando página e seção.',
      'Valida o catálogo: <b>62 fontes aprovadas, 57 indexáveis</b>.',
      'Quebra em <b>453 trechos</b>, gera embeddings E5 e grava no Chroma.')},
  {cap: 5, cena: 3, modo: 2, pos: [10, 38, -16], alvo: [10, 2, -72], selo: 'g09',
    titulo: 'Consulta: do pedido à resposta citada',
    corpo: li('O <b>Pesquisador</b> planeja subconsultas.',
      'A <b>busca híbrida</b> (E5 densa + BM25, fusão RRF) recupera.',
      'O <b>reranker</b> reordena 20 candidatos.',
      'O <b>Redator</b> responde só com os trechos e cita cada afirmação; as citações são conferidas antes de sair.',
      'Perguntas de lugar usam o inventário do mapa.'),
    fala: 'Cada afirmação sai com a fonte.'},
  {cap: 5, cena: 3, modo: 2, pos: [16, 34, -38], alvo: [6, 2, -72], selo: 'g09',
    titulo: 'Papel de cada modelo',
    corpo: tabela(['Componente', 'Modelo'], [['Embeddings', 'multilingual-e5-small (local, revisão fixa)'], ['Lexical', 'BM25: nomes, siglas e salas'],
      ['Reranker', 'mmarco-mMiniLMv2-L12 cross-encoder (local)'], ['Pesquisador', 'Gemini 3.5 Flash-Lite'], ['Redator', 'Gemini 3.5 Flash-Lite, saída em JSON'],
      ['Leitura de grade', 'OCR + Gemini (visão)']])},
  {cap: 5, cena: 3, modo: 3, pos: [0, 9, -76], alvo: [0, 4.5, -104], selo: 'g09',
    titulo: 'Decisões, todas medidas',
    corpo: li('Multiagente: recall de <b>69% para 85%</b>.', 'Reranker com <b>20 candidatos</b>: o menor que não perde evidência.',
      'Revisor e grafo <b>desligados</b>.', 'E5 small cabe na VM de 4 GB; Gemini por API sai mais barato que GPU.'),
    fala: 'Nada aqui foi no chute.'},

  // G09 · produção, automação e custos
  {cap: 5, cena: 5, modo: 0, pos: [0, 20, 40], alvo: [0, 4, 0], selo: 'g09',
    titulo: 'Deploy',
    corpo: tabela(['Peça', 'Onde'], [['RAG completo', 'VM Azure Standard_B2als_v2 (2 vCPU, 4 GB), systemd atrás do Caddy'],
      ['RAG light (reserva)', 'Render, imagem Docker do perfil light'], ['Observabilidade', 'Databricks (MLflow gerenciado)']])},
  {cap: 5, cena: 5, modo: 0, pos: [26, 18, 36], alvo: [6, 5, 0], selo: 'g09',
    titulo: 'Containers: onde fazem sentido',
    corpo: li('O Dockerfile (dois estágios, perfis light e full) é montado no CI a cada push e roda a reserva no Render.',
      'O RAG completo roda no systemd, de propósito: a VM de 4 GB carrega os modelos (~940 MB) e o índice uma vez só.',
      'O deploy troca só o código, em cerca de 10 s.',
      'Container gerenciado sempre ligado cobraria o mês inteiro, e partir a frio recarregaria os modelos.')},
  {cap: 5, cena: 5, modo: 1, pos: [4, 28, 24], alvo: [4, 2, -34], selo: 'g09',
    titulo: 'CI/CD no GitHub Actions',
    corpo: li('<b>CI em todo push:</b> testes no Python 3.12 e 3.13, integridade catálogo × trechos × gabarito, <b>portão de qualidade da busca</b> (hit@5, recall e MRR), imagem Docker, segredos e dependências.',
      '<b>CD só com o CI verde:</b> SSH com chave restrita ao script, reindexa só se precisar, espera o /health com o commit novo e <b>volta sozinho</b> se falhar. Smoke test com 5 perguntas.'),
    fala: 'Se quebrar, volta sozinho.'},
  {cap: 5, cena: 5, modo: 2, pos: [46, 20, 18], alvo: [46, 6, -30], selo: 'g09',
    titulo: 'Custos: US$ 27/mês + US$ 1,18 por mil perguntas',
    corpo: li('VM: US$ 0,0376/h ≈ <b>US$ 27/mês</b>.', 'Gemini: <b>US$ 0,0012 por pergunta</b> (US$ 0,067 nas 57 perguntas da última semana).',
      'Render, Supabase, Databricks e Actions: US$ 0.',
      '<b>Construir × comprar:</b> compramos o LLM, a observabilidade e o banco; construímos busca, reranker e deploy. Só o Azure AI Search Basic custaria <b>US$ 74/mês</b>.')},

  // G09 · monitoramento, drift e retreino
  {cap: 5, cena: 6, modo: 0, pos: [2, 18, 38], alvo: [0, 7, 0], selo: 'g09',
    titulo: 'Um trace por pergunta',
    corpo: li('<b>fcte-campus-rag</b>: passos, tempo, tokens e custo em US$, com filtros por origem e modo.',
      '<b>fcte-campus-ci</b>: portão de recuperação a cada push, resumo semanal do uso real e avaliação online com 31 perguntas na API publicada.')},
  {cap: 5, cena: 6, modo: 1, pos: [-23, 18, 8], alvo: [-23, 6, -30], selo: 'g09',
    titulo: 'Uso real da última semana',
    corpo: li('p50 <b>15 s</b> · p95 <b>29,6 s</b> · p99 <b>32,9 s</b>.', 'Cerca de <b>2.500 tokens</b> por pergunta.')},
  {cap: 5, cena: 6, modo: 2, pos: [4, 14, -8], alvo: [4, 6, -34], selo: 'g09',
    titulo: 'Alertas viram issue no GitHub',
    corpo: li('<b>Saúde, a cada 30 min:</b> RAG, RUmo e app; a issue fecha sozinha quando o serviço volta.', '<b>Drift semanal:</b> relatório com a métrica que desviou.',
      '<b>Portão de qualidade:</b> o CI fica vermelho e o deploy não acontece.', '<b>Deploy:</b> rollback automático se o /health não subir.'),
    fala: 'Plim! Alguém vai ser avisado.'},
  {cap: 5, cena: 6, modo: 3, pos: [46, 24, 4], alvo: [46, 5, -32], selo: 'g09',
    titulo: 'Detecção de drift',
    corpo: tabela(['Tipo', 'Sinal', 'Limite'], [['Qualidade', 'rastreabilidade, fonte, recusa; hit@5, recall, MRR', 'queda > 0,10'], ['Desempenho', 'latência p95', 'alta > 50%'],
      ['Uso e custo', 'tokens e custo por pergunta', 'alta > 50%']]) + '<p>Semana atual contra a média das 4 anteriores. Como as perguntas da avaliação são fixas, uma queda isola a mudança do <b>modelo ou da base</b>.</p>'},
  {cap: 5, cena: 6, modo: 4, pos: [-44, 26, -38], alvo: [-44, 2, -72], selo: 'g09',
    titulo: 'Retreino: por que não agora',
    corpo: li('<b>Pouco dado:</b> 453 trechos e 26 perguntas com evidência; treinar decora o gabarito.',
      '<b>Avaliação sem folga:</b> as perguntas que medem seriam as mesmas de treino.',
      '<b>O que pesa já se resolve sem treino:</b> o Pesquisador reformula e o reranker ordena.')},
  {cap: 5, cena: 6, modo: 4, pos: [-28, 20, -46], alvo: [-44, 2, -72], selo: 'g09',
    titulo: 'Plano de retreino',
    corpo: li('<b>Coletar</b> pares reais dos traces com uma marcação útil/não.', '<b>Ampliar</b> com perguntas sintéticas, sempre com um teste separado.',
      '<b>Treinar</b> o E5-small com algumas centenas de pares.', '<b>Só publicar se passar</b>: experimento, portão do CI e avaliação online, com revisão fixa para voltar.'),
    fala: 'Quando tiver dado, a gente treina.'},

  // G09 · avaliação e resultados
  {cap: 5, cena: 7, modo: 0, pos: [-3, 42, 36], alvo: [-3, 0, 6], selo: 'g09',
    titulo: 'Experimento do reranker',
    corpo: '<p>26 perguntas, 32 evidências, os mesmos planos do Pesquisador em todos os braços. Altura = evidências encontradas.</p>' +
      li('Com 15 ou 10 candidatos, uma evidência se perde.', 'Convencional (perfil light): qualquer corte perde, fica com 30.', 'Grafo perde para a produção em qualquer número.')},
  {cap: 5, cena: 7, modo: 1, pos: [6, 20, 38], alvo: [2, 4, 12], selo: 'g09',
    titulo: '20 candidatos e Revisor desligado',
    corpo: li('<b>25/32 em 6,3 s:</b> o menor número que mantém as evidências, confirmado em 07/12 e 10/12.',
      '<b>Revisor:</b> 0 rodadas de correção nas 16 perguntas reais; a única correção foi num erro injetado de propósito.',
      'Custava de 1 a 9 s e uma chamada a mais ao Gemini. A validação automática das citações continua ligada.'),
    fala: 'Mais rápido, sem perder qualidade.'},
  {cap: 5, cena: 7, modo: 2, pos: [46, 20, 30], alvo: [46, 3, 2], selo: 'g09',
    titulo: '4 de 5 metas atingidas',
    corpo: tabela(['Meta', 'Resultado'], [['Hit@5 ≥ 0,80', '12/12; 88% no multiagente ✅'], ['Fundamentação ≥ 0,95', '46/46 fatos ✅'], ['Rastreabilidade 1,0', '16/16; 1,0 online ✅'],
      ['Ausência 1,0', '3/3 ✅'], ['Precisão ≥ 0,50', '28% antes do reranker ❌ virou o reranker']]),
    fala: 'A que faltou virou decisão.'},
  {cap: 5, cena: 7, modo: 2, pos: [60, 14, 26], alvo: [46, 3, 2], selo: 'g09',
    titulo: 'Erros, limitações e próximos passos',
    corpo: li('<b>Coloquiais:</b> vocabulário diferente dos documentos; o multiagente ajuda, mas oscila.',
      '<b>Localização</b> na busca documental fica em até 50%, por isso vai para o inventário do mapa.',
      '<b>Limitações:</b> p95 de ~30 s, amostra pequena (26 perguntas), dependência do Gemini (houve HTTP 503).',
      '<b>Próximos:</b> reranker int8, testar gpt-oss-20b na Groq, ampliar o gabarito com perguntas reais.')},

  // ===================== GRUPO 04 · RUmo (docs do residencia-grupo-4) =====================
  // RUmo · problema e proposta
  {cap: 6, cena: 8, modo: 0, pos: [0, 30, 46], alvo: [0, 2, -2], selo: 'g04',
    titulo: 'RUmo: o que comer e o que cursar',
    corpo: li('A informação é oficial, mas está <b>espalhada</b> (CAD, DAC, DDS, SAA, coordenações), em <b>formatos difíceis</b> (cardápio em PDF, fluxograma só em imagem), é <b>longa</b>, <b>muda toda semana</b> e <b>depende do perfil</b> (grupo I a IV, curso e ingresso).',
      'Sem ela, o estudante pergunta no WhatsApp e recebe resposta errada.',
      '<b>Público:</b> estudantes das cinco engenharias da FCTE e do PPGEB.',
      '<b>Impacto:</b> alimentação e curso em dia são fatores de permanência (PNAES, Lei 14.914/2024).'),
    fala: 'Agora, o RUmo do Grupo 04!'},
  {cap: 6, cena: 8, modo: 1, pos: [0, 15, 40], alvo: [0, 6, 0], selo: 'g04',
    titulo: 'Por que LLM com RAG',
    corpo: li('No primeiro protótipo, um modelo pequeno disse que o almoço custava <b>R$ 10,00</b>; o valor oficial é <b>R$ 4,50</b>.') +
      tabela(['Entrega 3', 'LLM sozinho', 'RUmo'], [['Alucinação numérica', '0,26', '<b>0,00</b>'], ['Fidelidade (RAGAS)', '0,00', '<b>0,97</b>'], ['Citação válida', '0,00', '<b>0,92</b>'], ['ROUGE-L', '0,24', '<b>0,42</b>']]),
    fala: 'Sem RAG, o preço sai inventado.'},
  {cap: 6, cena: 8, modo: 0, pos: [-30, 26, 36], alvo: [-6, 2, -2], selo: 'g04',
    titulo: 'Critério de sucesso',
    corpo: tabela(['Meta (Entrega 1)', 'Alvo'], [['Hit@1 · Hit@5 · MRR', '≥ 0,80 · ≥ 0,90 · ≥ 0,85'], ['Citação válida (ALCE)', '≥ 0,95'], ['Fidelidade (RAGAS)', '≥ 0,90'],
      ['Valores sem fonte', '0'], ['Recusa fora da base', '1,0'], ['Completude multi-hop', '≥ 0,85']])},
  // RUmo · arquitetura (mesma estação da arquitetura geral, tampa do Grupo 04 aberta)
  {cap: 6, cena: 3, modo: 5, pos: [22, 66, 68], alvo: [22, 0, 20], selo: 'g04',
    titulo: 'Arquitetura e fluxo de dados',
    corpo: li('<b>Ingestão:</b> 58 fontes no catálogo, 56 indexadas; extração de PDF, HTML e tabelas; chunking estruturado em <b>2.001 trechos</b>.',
      '<b>Índice:</b> ChromaDB (HNSW, cosseno) com bge-m3 de 1.024 dimensões, mais BM25, fundidos por RRF (k = 60).',
      '<b>Consulta:</b> decomposição → agentes em paralelo → ferramentas antes do RAG → redação → validação → síntese com numeração [n] única.',
      '<b>Perfil no navegador:</b> grupo do RU, curso e turmas ficam no aparelho; o comprovante do SIGAA é lido só em memória.')},
  {cap: 6, cena: 3, modo: 5, pos: [30, 50, 62], alvo: [24, 0, 20], selo: 'g04',
    titulo: 'Papel de cada modelo',
    corpo: tabela(['Componente', 'Modelo e função'], [['Embeddings', 'BAAI/bge-m3: busca por significado'], ['Lexical', 'BM25 com sinônimos: datas, códigos, valores'],
      ['Roteamento', 'LiquidAI/d1-omni-600M: decompõe e roteia (limiar 0,60)'], ['Redação', 'openai/gpt-oss-20b na Groq (local: Qwen2.5-7B)'],
      ['Validador', 'regras, sem LLM: valores e citações'], ['Fallback', 'modo extrativo determinístico'], ['Alergênicos', 'leitura visual dos ícones do cardápio']])},
  {cap: 6, cena: 3, modo: 5, pos: [12, 52, 64], alvo: [18, 0, 20], selo: 'g04',
    titulo: 'Decisões e alternativas',
    corpo: tabela(['Decisão', 'Por quê'], [['bge-m3 em vez de e5-base', 'Hit@1 0,969 contra 0,875 em português'], ['Busca híbrida', 'o vetor erra datas e códigos; BM25 acerta'],
      ['Grafo para pré-requisitos', 'o LLM falhava no encadeamento em cascata'], ['Validador sem LLM', 'sem latência extra e sem alucinar ao conferir'],
      ['gpt-oss-20b na Groq', '1,4–1,9 s por resposta; o modelo pequeno inventava'], ['VM em vez de HF Spaces ou Container Apps', 'plano pago no HF; 403 no GHCR; sem partida a frio']])},
  // RUmo · demonstração
  {cap: 6, cena: 8, modo: 0, pos: [22, 20, 30], alvo: [4, 2, -4], selo: 'g04',
    titulo: 'Demonstração',
    corpo: li('No passeio pelo app, o <b>Fluxograma</b> e as perguntas sobre o RU vêm do RUmo.',
      'Jornada completa validada em produção pelo app: Milton com fontes e trace, cartão proativo, RU, Minha Semana e Fluxograma.',
      '<b>22/22</b> verificações do smoke test em produção e <b>415</b> testes automatizados.')},
  // RUmo · produção, automação e custos
  {cap: 6, cena: 8, modo: 2, pos: [-4, 22, 34], alvo: [-4, 3, 0], selo: 'g04',
    titulo: 'Deploy e containers',
    corpo: li('<b>VM Azure Standard_B2s_v2</b> (2 vCPU, 8 GiB) com 3 containers: <b>rumo-api</b>, <b>Caddy</b> (HTTPS) e <b>Watchtower</b>.',
      'Imagem em <b>2 camadas no GHCR</b>: a base pesada (torch, ChromaDB, pesos do bge-m3 e do d1-omni) muda pouco; a da aplicação sai em 2–3 min, contra ~60 min antes.',
      'O Watchtower checa o GHCR a cada 120 s e troca o container sozinho.',
      '<b>Reserva leve</b> no Render: BM25 em 512 MB.'),
    fala: 'Atualiza sozinho a cada push.'},
  {cap: 6, cena: 8, modo: 2, pos: [-8, 26, 42], alvo: [-6, 3, 0], selo: 'g04',
    titulo: 'CI/CD e custos',
    corpo: li('<b>CI:</b> 415 testes (Python e Node) e o <b>portão de recuperação BM25</b> a cada PR (hit@1 0,906 · hit@5 1,000 · MRR 0,936).',
      '<b>CD:</b> docker-base e docker-api publicam no GHCR; o Watchtower implanta.') +
      tabela(['Item', 'Custo'], [['VM B2s_v2 (Chile Central)', 'US$ 0,116/h ≈ US$ 85/mês, coberta pelo Azure for Students'], ['Groq gpt-oss-20b', 'US$ 0,075 / 0,30 por milhão de tokens (entrada / saída)'],
        ['GHCR, Render, Pages, Actions', 'US$ 0']]) + '<p class="fonte">Compram o LLM (Groq); constroem busca, agentes, validador e deploy.</p>'},
  // RUmo · monitoramento, drift e retreino
  {cap: 6, cena: 8, modo: 3, pos: [0, 22, 42], alvo: [0, 4, 4], selo: 'g04',
    titulo: 'Logs, métricas e alertas',
    corpo: li('<b>Uma linha JSON por requisição</b>, sem PII: id, rota, status, latência, backend usado, se degradou e o tipo do erro.',
      '<b>/saude</b> com backend, chunks, agentes e estado do cardápio; <b>trace</b> por pergunta com subperguntas, rotas e tempos.',
      'Traces no Databricks (<b>/Shared/rumo-rag</b>); resumo semanal e avaliação online com as 32 perguntas-ouro em <b>/Shared/rumo-ci</b>.',
      '<b>Alertas:</b> saúde a cada 30 min, drift semanal e portão de recuperação no CI.')},
  {cap: 6, cena: 8, modo: 3, pos: [8, 22, 40], alvo: [2, 4, 4], selo: 'g04',
    titulo: 'Drift e atualização',
    corpo: li('<b>Drift:</b> a semana atual contra a média das 4 anteriores, em qualidade (avaliação online), latência e custo.',
      '<b>O que muda é a base:</b> o cardápio é sincronizado toda semana com trava e espera entre tentativas; se a coleta falhar, o agente avisa em vez de responder com dado velho.',
      '<b>Sem retreino de modelo:</b> fontes novas entram pelo catálogo e pelo índice, e só publicam se o portão do CI passar.')},
  // RUmo · avaliação e resultados
  {cap: 6, cena: 8, modo: 4, pos: [0, 18, 40], alvo: [0, 5, 0], selo: 'g04',
    titulo: 'Recuperação: 32 perguntas-ouro',
    corpo: tabela(['Configuração', 'Hit@1', 'Hit@5', 'MRR'], [['BM25', '0,906', '0,969', '0,932'], ['e5-base híbrida', '0,906', '1,000', '0,944'], ['bge-m3 vetorial', '0,969', '1,000', '0,984'],
      ['<b>bge-m3 híbrida (final)</b>', '0,938', '1,000', '0,969']]) + '<p class="fonte">Híbrida mesmo com MRR menor: o vetor puro falha em datas e códigos.</p>'},
  {cap: 6, cena: 8, modo: 4, pos: [24, 14, 30], alvo: [6, 4, 0], selo: 'g04',
    titulo: 'Resultados × metas',
    corpo: tabela(['Meta', 'Resultado'], [['Hit@1 · Hit@5 · MRR', '0,938 · 1,000 · 0,969 ✅'], ['Fidelidade ≥ 0,90', '0,97 ✅'], ['Valores sem fonte = 0', '0 ✅'],
      ['Completude multi-hop ≥ 0,85', '0,90 ✅ (segundo tema: 0% → 100% com reescrita)'], ['Citação válida ≥ 0,95', '0,92 ❌ ajustar'], ['Recusa fora da base = 1,0', '0,00 ❌ ajustar']]),
    fala: 'Quatro metas batidas, duas a ajustar.'},
  {cap: 6, cena: 8, modo: 4, pos: [-4, 22, 46], alvo: [2, 4, 0], selo: 'g04',
    titulo: 'Erros e limitações',
    corpo: li('<b>Raciocínio em cascata:</b> o RAG achava Cálculo 1 → Cálculo 2, mas esquecia o 3º semestre; resolvido com o grafo curricular.',
      '<b>Vocabulário não literal:</b> “doença celíaca” contra “dietas especializadas” na fonte.',
      '<b>Fluxogramas em imagem</b> usam transcrição auditada; PDFs escaneados são recusados.',
      '<b>Sem calorias:</b> o RU não publica ficha técnica (confirmado pela DRU).')},

  {cap: 7, cena: 0, modo: 0, pos: [10, 60, 110], alvo: [-30, 0, 0], selo: null, capa: true,
    titulo: 'Obrigado!', corpo: 'Grupo 09 · Grupo 04', fala: 'Valeu, pessoal!'},
];
