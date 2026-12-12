/** Nome do andar na planta; sem nome, "Térreo" ou "1º andar". */
export const nomeDoAndar = (andares: readonly {nivel: number; nome: string}[], nivel: number): string =>
  andares.find((a) => a.nivel === nivel)?.nome || (nivel === 0 ? 'Térreo' : `${nivel}º andar`);
