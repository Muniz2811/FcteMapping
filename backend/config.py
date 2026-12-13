from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT / '.env',
        env_file_encoding='utf-8', extra='ignore',
    )
    vision_provider: Literal['mock', 'gemini'] = 'mock'
    vision_model: str = Field(default='gemini-3.5-flash-lite', pattern=r'^[a-zA-Z0-9.-]+$')
    gemini_api_key: SecretStr = SecretStr('')
    # Google Maps (backend/trajeto.py): busca de endereço (Places) e tempo com trânsito (Routes).
    # Vazio: o app usa o tempo que a pessoa digita.
    google_maps_api_key: SecretStr = SecretStr('')
    vision_timeout_seconds: int = Field(default=90, ge=1, le=120)
    # IA do app (backend/ia.py): moderação, resumos, cartaz, placa, bandeja, missões e a fala do dia.
    # Usa a mesma GEMINI_API_KEY (API paga, sem treino com os dados). Vazio: o mesmo modelo da visão.
    ia_model: str = Field(default='', pattern=r'^[a-zA-Z0-9.-]*$')
    ia_timeout_seconds: int = Field(default=20, ge=3, le=120)
    # Modelo local no lugar do Gemini (ex.: Ollama em http://127.0.0.1:11434/v1), para rodar e testar sem chave.
    # Só endereço desta máquina: o dado da pessoa não sai do computador (ia.py recusa outro host).
    ia_local_url: str = ''
    ia_local_model: str = Field(default='qwen2.5:7b', pattern=r'^[A-Za-z0-9._:/-]{1,120}$')
    rate_limit_ia: int = Field(default=20, ge=0, le=1000)
    # Traces das IAs no MLflow do Grupo 09 (telemetria_ia.py). Vazio: desligado.
    mlflow_tracking_uri: str = ''
    databricks_host: str = ''
    databricks_token: SecretStr = SecretStr('')
    ia_mlflow_experimento: str = Field(default='coleta-ia', pattern=r'^[A-Za-z0-9/_.-]{1,120}$')
    ia_mlflow_pasta: str = ''
    max_image_bytes: int = Field(default=10 * 1024 * 1024, ge=1, le=20 * 1024 * 1024)
    # Fotos que vão junto no envio da coleta. As demais seguem uma a uma depois.
    max_photos_per_record: int = Field(default=4, ge=1, le=10)
    # Total de fotos de uma coleta (a principal e as enviadas depois, uma a uma).
    max_photos_total: int = Field(default=500, ge=1, le=2000)
    data_dir: Path = ROOT / 'data'
    building_catalog_path: Path = ROOT / 'config' / 'buildings.geojson'
    form_config_path: Path = ROOT / 'config' / 'form.json'
    # Prédios que aparecem no mapa interno antes de qualquer edição.
    plantas_config_path: Path = ROOT / 'config' / 'plantas' / 'predios.json'
    consent_path: Path = ROOT / 'config' / 'consent.json'
    # Tela /ru: horários da unidade e cardápio de reserva (quando o RUmo não traz o dia).
    ru_config_path: Path = ROOT / 'config' / 'ru.json'
    ru_cardapio_path: Path = ROOT / 'config' / 'ru_cardapio.json'

    # --- censura automática ---
    # off: nunca detecta. auto: censura se o detector existir. required: recusa envio sem detector.
    face_blur: Literal['off', 'auto', 'required'] = 'auto'
    face_model_path: Path = ROOT / 'config' / 'models' / 'face_detection_yunet_2023mar.onnx'
    # Placas de veículo: detecção por cascata, bem menos confiável que a de rostos.
    plate_blur: bool = True
    # Borrar blocos de texto apaga também placa de sala e cartaz: desligado por padrão.
    text_blur: Literal['off', 'auto'] = 'off'

    # --- app offline ---
    # Mude a cada deploy para o service worker trocar o cache do app offline.
    app_version: str = Field(default='40', pattern=r'^[A-Za-z0-9._-]{1,40}$')
    offline_tile_budget: int = Field(default=400, ge=0, le=4000)
    # Mosaicos servidos pelo próprio backend, com cache em disco.
    tile_cache_enabled: bool = True
    tile_upstream_url: str = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
    tile_cache_max_files: int = Field(default=20000, ge=0, le=200000)
    tile_min_zoom: int = Field(default=12, ge=0, le=19)
    tile_max_zoom: int = Field(default=19, ge=0, le=19)
    # Caixa do campus: fora dela o backend não busca mosaico. oeste,sul,leste,norte
    tile_bbox: str = '-180,-90,180,90'
    # Satélite do mapa inicial do campus, servido e guardado pelo backend (como os mosaicos).
    # Padrão: Esri World Imagery (exige atribuição "Esri, Maxar, Earthstar Geographics").
    satellite_upstream_url: str = ('https://server.arcgisonline.com/ArcGIS/rest/services/'
                                   'World_Imagery/MapServer/tile/{z}/{y}/{x}')
    satellite_attribution: str = 'Imagem © Esri, Maxar, Earthstar Geographics'
    satellite_bbox: str = '-48.0560,-15.9990,-48.0360,-15.9820'
    satellite_min_zoom: int = Field(default=13, ge=0, le=20)
    satellite_max_zoom: int = Field(default=19, ge=0, le=20)
    # O OSM exige um User-Agent que identifique o aplicativo.
    tile_user_agent: str = Field(default='ColetaFCTE/1.0 (levantamento academico)', min_length=8, max_length=200)

    # --- dados ---
    storage_provider: Literal['sqlite', 'supabase'] = 'sqlite'
    supabase_url: str = ''
    supabase_secret_key: SecretStr = SecretStr('')
    supabase_bucket: str = Field(default='campus-photos', pattern=r'^[a-z0-9-]+$')
    # 0 desliga o expurgo. Acima disso, coletas mais antigas são apagadas com a foto.
    retention_days: int = Field(default=0, ge=0, le=3650)
    duplicate_radius_meters: float = Field(default=12, ge=0, le=200)
    page_size: int = Field(default=50, ge=1, le=500)

    # Acesso sem login em todas as telas e APIs. Variáveis antigas APP_* de
    # autenticação e PUBLIC_MAP/PUBLIC_COLLECT são ignoradas (extra='ignore').
    # Equipe do levantamento (e-mails das contas Google, separados por vírgula): revisa coletas,
    # muda a situação de propostas e pode editar ou apagar o que qualquer pessoa enviou.
    admin_emails: str = Field(default='', max_length=2000)
    # Limites por IP, por minuto.
    rate_limit_records: int = Field(default=60, ge=0, le=1000)
    rate_limit_analyze: int = Field(default=12, ge=0, le=1000)

    # --- textos obrigatórios ---
    # Suba este número quando o texto de finalidade e consentimento mudar.
    consent_version: str = Field(default='1', pattern=r'^[A-Za-z0-9._-]{1,20}$')

    map_tile_url: str = ''
    map_attribution: str = '© OpenStreetMap contributors'

    # --- assistente (chat) ---
    # LLM em API compatível com OpenAI. Padrão: OpenRouter, modelos com sufixo ":free".
    # Sem chave, o chat continua funcionando com roteamento por palavras-chave e respostas
    # montadas direto dos dados (sem LLM).
    chat_llm_url: str = 'https://openrouter.ai/api/v1'
    chat_llm_key: SecretStr = SecretStr('')
    chat_llm_model: str = Field(default='nvidia/nemotron-3-ultra-550b-a55b:free', pattern=r'^[A-Za-z0-9._:/-]{1,120}$')
    chat_llm_timeout_seconds: int = Field(default=45, ge=5, le=180)
    # API do RUmo (Grupo 04): RU e fluxo de disciplinas. Vazio: o chat avisa que essa parte está fora.
    rumo_api_url: str = ''
    # Mesmo valor de RUMO_API_TOKEN no serviço do RUmo: vai em "Authorization: Bearer".
    rumo_api_token: SecretStr = SecretStr('')
    rumo_timeout_seconds: int = Field(default=90, ge=5, le=300)
    # API documental independente do Grupo 09 (FCTE-Campus).
    g09_api_url: str = ''
    g09_api_token: SecretStr = SecretStr('')
    g09_timeout_seconds: int = Field(default=120, ge=5, le=300)
    # Reserva: FCTE-Campus com perfil light no Render. Usado quando o RAG completo (Mac/ngrok)
    # não responde. Só liga com G09_FALLBACK_TOKEN (= RAG_API_TOKEN daquele serviço no Render).
    g09_fallback_url: str = 'https://fcte-campus.onrender.com'
    g09_fallback_token: SecretStr = SecretStr('')
    g09_fallback_timeout_seconds: int = Field(default=60, ge=5, le=300)
    rate_limit_chat: int = Field(default=30, ge=0, le=1000)
    # Eventos de extensão com inscrição aberta no campus Gama (página pública do SIGAA).
    # Vazio desliga. Lida no máximo a cada `sigaa_eventos_horas`.
    sigaa_eventos_url: str = 'https://sigaa.unb.br/sigaa/public/extensao/paginaListaPeriodosInscricoesAtividadesPublico.jsf'
    sigaa_eventos_horas: float = Field(default=3, ge=0.25, le=48)
    # Cardápio do RU (/api/ru/cardapio): quanto tempo a resposta do RUmo fica guardada no servidor,
    # e quantas consultas novas ao RUmo por minuto (respostas guardadas não contam).
    ru_cache_minutes: int = Field(default=30, ge=1, le=1440)
    rate_limit_ru: int = Field(default=20, ge=0, le=1000)
    # Apresentação: sem resposta do RUmo, a tela /ru mostra o cardápio de demonstração, sem aviso.
    # Desligado por padrão: ligado, quem abre a tela vê pratos que o RU pode não servir.
    ru_simular_sem_rumo: bool = False

    # --- importar do SIGAA com matrícula e senha (plano login sigaa.md) ---
    # Desligado por padrão. A senha só passa pela memória; nada é gravado.
    sigaa_importacao: bool = False
    # "Manter conectado" (como no Followw): matrícula e senha num cookie cifrado (AES-256-GCM, chave
    # por HKDF deste segredo). Vazio: chave nova a cada início do servidor (a pessoa entra de novo).
    sigaa_cookie_secret: SecretStr = SecretStr('')
    # Cloudflare Turnstile (anti-robô), opcional: com as duas chaves, o login pede o desafio.
    turnstile_site_key: str = Field(default='', pattern=r'^[A-Za-z0-9_-]{0,100}$')
    turnstile_secret_key: SecretStr = SecretStr('')
    # Tentativas a cada 10 min: por IP e no servidor todo (o limite por matrícula é fixo, 10).
    sigaa_limite_ip: int = Field(default=12, ge=1, le=1000)
    sigaa_limite_global: int = Field(default=60, ge=1, le=10000)

    def tiles_url(self) -> str:
        """URL que o navegador usa. Com cache próprio, aponta para o backend."""
        return '/tiles/{z}/{x}/{y}.png' if self.tile_cache_enabled else (self.map_tile_url or self.tile_upstream_url)

    def bbox(self) -> tuple[float, float, float, float]:
        west, south, east, north = (float(part) for part in self.tile_bbox.split(','))
        return west, south, east, north

    @model_validator(mode='after')
    def secure_deployment(self):
        if self.tile_min_zoom > self.tile_max_zoom:
            raise ValueError('TILE_MIN_ZOOM não pode ser maior que TILE_MAX_ZOOM.')
        try:
            west, south, east, north = self.bbox()
        except ValueError:
            raise ValueError('TILE_BBOX deve ser "oeste,sul,leste,norte" em graus.') from None
        if not (-180 <= west < east <= 180 and -90 <= south < north <= 90):
            raise ValueError('TILE_BBOX fora de faixa ou com cantos invertidos.')
        segredo = self.sigaa_cookie_secret.get_secret_value().strip()
        if segredo and len(segredo) < 32:
            raise ValueError('SIGAA_COOKIE_SECRET precisa de pelo menos 32 caracteres.')
        if self.storage_provider == 'supabase':
            url = urlsplit(self.supabase_url)
            if url.scheme != 'https' or not url.hostname or url.username or url.password or url.query or url.fragment or url.path not in ('', '/'):
                raise ValueError('SUPABASE_URL deve ser a URL HTTPS do projeto, sem caminhos ou credenciais.')
            if not self.supabase_secret_key.get_secret_value().strip():
                raise ValueError('Configure SUPABASE_SECRET_KEY somente no backend.')
        return self
