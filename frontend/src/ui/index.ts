/* Kit de componentes do Kampi: a única porta de entrada. Telas importam daqui:
   import {Botao, Texto, Titulo} from '../../ui/index.ts';
   Cada peça mora em ui/<Nome>/<Nome>.tsx + .css e lê só tokens (styles/tokens/). Vitrine: /?tela=dev/componentes */

// átomos e moléculas
export {Texto, type TextoProps, type TipoTexto, type TomTexto} from './Texto/Texto.tsx';
export {Titulo, type TituloProps} from './Titulo/Titulo.tsx';
export {Icone, urlIcone, type IconeProps, type TamanhoIcone} from './Icone/Icone.tsx';
export {Botao, classesDoBotao, type BotaoProps, type TipoBotao, type TamanhoBotao} from './Botao/Botao.tsx';
export {BotaoDeFoto, type BotaoDeFotoProps} from './BotaoDeFoto/BotaoDeFoto.tsx';
export {BotaoDeLoja} from './BotaoDeLoja/BotaoDeLoja.tsx';
export {Toque} from './Toque/Toque.tsx';
export {BotaoGoogle} from './BotaoGoogle/BotaoGoogle.tsx';
export {BotaoIcone, classesDoBotaoIcone, type BotaoIconeProps, type TipoBotaoIcone} from './BotaoIcone/BotaoIcone.tsx';
export {GrupoDeBotoes, type GrupoDeBotoesProps} from './GrupoDeBotoes/GrupoDeBotoes.tsx';
export {Etiqueta, classesDaEtiqueta, type EtiquetaProps, type TomEtiqueta} from './Etiqueta/Etiqueta.tsx';
export {Separador} from './Separador/Separador.tsx';
export {Milton} from './Milton/Milton.tsx';
export {Avatar, type AvatarProps} from './Avatar/Avatar.tsx';
export {Imagem, type ImagemProps} from './Imagem/Imagem.tsx';
export {Interruptor, type InterruptorProps} from './Interruptor/Interruptor.tsx';
export {Marcador, type MarcadorProps} from './Marcador/Marcador.tsx';
export {Campo, Seletor, AreaDeTexto, type CampoProps, type SeletorProps, type AreaDeTextoProps, type TipoCampo} from './Campo/Campo.tsx';
export {BarraDeProgresso, Colunas, type BarraDeProgressoProps, type ColunasProps, type TomBarra} from './BarraDeProgresso/BarraDeProgresso.tsx';
export {Pontos} from './Pontos/Pontos.tsx';
export {Indicador, type TomIndicador} from './Indicador/Indicador.tsx';
export {Estrelas, textoNota, type EstrelasProps} from './Estrelas/Estrelas.tsx';
export {Rosto, Rostos, notaParaRosto, type Nota3} from './Rosto/Rosto.tsx';
export {Contador, type ContadorProps} from './Contador/Contador.tsx';
export {Faixa, type FaixaProps} from './Faixa/Faixa.tsx';
export {Chip, Chips, classesDoChip, type ChipProps, type TamanhoChip} from './Chip/Chip.tsx';
export {Opcao, type OpcaoProps} from './Opcao/Opcao.tsx';
export {Linha, type LinhaProps} from './Linha/Linha.tsx';
export {Citacao} from './Citacao/Citacao.tsx';

// organismos
export {Topo, type TopoProps} from './Topo/Topo.tsx';
export {Folha, type FolhaProps} from './Folha/Folha.tsx';
export {CaixaMilton, type CaixaMiltonProps} from './CaixaMilton/CaixaMilton.tsx';
export {Carregando} from './Carregando/Carregando.tsx';
export {Esqueleto, type EsqueletoProps} from './Carregando/Esqueleto.tsx';
export {Expansivel, Gaveta, type ExpansivelProps} from './Expansivel/Expansivel.tsx';
export {Cartao, type CartaoProps, type VarianteCartao} from './Cartao/Cartao.tsx';
export {Secao, type SecaoProps} from './Secao/Secao.tsx';
export {Lista, type ListaProps} from './Lista/Lista.tsx';
export {Estado, type EstadoProps, type TipoEstado} from './Estado/Estado.tsx';
export {AvisoFlutuante, type AvisoFlutuanteProps} from './AvisoFlutuante/AvisoFlutuante.tsx';
export {Formulario, type FormularioProps} from './Formulario/Formulario.tsx';
export {Balao, type BalaoProps} from './Balao/Balao.tsx';

export {CartaoDeNota, type CartaoDeNotaProps, type PontoDaNota} from './CartaoDeNota/CartaoDeNota.tsx';
export {CartaoDeAgenda, type CartaoDeAgendaProps, type TomDaAgenda} from './CartaoDeAgenda/CartaoDeAgenda.tsx';
export {SeletorDeDia, type SeletorDeDiaProps, type DiaDaTira} from './SeletorDeDia/SeletorDeDia.tsx';
export {CartaoDeLugar, type CartaoDeLugarProps} from './CartaoDeLugar/CartaoDeLugar.tsx';
export {FaixaDeFotos} from './FaixaDeFotos/FaixaDeFotos.tsx';
export {Camera, type CameraProps} from './Camera/Camera.tsx';
export {Movimento, type MovimentoProps, type HoraDoMovimento, type TurmaDoMovimento} from './Movimento/Movimento.tsx';

// moldes de tela
export {Tela, type TelaProps} from './Tela/Tela.tsx';
export {TelaDePassos, type TelaDePassosProps} from './Tela/TelaDePassos.tsx';
export {TelaDeLista, type TelaDeListaProps} from './Tela/TelaDeLista.tsx';
export {TelaDeDetalhe, type TelaDeDetalheProps} from './Tela/TelaDeDetalhe.tsx';
export {TelaDeConclusao, type TelaDeConclusaoProps} from './Tela/TelaDeConclusao.tsx';

// moléculas (fase 2.3)
export {Segmentado, type SegmentadoProps, type OpcaoSegmentado} from './Segmentado/Segmentado.tsx';
export {CampoRotulado, CamposLadoALado, type CampoRotuladoProps} from './CampoRotulado/CampoRotulado.tsx';
export {Busca, type BuscaProps, type Sugestao} from './Busca/Busca.tsx';
export {DataHora, type DataHoraProps} from './DataHora/DataHora.tsx';
export {Metrica, Metricas} from './Metrica/Metrica.tsx';
export {Aviso, type AvisoProps, type TomAviso} from './Aviso/Aviso.tsx';
export {Acoes} from './Acoes/Acoes.tsx';
export {CabecalhoDeCartao, type CabecalhoDeCartaoProps} from './CabecalhoDeCartao/CabecalhoDeCartao.tsx';
export {Passos} from './Passos/Passos.tsx';
export {Avaliar, type AvaliarProps} from './Avaliar/Avaliar.tsx';
