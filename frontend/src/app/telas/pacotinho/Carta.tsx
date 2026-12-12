/* Uma carta do pacotinho: o pet no fundo da cor dele, com o brilho que segue o mouse, e o verso da marca. */
import type {CSSProperties, PointerEvent} from 'react';
import {PetVivo} from '../../../pets/PetVivo.tsx';
import {petPorId, type PetId} from '../../../pets/index.ts';
import {Icone, Toque} from '../../../ui/index.ts';
import {Motivo} from './Adesivos.tsx';
import {Simbolo} from './ArtePacote.tsx';

/** As cores da carta. Carta é papel: no escuro ela só baixa a luz, não inverte (antenas e patas escuras continuam legíveis). */
export const corDaCarta = (id: PetId) => {
  const {carta} = petPorId(id)!, c = document.documentElement.dataset.theme === 'dark' ? carta.noite : carta;
  return {'--fundo': c.fundo, '--fundo2': c.fundo2, '--tinta': c.tinta} as CSSProperties;
};

const inclinar = (e: PointerEvent<HTMLButtonElement>) => {
  if (e.pointerType !== 'mouse') return;
  const el = e.currentTarget, r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
  el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
  el.style.setProperty('--rx', `${((0.5 - y) * 14).toFixed(2)}deg`);
  el.style.setProperty('--ry', `${((x - 0.5) * 18).toFixed(2)}deg`);
};
const endireitar = (e: PointerEvent<HTMLButtonElement>) => { for (const v of ['--mx', '--my', '--rx', '--ry']) e.currentTarget.style.removeProperty(v); };

/** `vez`: muda a cada toque, para o pet pular de novo. */
export function Carta({id, numero, total, escolhida, vez, aoEscolher}: {id: PetId; numero: number; total: number; escolhida: boolean; vez: number; aoEscolher: () => void}) {
  const p = petPorId(id)!;
  return (
    <Toque className="carta" aria-pressed={escolhida} rotulo={`${p.nome}, ${p.especie}. ${p.frase}`} onClick={aoEscolher} onPointerMove={inclinar} onPointerLeave={endireitar}>
      <div className="carta-giro">
        <div className="carta-face carta-frente">
          <Motivo tipo={p.carta.motivo} />
          <div className="carta-arte"><PetVivo id={id} gesto="emote-happy" vez={escolhida ? vez : 0} salto={escolhida ? vez : 0} /></div>
          <div className="carta-rotulo">
            <div className="carta-topete"><b className="carta-nome">{p.nome}</b><i className="carta-num">{numero}/{total}</i></div>
            <i className="carta-especie">{p.especie}</i>
            <i className="carta-frase">{p.frase}</i>
          </div>
          <div className="carta-holo" aria-hidden="true" />
        </div>
        <div className="carta-face carta-verso" aria-hidden="true"><svg viewBox="880 260 2320 1740" aria-hidden="true"><Simbolo /></svg></div>
      </div>
      {escolhida && <div className="carta-check" aria-hidden="true"><Icone nome="acoes/visto" tamanho={18} /></div>}
    </Toque>
  );
}
