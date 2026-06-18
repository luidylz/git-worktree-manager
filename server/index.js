import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createStore } from './store.js';
import { createRouter } from './routes.js';
import { CONFIG_FILE } from './paths.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4317;

// Defense-in-depth: a stray async error must never take the local server down.
process.on('uncaughtException', (err) => console.error('[wt-manager] erro não tratado:', err?.message || err));
process.on('unhandledRejection', (err) => console.error('[wt-manager] rejeição não tratada:', err?.message || err));

const store = createStore(CONFIG_FILE);
const app = express();
app.use(express.json());
if (process.env.WT_DEBUG) {
  app.use('/api', (req, _res, next) => {
    console.log(`[api] ${req.method} ${req.url}`);
    next();
  });
}
app.use('/api', createRouter(store));

// In production, serve the built frontend.
const dist = join(__dirname, '..', 'dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(join(dist, 'index.html')));
}

app.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log(`\n  wt-manager rodando em ${url}\n`);
  if (process.env.NODE_ENV === 'production' && !process.env.WT_NO_OPEN) {
    spawn('open', [url], { stdio: 'ignore', detached: true }).unref();
  }
});
