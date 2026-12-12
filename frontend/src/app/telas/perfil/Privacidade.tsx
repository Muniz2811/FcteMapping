/* Seus dados e a LGPD (Lei 13.709/2018): o que fica no celular, o que vai ao servidor, documentos e direitos. */
import {irPara, voltar} from '../../navegacao.ts';
import {Botao, Cartao, Tela, Texto, Titulo, Topo} from '../../../ui/index.ts';

const PARTES: {titulo: string; textos: string[]}[] = [
  {titulo: 'O que fica no seu celular', textos: [
    'Curso, grade, faltas, perfil do RU, interesses, tema e o seu pet ficam guardados só neste aparelho. Nada disso sai daqui se você não entrar com o Google.',
  ]},
  {titulo: 'O que vai para o servidor', textos: [
    'Se você entrar com o Google: nome, e-mail (que não aparece pra ninguém), suas avaliações e fotos de salas e as preferências, para você ter tudo em outro aparelho. As avaliações aparecem para os outros sem o seu nome.',
    'Perguntas ao Milton vão para o servidor para serem respondidas; não pedimos nome nem e-mail para isso. A localização é usada no próprio celular para traçar a rota e não é enviada.',
  ]},
  {titulo: 'Documentos', textos: [
    'Para montar a grade, o comprovante ou o histórico passa pelo nosso servidor até o leitor de documentos (Grupo 09), que recorta só as tabelas (sem nome, matrícula nem código do documento) e usa IA (Google Gemini) para ler as turmas. O arquivo só passa pela memória: não é gravado nem vai para registro. Fica no aparelho só a grade lida.',
  ]},
  {titulo: 'Seus direitos', textos: [
    'Pela LGPD (art. 18) você pode ver, corrigir, levar e apagar seus dados a qualquer hora. Ver e apagar: em "O que o Milton sabe de você". Sair da conta apaga a ligação com o Google neste aparelho; para apagar também do servidor, use "Apagar tudo e recomeçar".',
  ]},
];

export function Privacidade() {
  return (
    <Tela topo={<Topo titulo="Seus dados e a LGPD" subtitulo="Lei Geral de Proteção de Dados (Lei nº 13.709/2018)" aoVoltar={() => voltar('perfil')} />}
      rodape={<Botao tipo="secundario" bloco onClick={() => irPara('perfil/sabe')}>Ver o que está guardado</Botao>}>
      <Cartao como="section">
        {PARTES.map((p) => [
          <Titulo key={p.titulo} nivel={2}>{p.titulo}</Titulo>,
          ...p.textos.map((t) => <Texto key={t} tom="secundario">{t}</Texto>),
        ])}
        <Texto tipo="legenda">Base legal: consentimento (art. 7º, I). Uso acadêmico, sem venda nem anúncio. Projeto de estudantes da FCTE/UnB.</Texto>
      </Cartao>
    </Tela>
  );
}
