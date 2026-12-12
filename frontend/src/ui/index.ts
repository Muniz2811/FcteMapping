/* Kit de componentes do Kampi: a única porta de entrada. Telas importam daqui:
   import {Botao, Texto, Titulo} from '../../ui/index.ts';
   Cada peça mora em ui/<Nome>/<Nome>.tsx + .css e lê só tokens (styles/tokens/). Vitrine: /?tela=dev/componentes */

// átomos e moléculas
export {Texto, type TextoProps, type TipoTexto, type TomTexto} from './Texto/Texto.tsx';
export {Titulo, type TituloProps} from './Titulo/Titulo.tsx';
export {Icone, urlIcone, type IconeProps, type TamanhoIcone} from './Icone/Icone.tsx';
export {Botao, classesDoBotao, type BotaoProps, type TipoBotao, type TamanhoBotao} from './Botao/Botao.tsx';
export {BotaoIcone, classesDoBotaoIcone, type BotaoIconeProps, type TipoBotaoIcone} from './BotaoIcone/BotaoIcone.tsx';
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
export {Estrelas} from './Estrelas/Estrelas.tsx';
export {Rosto, Rostos, notaParaRosto, type Nota3} from './Rosto/Rosto.tsx';
export {Contador, type ContadorProps} from './Contador/Contador.tsx';
export {Chip, Chips, classesDoChip, type ChipProps, type TamanhoChip} from './Chip/Chip.tsx';
export {Opcao, type OpcaoProps} from './Opcao/Opcao.tsx';
export {Linha, type LinhaProps} from './Linha/Linha.tsx';
export {Citacao} from './Citacao/Citacao.tsx';

// organismos
export {Expansivel, Gaveta, type ExpansivelProps} from './Expansivel/Expansivel.tsx';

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
