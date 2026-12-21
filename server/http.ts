import type { IncomingMessage, ServerResponse } from 'node:http';
import { config } from './config.js';

export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly retryAfter?: number) { super(message); }
}
export const busy = () => new HttpError(503, 'busy', 'The service is busy. Please try again in a few seconds.', 5);

export function clientIp(req: IncomingMessage): string {
  if (config.trustProxy > 0) {
    const hops = String(req.headers['x-forwarded-for'] ?? '').split(',').map(v => v.trim()).filter(Boolean);
    // Only the entries added by our own proxies can be trusted. Earlier ones are sent by the client.
    const ip = hops[hops.length - config.trustProxy];
    if (ip) return ip;
  }
  return req.socket.remoteAddress ?? 'unknown';
}

export function isHttps(req: IncomingMessage): boolean {
  if (config.siteUrl) return config.siteUrl.startsWith('https://');
  return config.trustProxy > 0 && String(req.headers['x-forwarded-proto'] ?? '').split(',')[0]!.trim() === 'https';
}

export function cookie(req: IncomingMessage, name: string): string | null {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return null;
}

export function setCookie(req: IncomingMessage, res: ServerResponse, name: string, value: string, maxAge: number): void {
  res.appendHeader('Set-Cookie', `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${isHttps(req) ? '; Secure' : ''}`);
}

export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const data = Buffer.from(JSON.stringify(body));
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': data.length, 'Cache-Control': 'no-store' });
  res.end(data);
}

export function redirect(res: ServerResponse, location: string): void {
  res.writeHead(302, { Location: location, 'Cache-Control': 'no-store' });
  res.end();
}

export async function readJson(req: IncomingMessage, limit: number): Promise<unknown> {
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) throw new HttpError(415, 'unsupported_type', 'Send JSON.');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'too_large', 'The request is too large.');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new HttpError(400, 'invalid_json', 'The request is not valid JSON.'); }
}

/** Block other websites from sending requests with a learner's cookie. */
export function assertSameOrigin(req: IncomingMessage): void {
  const origin = req.headers.origin;
  if (req.headers['sec-fetch-site'] === 'cross-site') throw new HttpError(403, 'cross_site', 'Request blocked.');
  if (!origin) return;
  let host = '';
  try { host = new URL(origin).host; } catch { /* "null" or malformed */ }
  const own = config.siteUrl ? new URL(config.siteUrl).host : '';
  if (host !== req.headers.host && host !== own) throw new HttpError(403, 'cross_site', 'Request blocked.');
}
