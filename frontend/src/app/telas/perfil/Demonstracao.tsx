/* Demonstração (modo avançado): perfis de exemplo e estado do RUmo (Grupo 04, #125 e #132). */
import {CHAVES} from '../../../shared/armazem.ts';
import {useEffect, useState} from 'react';
import {PERSONAS, aplicarPersona, limparPersona} from '../../personas.ts';
import {useGuardado} from '../../useGuardado.ts';
import {rumoGet} from '../../../shared/rumo.ts';
import {Aviso, Folha, Linha, Lista, Secao, Texto, Titulo} from '../../../ui/index.ts';

interface SaudeRumo {status: string; backend: string; busca: string; chunks: number; cardapio?: {status?: string; semana_local?: {inicio: string; fim: string}}}

function useSaudeRumo(): {saude: SaudeRumo | null; erro: boolean} {
  const [estado, setEstado] = useState<{saude: SaudeRumo | null; erro: boolean}>({saude: null, erro: false});
  useEffect(() => {
    let vivo = true;
    rumoGet<SaudeRumo>('saude').then((s) => { if (vivo) setEstado({saude: s, erro: false}); }).catch(() => { if (vivo) setEstado({saude: null, erro: true}); });
    return () => { vivo = false; };
  }, []);
  return estado;
}

const NOME_MODO: Record<string, string> = {extrativo: 'sem IA (frases das fontes)', openai: 'IA por API', hf: 'IA local', ollama: 'IA local'};
const diaMes = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`;

function textoDoRumo(saude: SaudeRumo | null, fora: boolean): string {
  if (!saude) return fora ? 'Fora do ar agora: RU e disciplinas no chat ficam indisponíveis' : 'Verificando…';
  const semana = saude.cardapio?.semana_local;
  return `No ar, ${NOME_MODO[saude.backend] || saude.backend}, busca ${saude.busca}, ${saude.chunks} trechos${semana ? `, cardápio ${diaMes(semana.inicio)} a ${diaMes(semana.fim)}` : ''}`;
}

export function Demonstracao() {
  const [persona] = useGuardado<string | null>(CHAVES.persona, null);
  const [aberta, setAberta] = useState(false);
  const [aplicando, setAplicando] = useState('');
  const [erro, setErro] = useState('');
  const {saude, erro: rumoFora} = useSaudeRumo();
  const atual = PERSONAS.find((p) => p.id === persona);
  const escolher = async (id: string) => {
    setErro(''); setAplicando(id);
    try {
      if (id) await aplicarPersona(id); else limparPersona();
      setAberta(false);
    } catch { setErro('Não consegui montar esse perfil agora. Confira a conexão com o RUmo.'); }
    finally { setAplicando(''); }
  };
  const opcoes = [...PERSONAS.map((p) => ({id: p.id, titulo: p.rotulo, texto: p.descricao})),
    {id: '', titulo: 'Sem perfil (anônimo)', texto: 'Apaga curso, comida, grade e fluxograma. O app fica genérico.'}];
  return (
    <Secao rotulo="Demonstração">
      <Lista variante="agrupada">
        <Linha icone="abas/perfil-inativo" titulo="Perfil de exemplo" texto={atual ? `Usando ${atual.rotulo}` : 'Três estudantes fictícios, sem dado pessoal'} seta onClick={() => setAberta(true)} />
        <Linha icone="sistema/leve" titulo="RUmo (Grupo 04)" texto={textoDoRumo(saude, rumoFora)} />
      </Lista>
      <Folha aberta={aberta} aoFechar={() => setAberta(false)} rotulo="Perfil de exemplo">
        <Titulo nivel={2}>Perfil de exemplo</Titulo>
        <Texto tipo="apoio">Troca curso, comida do RU, grade e fluxograma por um estudante inventado. Serve para mostrar o app sem usar dados seus. Substitui o que você tinha preenchido.</Texto>
        <Lista escolha rotulo="Perfil de exemplo">
          {opcoes.map((o) => (
            <Linha key={o.id || 'nenhum'} titulo={aplicando === o.id && o.id ? 'Montando…' : o.titulo} texto={o.texto}
              marcado={(persona || '') === o.id} desligado={Boolean(aplicando)} onClick={() => void escolher(o.id)} />
          ))}
        </Lista>
        {erro && <Aviso tom="perigo" compacto anunciar>{erro}</Aviso>}
      </Folha>
    </Secao>
  );
}
