/* Depois do "Bora", quem arruma o campus é o pet que a pessoa acabou de escolher: ele entra na tela de carregamento
   (#abertura, index.html) no lugar da logo, com as frases de sempre embaixo (campus/main.ts). Sai junto com ela. */
import {montarPet} from '../../../pets/mascote.ts';
import type {PetId} from '../../../pets/index.ts';

export function petNaAbertura(id: PetId): void {
  const ab = document.getElementById('abertura'), centro = ab?.querySelector('.ab-centro');
  if (!ab || !centro || ab.classList.contains('ab--pet')) return;
  const palco = document.createElement('div');
  palco.className = 'ab-pet';
  palco.setAttribute('aria-hidden', 'true');
  palco.innerHTML = '<div class="ab-pet-bicho"></div><i class="ab-pet-sombra"></i>';
  centro.prepend(palco);
  montarPet(palco.firstElementChild as HTMLElement, {id, interativo: false}).gesto('andar');
  ab.classList.add('ab--pet');
}
