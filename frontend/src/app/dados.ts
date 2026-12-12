/* Dados de exemplo das telas do Figma que ainda não têm backend. Só aparecem no modo
   protótipo (prototipo.ts). Quando cada parte ganhar API, a tela troca a fonte daqui. */

export const CURSOS = ['Engenharia de Software', 'Engenharia Eletrônica', 'Engenharia de Energia', 'Engenharia Automotiva', 'Engenharia Aeroespacial'];

export interface Evento {
  id: string; dia: string; mes: string; titulo: string; linha: string; tema: string; destaque?: boolean;
  quando: string; onde: string; quem: string; motivo: string; interesses: string[];
}
export const EVENTOS: Evento[] = [
  {id: 'hackathon', dia: 'hoje', mes: '', titulo: 'Hackathon FCTE, hoje 18h', linha: 'Tecnologia, na UED. 32 pessoas vão.', tema: 'Tecnologia', destaque: true,
    quando: 'Hoje, 18h às 23h', onde: 'UED, auditório, 4 min a pé', quem: '32 pessoas, 5 do seu semestre',
    motivo: 'Recomendei porque você curte tecnologia e sua última aula hoje acaba às 16h.', interesses: ['Tecnologia']},
  {id: 'pibic', dia: '28', mes: 'NOV', titulo: 'Edital PIBIC 2026', linha: 'Inscrições até 05/12', tema: 'Bolsas e editais',
    quando: 'Inscrições até 05/12', onde: 'Online, SIGAA', quem: 'Alunos a partir do 3º semestre',
    motivo: 'Você marcou bolsas e editais.', interesses: ['Bolsas e editais']},
  {id: 'futsal', dia: '29', mes: 'NOV', titulo: 'Futsal FCTE x FGA', linha: 'Ginásio, 16h', tema: 'Esporte',
    quando: 'Sábado, 16h', onde: 'Ginásio, 7 min a pé', quem: '18 pessoas confirmaram',
    motivo: 'Você marcou esporte.', interesses: ['Esporte']},
  {id: 'git', dia: '02', mes: 'DEZ', titulo: 'Workshop de Git', linha: 'UAC, LAB 1, 14h', tema: 'Porque você é de Software',
    quando: 'Terça, 14h às 16h', onde: 'UAC, LAB 1, 6 min a pé', quem: '20 vagas, 12 inscritos',
    motivo: 'Porque você é de Software.', interesses: ['Tecnologia', 'Monitoria']},
];

export const INTERESSES = ['Tecnologia', 'Robótica', 'Bolsas e editais', 'Empreender', 'Cultura', 'Esporte', 'Monitoria', 'Festas'];

export const DISCIPLINA = {
  codigo: 'FGA0030', nome: 'Estruturas de Dados 2', linha: 'Seg e qua 10h, UAC LAB 3', semana: 9, semanas: 16,
  topicos: [
    {semana: 9, titulo: 'Árvores AVL', estado: 'agora'}, {semana: 8, titulo: 'Árvores binárias de busca', estado: 'feito'},
    {semana: 7, titulo: 'Heaps e filas de prioridade', estado: 'feito'}, {semana: 10, titulo: 'Tabelas hash', estado: 'depois'},
  ],
  materiais: [{nome: 'Lista 7, AVL', tipo: 'PDF'}, {nome: 'Slides, aula 17', tipo: 'PDF'}, {nome: 'Gabarito da P1', tipo: 'PDF'}],
  avaliacoes: [{nome: 'P1', quando: 'feita, 7,5'}, {nome: 'P2', quando: '11/12'}, {nome: 'Trabalho final', quando: '18/12'}],
};

export const CONTRIBUICOES = {
  ajudou: 214, avaliacoes: 23, fotos: 6, eventos: 2,
  mudancas: [
    {titulo: 'Sala 12 da UED', texto: 'Sua foto mostrou que o projetor voltou. 31 pessoas viram.'},
    {titulo: 'RU, almoço', texto: 'Seu “feijão salgado” entrou no resumo de hoje.'},
    {titulo: 'Banheiro UED térreo', texto: 'Sua avaliação ajudou a nota subir pra 4,2.'},
  ],
};

export const ONIBUS = {linha: '0.110, Gama', texto: 'Passa no ponto da FCTE às 12:40', falta: 'em 18 min'};
