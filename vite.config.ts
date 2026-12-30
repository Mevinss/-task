import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

// На сайте /api/google выполняет Vercel, а на ноутбуке ту же функцию зовёт сервер разработки.
const localApi: Plugin = {
  name: 'local-api',
  configureServer(server) {
    server.middlewares.use('/api/google', async (req, res) => {
      if (req.method !== 'POST') { res.statusCode = 405; return void res.end(); }
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const { POST } = await import('./api/google.mjs' as string);
      const out: Response = await POST(new Request('http://localhost/api/google', { method: 'POST', body: Buffer.concat(chunks) }));
      res.statusCode = out.status;
      out.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(Buffer.from(await out.arrayBuffer()));
    });
  },
};

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), localApi],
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
