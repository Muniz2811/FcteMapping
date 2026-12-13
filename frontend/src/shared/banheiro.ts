/* Qual banheiro a pessoa usa: o Milton pergunta antes do primeiro "banheiro mais perto" e guarda no aparelho
   (CHAVES.banheiro); Perfil > Sobre você troca. Sem isso ele recomendaria o feminino a quem usa o masculino. */
export type Banheiro = 'feminino' | 'masculino' | 'qualquer';

export const OPCOES_DE_BANHEIRO: {id: Banheiro; rotulo: string}[] = [
  {id: 'feminino', rotulo: 'Feminino'}, {id: 'masculino', rotulo: 'Masculino'}, {id: 'qualquer', rotulo: 'Tanto faz'},
];

/** O gênero que o nome do ambiente diz ("Sanitário 5 - Feminino"); '' quando não diz (banheiro de uso comum). */
export const generoDoBanheiro = (nome: string): Exclude<Banheiro, 'qualquer'> | '' =>
  /feminin/i.test(nome) ? 'feminino' : /masculin/i.test(nome) ? 'masculino' : '';

/** Serve para quem usa `b`: o do mesmo gênero e os de uso comum. */
export const serveA = (nome: string, b: Banheiro): boolean => b === 'qualquer' || [b, ''].includes(generoDoBanheiro(nome));
