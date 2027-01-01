import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, relative, sep } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
interface Asset { type: string; etag: string; raw: Buffer; br: Buffer | null; gzip: Buffer | null; cache: string }

/** The whole site is under 1 MB, so it is compressed once at startup and served from memory. */
export class StaticSite {
  private files = new Map<string, Asset>();
  constructor(root: string, options: { exclude?: string[] } = {}) {
    for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || !TYPES[extname(entry.name)]) continue;
      const path = join(entry.parentPath, entry.name);
      const url = `/${relative(root, path).split(sep).join('/')}`;
      if (options.exclude?.includes(url)) continue;
      this.add(url, readFileSync(path));
    }
  }
  private add(url: string, raw: Buffer): void {
    const type = TYPES[extname(url)]!;
    const text = /text|javascript|svg|json/.test(type);
    this.files.set(url, {
      type, raw, etag: `"${createHash('sha256').update(raw).digest('base64url').slice(0, 20)}"`,
      br: text ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }) : null,
      gzip: text ? gzipSync(raw) : null,
      cache: url.endsWith('.html') || url === '/sw.js' || url.endsWith('.webmanifest') ? 'no-cache' : 'public, max-age=300, stale-while-revalidate=86400',
    });
  }
  serve(req: IncomingMessage, res: ServerResponse, pathname: string): void {
    let file = this.files.get(pathname === '/' ? '/index.html' : pathname) ?? this.files.get(`${pathname}.html`);
    let status = 200;
    if (!file) { file = this.files.get('/404.html'); status = 404; }
    if (!file) { res.writeHead(404).end(); return; }
    const headers: Record<string, string | number> = { 'Content-Type': file.type, ETag: file.etag, 'Cache-Control': status === 200 ? file.cache : 'no-store', Vary: 'Accept-Encoding' };
    if (status === 200 && req.headers['if-none-match']?.includes(file.etag)) { res.writeHead(304, headers).end(); return; }
    const accept = String(req.headers['accept-encoding'] ?? '');
    let body = file.raw;
    if (file.br && /\bbr\b/.test(accept)) { body = file.br; headers['Content-Encoding'] = 'br'; }
    else if (file.gzip && /\bgzip\b/.test(accept)) { body = file.gzip; headers['Content-Encoding'] = 'gzip'; }
    headers['Content-Length'] = body.length;
    res.writeHead(status, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  }
}
