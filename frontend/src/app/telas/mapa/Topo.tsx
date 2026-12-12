/* O topo do mapa: o tempo de agora (que abre a previsão) e o menu "Falar" ou "Tirar foto" da busca. */
import {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {ouvir} from '../../../shared/eventos.ts';
import {maiuscula} from '../../../shared/texto.ts';
import {Cartao, Linha, Lista, Texto} from '../../../ui/index.ts';

const el = (id: string) => document.getElementById(id);

/** O tempo vem do painel do clima (campus/clima.ts); tocar abre a previsão dele. */
export function TempoDeAgora() {
  const [tempo, setTempo] = useState({icone: '', graus: '—', ceu: 'Tempo no campus'});
  useEffect(() => {
    const ler = () => {
      const c = document.querySelector('.cl-chip');
      const txt = (s: string) => c?.querySelector(s)?.textContent || '';
      if (c) setTempo({icone: c.querySelector('.cl-chip-ico')?.innerHTML || '', graus: txt('.cl-chip-temp') || '—', ceu: maiuscula(txt('.cl-chip-txt').toLowerCase()) || 'Tempo no campus'});
    };
    ler();
    const t = setInterval(ler, 20000);
    const parar = ouvir('clima-pronto', ler);
    const botao = el('inicio-dia');
    const abrir = () => document.querySelector<HTMLButtonElement>('.cl-chip')?.click();
    botao?.addEventListener('click', abrir);
    return () => { clearInterval(t); parar(); botao?.removeEventListener('click', abrir); };
  }, []);
  return (
    <>
      <i aria-hidden="true" dangerouslySetInnerHTML={{__html: tempo.icone}} />
      <span><Texto como="span" tipo="corpo-forte">{tempo.graus}</Texto><Texto como="span" tipo="apoio" tom="secundario">{tempo.ceu}</Texto></span>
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
