/* O topo do mapa: o tempo de agora (que abre a previsão) e o menu "Falar" ou "Tirar foto" da busca. */
import {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {maiuscula} from '../../../shared/texto.ts';
import {Cartao, Icone, Linha, Lista, Texto} from '../../../ui/index.ts';
import {PainelDoTempo, useTempoAgora} from './PainelDoTempo.tsx';

const el = (id: string) => document.getElementById(id);

/** O tempo de agora (shared/tempo-agora.ts); tocar abre a previsão (PainelDoTempo). */
export function TempoDeAgora() {
  const tempo = useTempoAgora();
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    const botao = el('inicio-dia');
    const abrir = () => setAberto(true);
    botao?.addEventListener('click', abrir);
    return () => botao?.removeEventListener('click', abrir);
  }, []);
  return (
    <>
      <Icone nome={tempo.icone} tamanho={30} />
      <span><Texto como="span" tipo="corpo-forte">{tempo.graus}</Texto><Texto como="span" tipo="apoio" tom="secundario">{maiuscula(tempo.ceu.toLowerCase())}</Texto></span>
      <PainelDoTempo aberto={aberto} aoFechar={() => setAberto(false)} />
    </>
  );
}

export function MenuDaBusca() {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    const botao = el('busca-mais');
    const alternar = (e: Event) => { e.stopPropagation(); setAberto((x) => !x); };
    const fechar = () => setAberto(false);
    botao?.addEventListener('click', alternar);
    addEventListener('click', fechar);
    return () => { botao?.removeEventListener('click', alternar); removeEventListener('click', fechar); };
  }, []);
  useEffect(() => { el('busca-mais')?.setAttribute('aria-expanded', String(aberto)); }, [aberto]);
  if (!aberto) return null;
  return createPortal(
    <Cartao className="busca-menu">
      <Lista variante="embutida">
        {!el('falar')?.hidden && <Linha icone="acoes/microfone" titulo="Falar" texto="“Quero ir pra cantina da UED”" onClick={() => el('falar')?.click()} />}
        <Linha icone="acoes/camera" titulo="Tirar foto" texto="Cartaz, sala ou prato do RU" onClick={() => el('camera-busca')?.click()} />
      </Lista>
    </Cartao>,
    document.querySelector('.cp-top') || document.body,
  );
}
