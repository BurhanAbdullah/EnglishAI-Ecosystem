import cluster from 'node:cluster';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { config, features } from './config.js';
import { cleanup, db, migrate } from './db.js';

// Works from source (server/) and from the compiled output (dist/server/).
let root = dirname(fileURLToPath(import.meta.url));
while (!existsSync(join(root, 'package.json'))) root = dirname(root);

async function primary(): Promise<void> {
  const applied = await migrate(root);
  if (applied.length) console.log(`[db] applied ${applied.join(', ')}`);
  let stopping = false;
  for (let i = 0; i < config.workers; i++) cluster.fork();
  let ready = 0;
  cluster.on('listening', () => {
    if (++ready === config.workers) console.log(`Modern English is running on port ${config.port} with ${config.workers} worker(s). GitHub login: ${features.github ? 'on' : 'off'} · email: ${features.mail ? 'on' : 'off'} · AI coach: ${features.llm ? 'on' : 'off'}`);
  });
  cluster.on('message', (from, message) => {
    for (const worker of Object.values(cluster.workers ?? {})) if (worker && worker !== from && worker.isConnected()) worker.send(message);
  });
  cluster.on('exit', (worker, code, signal) => {
    if (stopping) { if (!Object.keys(cluster.workers ?? {}).length) process.exit(0); return; }
    console.error(`[app] worker ${worker.process.pid} stopped (${signal ?? code}); starting another`);
    setTimeout(() => { if (!stopping) cluster.fork(); }, 1000);
  });
  const tidy = () => cleanup().catch(error => console.error('[db] cleanup failed:', error.message));
  void tidy();
  setInterval(tidy, 6 * 3600_000).unref();
  const stop = () => {
    if (stopping) return;
    stopping = true;
    for (const worker of Object.values(cluster.workers ?? {})) worker?.kill('SIGTERM');
    setTimeout(() => process.exit(0), 12_000).unref();
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

function worker(): void {
  const server = createApp(root);
  server.listen({ port: config.port, host: '0.0.0.0', backlog: 8192 });
  process.on('SIGINT', () => {}); // the primary decides when to stop
  process.on('SIGTERM', () => {
    server.close(() => { void db().end().finally(() => process.exit(0)); });
    server.closeIdleConnections();
    setTimeout(() => process.exit(0), 10_000).unref();
  });
}

if (cluster.isPrimary) primary().catch(error => { console.error('Could not start:', error.message); process.exit(1); });
else worker();
