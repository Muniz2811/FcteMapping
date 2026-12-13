/* 10 · Sem internet (Figma 52:2918): o aviso no lugar da busca e, na folha, o que está salvo no celular.
   navigator.onLine sozinho mente no Safari do iOS (diz offline com o Wi-Fi ligado, logo depois de carregar):
   só avisa se o próprio servidor não responder, e confere de novo a cada 15 s até a rede voltar. */
import {useEffect, useState} from 'react';
import {temRede} from '../../../shared/api.ts';
import {CHAVES, ler} from '../../../shared/armazem.ts';
import {dataISO, hhmm, minutoDoDia} from '../../../shared/tempo.ts';
import {Aviso, Linha, Lista, Secao} from '../../../ui/index.ts';
import {irPara} from '../../navegacao.ts';
import './folha.css';

function useSemRede(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    let vivo = true;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const conferir = async () => {
      clearTimeout(espera);
      const ok = navigator.onLine || await temRede();
      if (!vivo) return;
      setOnline(ok);
      if (!ok) espera = setTimeout(() => void conferir(), 15000);
    };
    const mudou = () => void conferir();
    void conferir();
    addEventListener('online', mudou);
    addEventListener('offline', mudou);
    return () => { vivo = false; clearTimeout(espera); removeEventListener('online', mudou); removeEventListener('offline', mudou); };
  }, []);
  useEffect(() => { document.body.classList.toggle('sem-internet', !online); }, [online]);
  return !online;
}

export function SemInternet() {
  const semRede = useSemRede();
  const [fechado, setFechado] = useState(false);
  useEffect(() => { if (!semRede) setFechado(false); }, [semRede]);
  if (!semRede || fechado) return null;
  const salvoEm = ler<{salvoEm?: number} | null>(CHAVES.ruCache, null)?.salvoEm;
  const ru = salvoEm && dataISO(new Date(salvoEm)) === dataISO() ? hhmm(minutoDoDia(new Date(salvoEm))) : null;
  return (
    <>
      <Aviso tom="alerta" anunciar className="sem-rede" acao={{rotulo: 'Fechar', onClick: () => setFechado(true)}}>Sem internet. O mapa, as rotas e o que está salvo continuam funcionando.</Aviso>
      <div className="salvo-no-celular">
        <Secao titulo="Salvo no celular">
          <Lista variante="agrupada">
            {ru && <Linha icone="badges/ru" titulo="Cardápio de hoje" texto={`Atualizado às ${ru}`} seta onClick={() => irPara('ru')} />}
            <Linha icone="acoes/local" titulo="Mapa do campus" texto="Prédios, salas e rotas a pé" seta onClick={() => { setFechado(true); irPara(''); }} />
          </Lista>
        </Secao>
      </div>
    </>
  );
}
