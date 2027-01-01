import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {createHash} from 'crypto';
import {readdirSync, readFileSync} from 'fs';
import path from 'path';
import {pathToFileURL} from 'url';
import {defineConfig, loadEnv, type Plugin} from 'vite';

// На сайте функции из api/ выполняет Vercel, а на ноутбуке их зовёт сервер разработки.
const localApi: Plugin = {
  name: 'local-api',
  configureServer(server) {
    Object.assign(process.env, loadEnv('development', __dirname, ['VITE_SUPABASE_', 'GEMINI_', 'TELEGRAM_']));
    for (const name of ['google', 'pay', 'chat', 'telegram']) server.middlewares.use(`/api/${name}`, async (req, res) => {
      if (req.method !== 'POST') { res.statusCode = 405; return void res.end(); }
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const { POST } = await import(pathToFileURL(path.resolve(__dirname, `api/${name}.mjs`)).href);
      const out: Response = await POST(new Request(`http://localhost/api/${name}`, { method: 'POST', headers: { authorization: req.headers.authorization ?? '' }, body: Buffer.concat(chunks) }));
      res.statusCode = out.status;
      out.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(Buffer.from(await out.arrayBuffer()));
    });
  },
};

// Список файлов для запуска без интернета. Разбор PDF большой и нужен редко, он сохранится после первого использования.
const offline: Plugin = {
  name: 'offline',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const pub = path.resolve(__dirname, 'public');
    if (!bundle['index.html']) this.error('index.html не попал в версию для запуска без интернета');
    const hash = createHash('sha256');
    const files = ['/', ...readdirSync(pub).map((f) => { hash.update(f).update(readFileSync(path.join(pub, f))); return `/${f}`; })];
    for (const [name, f] of Object.entries(bundle).sort(([a], [b]) => a.localeCompare(b))) {
      if (!name.startsWith('assets/')) { if (f.type === 'asset') hash.update(f.source); continue; }
      hash.update(name);
      if (!/pdf/.test(name)) files.push(`/${name}`);
    }
    const source = readFileSync(path.resolve(__dirname, 'src/app/sw.js'), 'utf8');
    hash.update(source);
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: source.replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12))).replace("['__FILES__']", JSON.stringify(files)) });
  },
};

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), localApi, offline],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
