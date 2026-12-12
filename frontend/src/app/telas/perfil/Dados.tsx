/* Perfil > Privacidade e dados: o que o guia sabe de você, a LGPD e os termos. */
import {irPara, voltar} from '../../navegacao.ts';
import {useGuia} from '../../../pets/usarGuia.ts';
import {Linha, Lista, Tela, Topo} from '../../../ui/index.ts';

export function TelaDeDados() {
  const g = useGuia();
  return (
    <Tela topo={<Topo titulo="Privacidade e dados" subtitulo="Tudo o que é seu fica neste celular" aoVoltar={() => voltar('perfil')} />}>
      <Lista variante="agrupada">
        <Linha icone="sistema/privacidade" titulo={`O que ${g.o} sabe de você`} texto="Ver, editar ou apagar" seta onClick={() => irPara('perfil/sabe')} />
        <Linha icone="sistema/lgpd" titulo="Seus dados e a LGPD" texto="O que guardamos, para quê e como apagar" seta onClick={() => irPara('perfil/privacidade')} />
        <Linha icone="sistema/privacidade" titulo="Termos e privacidade" texto="O documento completo" seta href="/assets/termos.html" novaAba />
      </Lista>
    </Tela>
  );
}
