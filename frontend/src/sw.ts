/* Service worker do Kampi: o app abre e mostra a última cópia dos dados sem rede.

   Páginas, JS, CSS e mapas vêm sempre da rede primeiro (o servidor responde
   304 quando nada mudou) e a cópia guardada só entra sem rede ou com rede
   travada. Assim um deploy novo aparece no próximo carregamento, sem aba
   anônima. A versão abaixo muda sozinha a cada deploy (backend/web.py) e o
   activate apaga os caches das versões antigas.

   Tipado como script (não módulo): os testes rodam o código no Node (tests/test_service_worker.py). */

/// <reference lib="webworker" />
const sw = self as unknown as ServiceWorkerGlobalScope;

const VERSION = '__APP_VERSION__';
const SHELL = `kampi-shell-${VERSION}`;
// Última cópia das respostas da API (mapas internos, catálogo): sobrevive aos deploys,
// para quem está sem rede não perder os mapas só porque o app mudou de versão.
const DATA = 'kampi-dados';
// Rede lenta demais com cópia guardada: usa a cópia (e a resposta nova ainda atualiza o cache).
const NETWORK_TIMEOUT = 6000;

// Tudo que o app precisa para abrir sem rede nenhuma: as páginas, os arquivos do build (JS e
// CSS com hash, injetados pelo vite-plugin-pwa) e os de public/ que as páginas pedem sem passar
// pelo empacotador (tema e teclado rodam antes de pintar; fonte, ícones e mapas do campus).
const PUBLICOS = [
  '/manifest.webmanifest',
  '/assets/js/tema.js',
  '/assets/js/teclado.js',
  '/assets/fonts/InterVariable.woff2',
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.png',
  '/assets/icons/favicon.svg',
  '/assets/marca/kampi-vertical-cor.svg',
  '/assets/marca/kampi-vertical-negativo.svg',
  '/assets/data/campus.geojson',
  '/assets/data/exteriores.geojson',
  '/assets/data/chao.geojson',
  '/assets/data/viaduto.geojson',
];
const DO_BUILD = (self.__WB_MANIFEST || []).map((e) => `/${(typeof e === 'string' ? e : e.url).replace(/^\//, '')}`);
const SHELL_FILES = ['/', ...PUBLICOS, ...DO_BUILD];

// Páginas do app. Outras navegações (/docs, downloads de /api/export.*) vão direto à rede.
const PAGES = ['/'];

// Respostas pequenas que valem guardar para o app abrir configurado offline.
// /api/ru/cardapio: sem rede, a tela do RU mostra o último cardápio visto (com aviso).
const DATA_PATHS = ['/health', '/api/chat/estado', '/api/buildings', '/api/buildings/catalog', '/api/suggestions', '/api/form', '/api/consent', '/api/ru/cardapio', '/api/eventos/sigaa'];

sw.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    // addAll falha por inteiro se um arquivo faltar; aqui cada um é independente.
    // 'no-cache' revalida com o servidor: arquivo igual volta como 304, sem baixar de novo.
    await Promise.all(SHELL_FILES.map(async (file) => {
      try {
        const response = await fetch(file, {cache: 'no-cache', credentials: 'same-origin'});
        if (response.ok && !response.redirected) await cache.put(file, response);
      } catch { /* sem rede na instalação: o fetch seguinte tenta de novo */ }
    }));
    await sw.skipWaiting();
  })());
});

sw.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL, DATA]);
    await Promise.all((await caches.keys()).filter((key) => !keep.has(key)).map((key) => caches.delete(key)));
    await sw.clients.claim();
  })());
});

function offline(): Response {
  return new Response('Sem conexão e sem cópia guardada deste arquivo.', {
    status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}});
}

// Rede primeiro; a cópia do cache só sem rede, com erro 5xx (servidor acordando) ou rede travada.
async function networkFirst(event: FetchEvent, request: Request, key: Request | string = request): Promise<Response> {
  const fresh = fetch(request);
  // Guarda em segundo plano (o clone sai antes de a página ler a resposta), sem atrasar a página.
  event.waitUntil(fresh.then((response) => {
    // Resposta redirecionada não pode servir uma navegação depois: não guarda.
    if (!response.ok || response.type !== 'basic' || response.redirected) return null;
    const copy = response.clone();
    return caches.open(SHELL).then((cache) => cache.put(key, copy));
  }).catch(() => null));
  const hit = await caches.open(SHELL).then((cache) => cache.match(key, {ignoreSearch: true}));
  if (!hit) return fresh.catch(() => offline());
  // Código do app (JS/CSS) nunca sai do cache só porque o servidor está lento: misturar
  // versões rodava o motor de rotas antigo com a página nova. Só sem rede nenhuma.
  if (/\.(js|mjs|css|geojson)$/.test(new URL(request.url || String(key), sw.location.href).pathname)) {
    try { const r = await fresh; if (r.status < 500) return r; } catch { /* sem rede */ }
    return hit;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), NETWORK_TIMEOUT); });
  try {
    const response = await Promise.race([fresh, slow]);
    // 401 precisa chegar ao navegador (pede a senha); 404 também é resposta de verdade.
    if (response && response.status < 500) return response;
  } catch { /* sem rede */ } finally {
    clearTimeout(timer);
  }
  return hit;
}

async function dataFirst(request: Request): Promise<Response> {
  const cache = await caches.open(DATA);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    const hit = await cache.match(request);
    if (hit) {
      // O app precisa saber que está vendo a última cópia conhecida, não o estado atual.
      const headers = new Headers(hit.headers);
      headers.set('X-Offline-Cache', 'true');
      return new Response(await hit.blob(), {status: hit.status, headers});
    }
    return new Response(JSON.stringify({detail: 'Sem conexão e sem cópia local.', offline: true}),
                        {status: 503, headers: {'Content-Type': 'application/json'}});
  }
}

sw.addEventListener('fetch', (event) => {
  const {request} = event;
  if (request.method !== 'GET') return;  // envios nunca passam por cache
  const url = new URL(request.url);
  if (url.origin !== sw.location.origin) return;  // APIs de terceiros (clima etc.) nunca são guardadas
  if (request.mode === 'navigate') {
    if (!PAGES.includes(url.pathname)) return;  // /docs, downloads da exportação etc.
    // Uma cópia por página, sem o ?tela=... da URL.
    event.respondWith(networkFirst(event, request, url.pathname));
    return;
  }
  // Mapas internos e plantas de fundo: rede primeiro, última cópia quando offline.
  if (DATA_PATHS.includes(url.pathname) || url.pathname.startsWith('/api/plantas') || url.pathname === '/api/propostas') {
    event.respondWith(dataFirst(request));
    return;
  }
  if (url.pathname === '/sw.js' || url.pathname === '/ping' || url.pathname.startsWith('/api/')) return;
  if (!url.pathname.startsWith('/assets/') && !url.pathname.startsWith('/static/') && !PAGES.includes(url.pathname)
      && url.pathname !== '/manifest.webmanifest') return;
  event.respondWith(networkFirst(event, request));
});
