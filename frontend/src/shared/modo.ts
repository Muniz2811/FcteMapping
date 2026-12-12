/* Modos do app, lidos uma vez ao abrir.
   - Modo leve: desligado por padrão (decisão de 28/11: o mapa 3D roda bem no celular). A pessoa
     liga na primeira abertura ou no Perfil (localStorage "mapa-leve" = "sim").
   - Modo dev: ajustes de desenvolvimento do mapa (motor, simulador de hora e clima, botões) e a
     Coleta no Perfil. Liga com ?dev=1 (fica guardado neste aparelho) e desliga com ?dev=0.
   - Modo avançado: mostra o lado técnico das respostas do Milton (fontes, sistema que respondeu,
     registro da consulta). Desligado, o Milton fica leve e amigável (docs/MILTON_PERSONA.md).
     Liga no Perfil ou junto com o modo dev. Muda na hora (data-avancado no <html>); a
     conversa pergunta a modoAvancado(). */
import {CHAVES, gravarTexto as gravar, lerTexto as ler} from './armazem.ts';

export const MODO_LEVE = ler(CHAVES.mapaLeve) === 'sim';

export function definirModoLeve(sim: boolean): void { gravar(CHAVES.mapaLeve, sim ? 'sim' : 'nao'); }

export const MODO_DEV = (() => {
  const q = new URLSearchParams(location.search).get('dev');
  if (q === '1') gravar(CHAVES.modoDev, '1');
  if (q === '0') { gravar(CHAVES.modoDev, null); return false; }
  return ler(CHAVES.modoDev) === '1';
})();

if (typeof document !== 'undefined') document.documentElement.toggleAttribute('data-dev', MODO_DEV);


export function modoAvancado(): boolean {
  return MODO_DEV || ler(CHAVES.modoAvancado) === '1';
}

export function definirModoAvancado(sim: boolean): void {
  gravar(CHAVES.modoAvancado, sim ? '1' : null);
  aplicarAvancado();
}

function aplicarAvancado(): void {
  if (typeof document !== 'undefined') document.documentElement.toggleAttribute('data-avancado', modoAvancado());
}
aplicarAvancado();

/* (08/12) Acessibilidade, no Perfil: alto contraste (texto e bordas fortes, sem cinza claro, foco
   bem visível) e texto maior. Os dois mudam na hora: tokens.css lê data-contraste e data-texto
   no <html>. O alto contraste também liga sozinho se o celular pede (prefers-contrast: more). */
export const altoContraste = (): boolean => ler(CHAVES.altoContraste) === '1';
export const textoMaior = (): boolean => ler(CHAVES.textoMaior) === '1';
function aplicarAcessibilidade(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.toggleAttribute('data-contraste', altoContraste());
  document.documentElement.toggleAttribute('data-texto-maior', textoMaior());
}
export function definirAltoContraste(sim: boolean): void { gravar(CHAVES.altoContraste, sim ? '1' : null); aplicarAcessibilidade(); }
export function definirTextoMaior(sim: boolean): void { gravar(CHAVES.textoMaior, sim ? '1' : null); aplicarAcessibilidade(); }
aplicarAcessibilidade();
