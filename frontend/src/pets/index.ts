/* Os pets do Cerrado (OpenMascot, no esquema do Pip): o catálogo do pacotinho e da tela de perfil.
   Os desenhos ficam carregados sob demanda (carregarPet), fora do pacote principal do app. */
import type {Personagem} from './openmascot.js';

export type PetId = 'capi' | 'bia' | 'guara' | 'tami' | 'bolinha';

export type Motivo = 'onda' | 'faisca' | 'respingo' | 'estrela' | 'coracao';

export interface Pet {
  /** O id fica (é o que está guardado no aparelho e na conta); o nome é o que aparece. */
  id: PetId; nome: string; artigo: 'o' | 'a'; especie: string; frase: string;
  /** A carta: uma cor da marca para cada um (a do capelo dele; a do Milton é o amarelo da faísca) e um
      adesivo grande no fundo, ligado à frase. fundo: papel; fundo2: o adesivo; tinta: textos. `noite`:
      as mesmas com menos luz, no tema escuro (carta é papel, não inverte). */
  carta: {fundo: string; fundo2: string; tinta: string; noite: {fundo: string; fundo2: string; tinta: string}; motivo: Motivo};
}

export const PETS: readonly Pet[] = [
  {id: 'capi', nome: 'Capitu', artigo: 'a', especie: 'Capivara', frase: 'Tranquila, topa tudo e conhece cada lago do campus.',
    carta: {fundo: '#e3ebcd', fundo2: '#cdddab', tinta: '#5c7530', noite: {fundo: '#cdd5b8', fundo2: '#b5c496', tinta: '#42581d'}, motivo: 'onda'}},
  {id: 'bia', nome: 'Milton', artigo: 'o', especie: 'Baratinha', frase: 'Sobrevive a qualquer semana de provas.',
    carta: {fundo: '#feeec4', fundo2: '#fddd8e', tinta: '#8a6100', noite: {fundo: '#e8d8ae', fundo2: '#e4c577', tinta: '#694900'}, motivo: 'faisca'}},
  {id: 'guara', nome: 'Lobato', artigo: 'o', especie: 'Lobo-guará', frase: 'Pernas compridas pra chegar na aula a tempo.',
    carta: {fundo: '#d8edf4', fundo2: '#b5dce9', tinta: '#286f88', noite: {fundo: '#c1d8e0', fundo2: '#9ac5d3', tinta: '#1b556a'}, motivo: 'respingo'}},
  {id: 'tami', nome: 'Tadeu', artigo: 'o', especie: 'Tamanduá-bandeira', frase: 'Focinho certeiro pra achar qualquer sala.',
    carta: {fundo: '#ecdff3', fundo2: '#d9c0e4', tinta: '#83459b', noite: {fundo: '#d4c6dc', fundo2: '#bfa4cc', tinta: '#68327c'}, motivo: 'estrela'}},
  {id: 'bolinha', nome: 'Bolota', artigo: 'a', especie: 'Tatu-bola', frase: 'Pequena, redonda e com a casca dura.',
    carta: {fundo: '#fee2e8', fundo2: '#fcc5d0', tinta: '#b03a57', noite: {fundo: '#e5c9d0', fundo2: '#e1a9b5', tinta: '#8a2540'}, motivo: 'coracao'}},
];

export const petPorId = (id: string | null | undefined): Pet | undefined => PETS.find((p) => p.id === id);

const MODULOS: Record<PetId, () => Promise<{default: Personagem}>> = {
  capi: () => import('./capi.js'),
  bia: () => import('./bia.js'),
  guara: () => import('./guara.js'),
  tami: () => import('./tamandua.js'),
  bolinha: () => import('./tatu.js'),
};

export const carregarPet = (id: PetId): Promise<Personagem> => MODULOS[id]().then((m) => m.default);
export const carregarPlayer = () => import('./openmascot.js').then((m) => m.MascotPlayer);
