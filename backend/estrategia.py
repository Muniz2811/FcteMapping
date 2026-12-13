"""Como cada parte da resposta do chat foi feita, etapa por etapa, para a folha "De onde veio" do app.

Cada etapa diz o que foi feito, com que dado ou modelo, e se usou IA. Só entra o que a resposta registra
(roteamento, trace do RUmo, campos do grupo 09, redação e componentes do Kampi): nada é suposto.
"""

BUSCA = {
    'bm25': 'BM25: busca por palavras nos documentos, sem vetores',
    'hibrido': 'Híbrida: BM25 + vetores (bge-m3), juntadas por Reciprocal Rank Fusion',
    'hibrida_rrf': 'Híbrida: BM25 + vetores (E5), juntadas por Reciprocal Rank Fusion',
    'densa': 'Só vetores (embeddings E5)',
}
PROVEDOR = {'ollama': 'rodando local, no Ollama', 'openai': 'por API compatível com OpenAI', 'hf': 'rodando local, com transformers'}
FERRAMENTA = {'cardapio_do_dia': 'cardápio do dia (lido do PDF da DRU)', 'grafo_fluxo': 'grafo do fluxograma do curso',
              'precos': 'tabela de preços do RU', 'calendario': 'calendário acadêmico'}


def _etapa(etapa: str, como: str, detalhe: str = '', ia: bool = False) -> dict:
    return {'etapa': etapa, 'como': como, 'detalhe': detalhe, 'ia': ia}


def _plural(n: int, um: str, varios: str) -> str:
    return f'{n} {um if n == 1 else varios}'


def _roteamento(roteamento: str, modelo_kampi: str | None, provedor_kampi: str | None) -> dict:
    if roteamento == 'llm':
        return _etapa('Entender a pergunta', 'O LLM do Kampi leu a pergunta e escolheu quem responde',
                      ', '.join(x for x in (modelo_kampi and f'Modelo {modelo_kampi}', provedor_kampi and f'via {provedor_kampi}') if x), ia=True)
    return _etapa('Entender a pergunta', 'Regras do Kampi: o assunto foi reconhecido por palavras-chave', 'Sem IA nesta etapa')


def _rumo(parte: dict, saude: dict | None) -> list[dict]:
    trace, saude = parte.get('trace') or {}, saude or {}
    etapas = []
    sub = trace.get('subperguntas') or []
    if len(sub) > 1:
        etapas.append(_etapa('Dividir a pergunta', f'Um LLM dividiu a pergunta em {len(sub)} partes', ' · '.join(sub), ia=True))
    busca = BUSCA.get(saude.get('busca') or '', '')
    for e in trace.get('execucoes') or []:
        ferramenta = FERRAMENTA.get(e.get('ferramenta') or '', (e.get('ferramenta') or '').replace('_', ' '))
        como = f"{e.get('agente') or 'Agente'} consultou {ferramenta}" if ferramenta else f"{e.get('agente') or 'Agente'} buscou nos documentos"
        detalhe = [busca if not ferramenta and busca else '', _plural(e['trechos'], 'trecho lido', 'trechos lidos') if e.get('trechos') else '',
                   f"{e['tempo_s']:.1f} s".replace('.', ',') if isinstance(e.get('tempo_s'), (int, float)) else '', f"falhou: {e['erro']}" if e.get('erro') else '']
        etapas.append(_etapa('Buscar', como, ' · '.join(x for x in detalhe if x)))
    if not trace.get('execucoes'):
        etapas.append(_etapa('Buscar', 'RUmo (Grupo 04) buscou nos documentos do RU e do curso', busca))
    backend = parte.get('backend') or saude.get('backend')
    if backend == 'extrativo' or trace.get('degradado'):
        etapas.append(_etapa('Escrever', 'Sem LLM: frases copiadas dos trechos encontrados', 'Modo reduzido do RUmo'))
    elif backend:
        modelo = saude.get('modelo')
        etapas.append(_etapa('Escrever', 'Um LLM do RUmo escreveu a resposta só com os trechos encontrados',
                             ', '.join(x for x in (modelo and f'Modelo {modelo}', PROVEDOR.get(backend, backend)) if x), ia=True))
    for v in trace.get('validacao') or []:
        etapas.append(_etapa('Conferir', 'Agente Validador aprovou' if v.get('aprovado') else 'Agente Validador pediu correção',
                             '; '.join(v.get('motivos') or []) or 'Todo número e valor da resposta tem de aparecer nos trechos'))
    return etapas


def _grupo09(parte: dict) -> list[dict]:
    etapas = []
    multi = parte.get('modo') == 'multiagente'
    metodo = BUSCA.get(parte.get('retrieval_method') or '', parte.get('retrieval_method') or '')
    if parte.get('reranker_enabled'):
        metodo = f'{metodo}; depois um reranker (cross-encoder) reordena os candidatos' if metodo else 'Reranker (cross-encoder) reordena os candidatos'
    lidos = len(parte.get('trechos') or [])
    detalhe = ' · '.join(x for x in (metodo, lidos and _plural(lidos, 'trecho usado', 'trechos usados'),
                                     parte.get('buscas') and _plural(parte['buscas'], 'busca feita', 'buscas feitas')) if x)
    etapas.append(_etapa('Buscar', 'RAG do campus (Grupo 09) buscou nos documentos da FCTE', detalhe))
    modelo, usage = parte.get('modelo'), parte.get('usage') or {}
    if modelo:
        agentes = parte.get('agentes') or []
        detalhe = ' · '.join(x for x in (f'Modelo {modelo}', agentes and f"agentes: {', '.join(agentes)}",
                                         parte.get('chamadas_llm') and _plural(parte['chamadas_llm'], 'chamada ao LLM', 'chamadas ao LLM'),
                                         usage.get('totalTokenCount') and f"{usage['totalTokenCount']} tokens") if x)
        etapas.append(_etapa('Escrever', 'Agentes de IA planejaram, escreveram e revisaram a resposta' if multi
                             else 'Um LLM escreveu a resposta só com os trechos encontrados', detalhe, ia=True))
    if parte.get('afirmacoes'):
        n = len(parte['afirmacoes'])
        etapas.append(_etapa('Conferir', f"{_plural(n, 'afirmação ligada', 'afirmações ligadas')} aos trechos que a sustentam",
                             'Afirmação sem trecho que a sustente não entra na resposta'))
    return etapas


def descrever(parte: dict, *, roteamento: str, modelo_kampi: str | None, provedor_kampi: str | None, saude_rumo: dict | None = None) -> list[dict]:
    etapas = [_roteamento(roteamento, modelo_kampi, provedor_kampi)]
    dominio, grupo = parte.get('dominio'), parte.get('grupo')
    if parte.get('demonstracao'):
        etapas.append(_etapa('Responder', 'Resposta de exemplo: o serviço estava fora do ar', 'Base de demonstração do Kampi'))
    elif dominio in ('ru_precos', 'ru_funcionamento'):
        etapas.append(_etapa('Responder', 'Tabela oficial do RU guardada no Kampi (valores e horários da DRU)', 'Sem IA: o valor é copiado da tabela'))
    elif dominio == 'mapa' or parte.get('backend') == 'inventario_curado':
        etapas.append(_etapa('Responder', 'Inventário de ambientes do mapa (Grupo 09)', 'Sem IA: consulta direta à lista de salas e prédios'))
    elif grupo == 'grupo04':
        etapas += _rumo(parte, saude_rumo)
    elif grupo == 'grupo09':
        etapas += _grupo09(parte)
    if parte.get('fallback'):
        etapas.append(_etapa('Plano B', 'O serviço principal não respondeu a tempo; respondeu o reserva'))
    redigida = parte.get('redigida')
    if redigida == 'llm':
        etapas.append(_etapa('Reescrever', 'O LLM do Kampi reescreveu o texto cru do RAG, preso às fontes',
                             f"{f'Modelo {modelo_kampi}. ' if modelo_kampi else ''}Número ou citação fora do material descarta a reescrita", ia=True))
    elif redigida in ('sem_resumo', 'recusa'):
        etapas.append(_etapa('Reescrever', 'O LLM do Kampi conferiu o texto e não achou resposta segura nas fontes', modelo_kampi or '', ia=True))
    origem = (parte.get('componentes') or {}).get('origem')
    if origem == 'llm':
        etapas.append(_etapa('Montar na tela', 'O LLM do Kampi organizou a resposta em cartões',
                             f"{f'Modelo {modelo_kampi}. ' if modelo_kampi else ''}Cada nome, código e número foi conferido contra o texto do RAG", ia=True))
    elif origem == 'leitor':
        etapas.append(_etapa('Montar na tela', 'Cartões tirados do texto por regras', 'Sem IA nesta etapa'))
    elif origem == 'mapa':
        etapas.append(_etapa('Montar na tela', 'Cartões a partir dos ambientes que o mapa devolveu', 'Sem IA nesta etapa'))
    return etapas
