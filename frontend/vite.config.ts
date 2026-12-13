import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {defineConfig, type Plugin} from 'vite';
import react from '@vitejs/plugin-react';
import {VitePWA} from 'vite-plugin-pwa';

// Mesmas rotas que o FastAPI entrega (backend/web.py), para o `npm run dev` abrir igual.
const PAGINAS: Record<string, string> = {
  // Apresentação do Grupo 09: rota sem link em lugar nenhum (noindex).
  '/palco-g09-7q2m': '/apresentacao.html',
};

function rotasDasPaginas(): Plugin {
  return {
    name: 'rotas-das-paginas',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const [caminho, busca] = (req.url || '').split('?');
        if (PAGINAS[caminho]) req.url = PAGINAS[caminho] + (busca ? `?${busca}` : '');
        next();
      });
    },
  };
}


/* A abertura (logo Kampi animada) aparece na hora, inclusive no primeiro acesso sem cache:
   1) o CSS dela vai embutido no <head> do index.html (antes dependia do bundle de JS/CSS);
   2) as folhas de estilo do app (campus.css tem ~230 kB) saem do <head> e entram logo depois
      da abertura no <body>: assim só bloqueiam o que vem depois dela, e a logo pinta antes.
   Os módulos (deferidos) continuam esperando essas folhas carregarem antes de rodar. */
function aberturaNaHora(): Plugin {
  const MARCA = '<!-- /abertura';
  return {
    name: 'abertura-na-hora',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        if (!html.includes(MARCA)) return html;
        const ler = (arq: string) => readFileSync(resolve(import.meta.dirname, arq), 'utf8')
          .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, ' ');
        // A paleta (só variáveis, ~3 kB) vem junto: a abertura pinta antes dos tokens semânticos.
        const css = ler('src/styles/tokens/paleta.css') + ler('src/styles/abertura.css');
        // Sem os semânticos ainda: o tema escuro pela paleta (o tema.js já pôs data-theme).
        const escuro = ':root[data-theme=dark] .ab{background:var(--pal-grafite-900);color:var(--pal-papel-100);--ab-azul:var(--pal-azul-450)}:root[data-theme=dark] .ab-texto{color:var(--pal-papel-300)}';
        const folhas: string[] = [];
        let saida = html.replace(/\s*<link rel="stylesheet"[^>]*>/g, (tag) => { folhas.push(tag.trim()); return ''; });
        saida = saida.replace('</head>', `  <style id="abertura-css">${css}${escuro}</style>\n</head>`);
        return saida.replace(MARCA, `${folhas.join('\n  ')}\n  ${MARCA}`);
      },
    },
  };
}

/* O CSS de cada tela é baixado quando ela abre, e o Vite o põe no <head>. Como a aberturaNaHora leva o
   CSS principal (com o kit) para o <body>, o da tela ficava antes do kit e perdia os empates, só em
   produção (o RU saía com o padding e o seletor 2D/3D errados). Aqui ele entra no fim do <body>, depois
   do kit, na mesma ordem do `npm run dev`. */
function cssDasTelasDepoisDoKit(): Plugin {
  const NO_HEAD = 'document.head.appendChild(';
  let trocou = false;
  return {
    name: 'css-das-telas-depois-do-kit',
    apply: 'build',
    transform(codigo, id) {
      if (!id.includes('vite/preload-helper') || !codigo.includes(NO_HEAD)) return null;
      trocou = true;
      return {code: codigo.replace(NO_HEAD, 'document.body.appendChild('), map: null};
    },
    buildEnd(erro) {
      if (!erro && !trocou) this.error('O Vite mudou o preload-helper: o CSS das telas voltaria a entrar antes do kit.');
    },
  };
}

const BACKEND = process.env.BACKEND_URL || 'http://127.0.0.1:8000';

export default defineConfig({
  plugins: [
    react(),
    rotasDasPaginas(),
    aberturaNaHora(),
    cssDasTelasDepoisDoKit(),
    // Só injeta a lista de arquivos do build no service worker (src/sw.ts); o resto é nosso.
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false,
      manifest: false,
      injectManifest: {
        // Só o que passa pelo Vite; os arquivos de public/ estão em PUBLICOS, no próprio sw.ts.
        globPatterns: ['static/**/*.{js,css,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
      devOptions: {enabled: false},
    }),
  ],
  build: {
    outDir: 'dist',
    // "assets/" fica para os dados e ícones (public/assets), servidos sem hash.
    assetsDir: 'static',
    target: 'es2022',
    sourcemap: true,
    // MapLibre sozinho tem ~800 kB; o aviso padrão (500 kB) não ajuda aqui.
    chunkSizeWarningLimit: 1000,
    // Bibliotecas grandes em arquivos próprios: mudam pouco e ficam no cache entre deploys.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/},
            // Mapa 3D e prato 3D do RU: só baixa quando a tela pede.
            {name: 'three', test: /node_modules[\\/]three[\\/]/},
          ],
        },
      },
      input: {
        campus: resolve(import.meta.dirname, 'index.html'),
        apresentacao: resolve(import.meta.dirname, 'apresentacao.html'),
      },
    },
  },
  worker: {format: 'es'},
  server: {
    port: 5173,
    // changeOrigin: false mantém o Host do Vite; o backend compara Origin com Host e recusava o
    // POST do chat (403) quando o proxy trocava o Host pelo do backend.
    proxy: Object.fromEntries(['/api', '/health', '/tiles', '/ping', '/perguntar'].map((p) => [p, {target: BACKEND, changeOrigin: false}])),
  },
});
