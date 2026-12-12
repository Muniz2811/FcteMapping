# Apresentação do Grupo 04: quem fala o quê

Apresentam: **Maykon, Gabriel, Keila e Gabriella** (a Kyara não apresenta).
Conteúdo: **o app Kampi** (parte comum) e **o RUmo, o RAG do Grupo 04**.
Os slides são os da apresentação 3D (`/apresentacao.html`), na ordem em que já estão.
**Pule o capítulo "Grupo 09, RAG do campus"**: quem apresenta é o outro grupo.

Cada um aparece duas vezes, em blocos curtos, e cada bloco puxa para o próximo. O tempo é aproximado
(cerca de 25 min no total, com a demonstração ao vivo).

| # | Quem | Bloco | Slides | Tempo |
|---|---|---|---|---|
| 1 | **Maykon** | Abertura e o app | Capa → "Cuidado: IA que sugere, não decide" (7) | 5 min |
| 2 | **Keila** | Arquitetura do app | "Arquitetura geral", "Quem responde o quê", "Por dentro do RUmo" (3) | 2,5 min |
| 3 | **Maykon** | Demonstração ao vivo | "Demonstração: o app de verdade" | 4 min |
| 4 | **Gabriella** | RUmo: problema e metas | "RUmo: o que comer e o que cursar", "Por que LLM com RAG", "Critério de sucesso" (3) | 3 min |
| 5 | **Gabriel** | RUmo: arquitetura e produção | "Arquitetura e fluxo de dados" → "CI/CD e custos" (6) | 5 min |
| 6 | **Keila** | RUmo: monitoramento e recuperação | "Logs, métricas e alertas", "Drift e atualização", "Recuperação: 32 perguntas-ouro" (3) | 2,5 min |
| 7 | **Gabriella** | Resultados e fechamento | "Resultados × metas", "Erros e limitações", "Obrigado!" (3) | 2,5 min |

O critério da divisão foi o componente de cada um no RUmo: Maykon é dono da integração (fez o app e o
contrato `/perguntar`). Gabriel cuida do orquestrador, da API multiagente e da publicação. Keila fez os
agentes e a recuperação. Gabriella fez a avaliação.

---

## 1. Maykon: abertura e o app

**Capa (Kampi)**
> Boa tarde! Somos o Grupo 04. Nosso trabalho tem duas partes: o **Kampi**, um app para a vida no
> campus, que fizemos junto com o Grupo 09, e o **RUmo**, o nosso RAG, que responde sobre o RU e sobre o
> curso dentro desse app.

**A vida no campus está espalhada**
> Quem é calouro na FCTE conhece bem estas perguntas: onde fica a sala, o que tem no RU hoje, quantas
> faltas ainda cabem, o que dá para cursar no próximo semestre. A resposta existe, mas está espalhada
> em páginas e PDFs da UnB, no SIGAA e no cardápio, e com nomes que o estudante nem conhece. O público é
> esse: estudantes da FCTE, principalmente calouros e visitantes.

**A proposta: um app, um guia, dois RAGs**
> A proposta é juntar tudo num app só: o mapa 3D do campus, as aulas, as faltas, o RU, os eventos e o
> perfil. E um guia, o Milton, que responde com fonte usando o RAG certo para cada assunto. Campus e
> serviços vão para o RAG do Grupo 09. **Curso, fluxo e RU vêm para o RUmo, o nosso.**

**Muito mais que um chat**
> Só que a IA no Kampi não fica só no chat. São 12 funções do app que usam IA, em três famílias:
> conversa, visão e cuidado.

**Conversa**
> Na conversa, um roteador decide quem responde cada pergunta: o RAG do 09, o RUmo, o inventário do mapa
> ou o dia do estudante. A busca entende frase: "da biblioteca para o banheiro" vira rota. E tem a fala
> do dia, um resumo de aulas, RU e eventos. A grade do aluno só vai para um modelo pago, nunca para um
> gratuito.

**Visão: fotos que viram dado**
> Na visão, a foto vira dado: o print da grade do SIGAA vira as aulas, o cartaz vira evento, a placa da
> sala responde "onde estou" com o andar, que o GPS não sabe, e a foto da bandeja do RU reconhece os itens
> do cardápio do dia.

**Cuidado: IA que sugere, não decide**
> E no cuidado, a regra é: a IA sugere, gente decide. A moderação nunca remove nada sozinha, porque na
> dúvida fica pendente para a equipe. Rostos e placas são borrados antes de a foto sair. E medimos cada
> uso da IA: chamadas, falhas, latência e tokens. Agora a Keila mostra como isso se liga por dentro.

---

## 2. Keila: arquitetura do app

**Arquitetura geral**
> Por trás, são três camadas. O app é um PWA, e o backend dele roda no Render, com login Google e
> Supabase. O backend chama o RAG de cada grupo pelo mesmo contrato, o `/perguntar`, e o token fica só no
> servidor, nunca no celular. Cada RAG roda na sua VM Azure, e os traces dos dois vão para o mesmo
> Databricks. As fotos, a moderação e a fala do dia vão direto ao Gemini.

**Quem responde o quê**
> Na prática é assim: "onde fica a DASU" vai para o Grupo 09. "O que tem no almoço do RU" e "quais
> disciplinas posso cursar" vêm para o RUmo. Lugar do mapa vai para o inventário. O roteamento usa regras
> primeiro e, quando elas não bastam, um LLM decide.

**Por dentro do RUmo**
> E quando a pergunta chega no RUmo, o Orquestrador quebra a pergunta em partes. O Agente RU e o Agente
> Fluxo rodam em paralelo. Data, preço, alergênico e pré-requisito vêm de ferramentas determinísticas, sem
> LLM, e o resto vem da busca híbrida. Depois o LLM redige com citação, o Validador confere os valores e
> as fontes, e o Sintetizador junta tudo. O Maykon vai mostrar isso funcionando no app.

---

## 3. Maykon: demonstração ao vivo

**Demonstração: o app de verdade**
> Vou ligar o modo demonstração: ele traz grade, fluxo e eventos de exemplo, guardados só no navegador.
> As perguntas são reais.

Roteiro sugerido (cerca de 4 min):
1. **Início:** o resumo do dia e a agenda da semana, com cada cartão na cor do seu módulo.
2. **RU:** o cardápio de hoje e a pergunta ao Milton *"Quanto custa o almoço?"*, que é respondida pelo
   RUmo com a fonte (R$ 4,50).
3. **Fluxograma:** *"Quais disciplinas posso cursar?"*, com os pré-requisitos vindos do grafo do RUmo.
4. **Mapa:** a busca "da biblioteca para o banheiro", que vira rota.
5. **Fechamento:** *"Essas respostas de RU e curso vêm do nosso RAG. A Gabriella explica por que ele
   existe."*

> Plano B: se a rede cair, o RUmo tem uma reserva leve no Render, e o app avisa em vez de inventar.

---

## 4. Gabriella: RUmo, problema e metas

**RUmo: o que comer e o que cursar**
> O RUmo responde duas coisas: o que comer e o que cursar. A informação é oficial, mas está espalhada
> entre CAD, DAC, DDS, SAA e coordenações, e em formatos difíceis: o cardápio é PDF, o fluxograma é
> imagem. Além disso ela é longa, muda toda semana e depende do perfil: grupo do RU de I a IV, curso e
> ingresso. Sem isso, o estudante pergunta no WhatsApp e recebe resposta errada. O público são as cinco
> engenharias da FCTE e o PPGEB. E o impacto é na permanência: alimentação e curso em dia estão no PNAES
> e na Lei 14.914 de 2024.

**Por que LLM com RAG**
> E por que RAG? No primeiro protótipo, um modelo pequeno disse que o almoço custava R$ 10,00, e o valor
> oficial é R$ 4,50. Na Entrega 3 comparamos o LLM sozinho com o RUmo: a alucinação numérica caiu de
> 0,26 para **zero**, a fidelidade foi de 0 para **0,97** e a citação válida de 0 para **0,92**.

**Critério de sucesso**
> Definimos as metas na Entrega 1, antes de medir: Hit@1 de pelo menos 0,80, Hit@5 de 0,90 e MRR de 0,85.
> Citação válida de 0,95, fidelidade de 0,90, **nenhum valor sem fonte**, recusa de tudo o que está fora
> da base e completude de 0,85 nas perguntas compostas. O Gabriel mostra como chegamos nisso.

---

## 5. Gabriel: RUmo, arquitetura e produção

**Arquitetura e fluxo de dados**
> A base tem 58 fontes no catálogo, 56 indexadas, extraídas de PDF, HTML e tabelas, com chunking
> estruturado em 2.001 trechos. O índice é ChromaDB com bge-m3, mais BM25, fundidos por RRF. Na consulta,
> a sequência é: decompor, rodar os agentes em paralelo, chamar as ferramentas antes do RAG, redigir,
> validar e sintetizar, com uma numeração de citação única. E o perfil do estudante, ou seja, o grupo do
> RU, o curso e as turmas, fica no aparelho. O comprovante do SIGAA é lido só em memória.

**Papel de cada modelo**
> Cada modelo tem um papel: o bge-m3 busca por significado e o BM25 com sinônimos pega datas, códigos e
> valores. O d1-omni-600M decompõe e roteia, e a redação é do gpt-oss-20b na Groq. O Validador é feito de
> regras, sem LLM. Se o LLM cair, há um modo extrativo determinístico.

**Decisões e alternativas**
> Cada escolha foi medida. Usamos o bge-m3 no lugar do e5 porque o Hit@1 foi de 0,875 para 0,969 em
> português. A busca é híbrida porque o vetor erra datas e códigos. Os pré-requisitos ficam num grafo
> porque o LLM errava o encadeamento em cascata. O validador não usa LLM para não somar latência nem
> alucinar ao conferir. E escolhemos a VM em vez de HF Spaces ou Container Apps para não ter partida a
> frio.

**Demonstração (RUmo)**
> O que o Maykon mostrou validamos em produção: o Milton com fonte e trace, o cartão proativo, o RU, a
> Minha Semana e o Fluxograma. Foram 22 de 22 verificações no smoke test e 415 testes automatizados.

**Deploy e containers**
> Em produção é uma VM Azure B2s_v2 com três containers: a API, o Caddy para HTTPS e o Watchtower. A
> imagem tem duas camadas no GHCR: a base pesada, com torch e os pesos dos modelos, muda pouco, então a da
> aplicação sai em 2 a 3 minutos (antes levava cerca de uma hora). O Watchtower confere o GHCR a cada 120
> segundos e troca o container sozinho.

**CI/CD e custos**
> O CI roda os 415 testes e um portão de recuperação a cada PR. Se a busca piorar, não publica. Quanto
> ao custo: a VM sai por cerca de US$ 85 por mês, coberta pelo Azure for Students, e a Groq cobra centavos
> por milhão de tokens. O resto custa zero. Compramos o LLM e construímos a busca, os agentes, o validador
> e o deploy. A Keila conta como a gente acompanha isso no dia a dia.

---

## 6. Keila: monitoramento e recuperação

**Logs, métricas e alertas**
> Cada requisição gera uma linha JSON **sem dado pessoal**, com rota, status, latência, qual backend
> respondeu e se degradou. Toda pergunta gera um trace com as subperguntas e os tempos, que vai para o
> Databricks. Toda semana roda uma avaliação online com as 32 perguntas-ouro. E tem alerta: saúde a cada
> 30 minutos, drift toda semana e o portão no CI.

**Drift e atualização**
> Para drift, comparamos a semana atual com a média das quatro anteriores, em qualidade, latência e
> custo. No RUmo o que muda é a base, não o modelo: o cardápio é sincronizado toda semana, e se a coleta
> falhar o agente avisa, em vez de responder com dado velho. Não retreinamos modelo: fonte nova entra pelo
> catálogo e só publica se o portão passar.

**Recuperação: 32 perguntas-ouro**
> Testamos quatro configurações nas 32 perguntas-ouro. O bge-m3 só com vetor teve o maior MRR, mas
> ficamos com o **híbrido**, que tem Hit@1 de 0,938, Hit@5 de 1,0 e MRR de 0,969, porque o vetor puro falha
> justamente em data e código, que é o que mais se pergunta no RU. A Gabriella fecha com os resultados.

---

## 7. Gabriella: resultados e fechamento

**Resultados × metas**
> Batemos quatro metas: recuperação (0,938, 1,0 e 0,969), fidelidade de 0,97, zero valores sem fonte e
> completude de 0,90 nas perguntas compostas. O segundo tema dessas perguntas foi de 0% para 100% com a
> reescrita. Duas ficaram abaixo: a citação válida, com 0,92 contra a meta de 0,95, e a recusa fora da base.
> Essas duas são o nosso próximo ajuste.

**Erros e limitações**
> Os erros nos ensinaram. O RAG achava Cálculo 1 → Cálculo 2, mas esquecia o terceiro semestre, e por
> isso criamos o grafo curricular. Também há vocabulário que não é literal: "doença celíaca" na pergunta
> e "dietas especializadas" na fonte. Os fluxogramas em imagem usam transcrição auditada, e PDF escaneado
> é recusado. E não damos calorias porque o RU não publica ficha técnica, o que a DRU confirmou.

**Obrigado!**
> Esse foi o Kampi com o RUmo: um app só, com respostas oficiais e com fonte. Obrigado! Ficamos abertos
> para perguntas.

---

### Perguntas prováveis: quem responde

| Assunto | Quem |
|---|---|
| App, integração, contrato `/perguntar`, privacidade | Maykon |
| Orquestrador, modelos, deploy, CI/CD, custos | Gabriel |
| Agentes, busca híbrida, monitoramento, drift | Keila |
| Métricas, metas, avaliação, limitações | Gabriella |
