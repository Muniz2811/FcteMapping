/* Primeiro passo: de onde vêm os dados (SIGAA, PDF, foto ou à mão). O documento já diz curso e semestre. */
import {useEffect, useRef, useState} from 'react';
import {irDepoisDaIntro, irPara, voltar} from '../../navegacao.ts';
import {estadoImportacaoSigaa, lerGrade} from '../../grade.ts';
import {Aviso, Botao, BotaoDeFoto, Lista, Opcao, TelaDePassos, Texto} from '../../../ui/index.ts';
import {leitura, lerDocumento} from './leitura.ts';

type Modo = 'sigaa' | 'doc' | 'foto' | 'digitar';
const OPCOES: {id: Modo; figura: string; titulo: string; texto: string}[] = [
  {id: 'sigaa', figura: 'sistema/grade', titulo: 'Entrar com o SIGAA', texto: 'Puxa tudo sozinho.'},
  {id: 'doc', figura: 'grade/documento', titulo: 'PDF do SIGAA', texto: 'Histórico ou comprovante.'},
  {id: 'foto', figura: 'grade/foto', titulo: 'Foto ou print', texto: 'Do mesmo documento.'},
  {id: 'digitar', figura: 'grade/digitar', titulo: 'Preencher à mão', texto: 'Curso, semestre e aulas.'},
];

export function ComoTrazer() {
  const jaLida = lerGrade().some((a) => a.codigo);
  const [sigaa, setSigaa] = useState(false);
  const [modo, setModo] = useState<Modo>('doc');
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState('');
  const cancelar = useRef<AbortController | null>(null);
  useEffect(() => {
    let vivo = true;
    void estadoImportacaoSigaa().then((e) => { if (vivo && e.ativo) { setSigaa(true); setModo((m) => (m === 'doc' ? 'sigaa' : m)); } });
    return () => { vivo = false; cancelar.current?.abort(); };
  }, []);

  async function enviar(arquivo: File) {
    setErro(''); setLendo(true);
    cancelar.current = new AbortController();
    try { irPara(await lerDocumento(arquivo, jaLida, cancelar.current.signal)); }
    catch (e) { if ((e as Error).name !== 'AbortError') setErro((e as Error).message); }
    finally { setLendo(false); }
  }
  const digitar = () => { leitura.avisos = []; leitura.curso = null; irPara('grade/curso'); };
  const sair = () => { cancelar.current?.abort(); if (jaLida) voltar('grade/semana'); else irDepoisDaIntro(); };

  return (
    <TelaDePassos passo={0} total={3} aoVoltar={() => voltar('perfil')} titulo={sigaa ? 'Como trago seus dados?' : 'Manda seu histórico?'}
      subtitulo={sigaa ? 'Eu preencho tudo pra você. Você só confere.' : 'Com ele eu já sei seu curso, semestre e aulas.'}
      acoes={<>
        {modo === 'digitar' ? <Botao bloco onClick={digitar}>Preencher à mão</Botao>
          : modo === 'sigaa' ? <Botao bloco onClick={() => irPara('grade/sigaa')}>Entrar com o SIGAA</Botao>
            : <BotaoDeFoto bloco tipo="principal" icone="" camera={false} aceita={modo === 'doc' ? 'application/pdf,.pdf' : 'image/*'} carregando={lendo} aoEscolher={(f) => void enviar(f)}>
                {lendo ? 'Lendo o documento…' : modo === 'foto' ? 'Escolher imagem' : 'Escolher PDF'}</BotaoDeFoto>}
        <Botao tipo="discreto" bloco onClick={sair}>{jaLida ? 'Voltar' : 'Agora não'}</Botao>
      </>}>
      {/* LGPD: o que acontece com o arquivo aparece antes de escolher, não depois (#132). */}
      {jaLida && modo !== 'digitar' && <Aviso compacto>As aulas do comprovante anterior serão trocadas pelas do novo. As que você digitou ficam.</Aviso>}
      <Lista rotulo="De onde trazer">
        {OPCOES.filter((o) => o.id !== 'sigaa' || sigaa).map((o) => <Opcao key={o.id} figura={o.figura} titulo={o.titulo} texto={o.texto} ativo={modo === o.id} onClick={() => setModo(o.id)} />)}
      </Lista>
      {(modo === 'doc' || modo === 'foto') && <Aviso compacto icone="sistema/privacidade">Lido e descartado na hora. Só as aulas ficam.</Aviso>}
      {modo === 'digitar' && <Texto tipo="apoio">A grade fica neste celular e, se você entrar com a conta, na sua conta. Dá pra ver e apagar no Perfil.</Texto>}
      {lendo && <Aviso compacto anunciar>Lendo as tabelas do comprovante. Pode levar até um minuto.</Aviso>}
      {erro && <Aviso tom="perigo" compacto anunciar>{erro}</Aviso>}
    </TelaDePassos>
  );
}
