import { availableParallelism } from 'node:os';

const num = (name: string, fallback: number): number => {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) throw new Error(`${name} must be a positive number, got "${raw}"`);
  return value;
};
const str = (name: string): string => (process.env[name] ?? '').trim();

const workers = Math.max(1, num('WEB_CONCURRENCY', availableParallelism()));

export const config = {
  port: num('PORT', 3000),
  databaseUrl: str('DATABASE_URL'),
  /** Public address, e.g. https://english.example.org. Used in emails and the GitHub callback. */
  siteUrl: (str('SITE_URL') || str('RENDER_EXTERNAL_URL')).replace(/\/+$/, ''),
  /** Number of reverse proxies in front of the app. 0 ignores X-Forwarded-* headers. */
  trustProxy: num('TRUST_PROXY', 0),
  workers,
  /** Database connections across all worker processes of this instance. */
  poolSize: Math.max(2, Math.floor(num('PG_POOL_TOTAL', 40) / workers)),
  sessionDays: num('SESSION_DAYS', 30),
  attemptRetentionDays: num('ATTEMPT_RETENTION_DAYS', 365),
  rateLimits: str('RATE_LIMITS') !== 'off',
  github: { id: str('OAUTH_CLIENT_ID'), secret: str('OAUTH_CLIENT_SECRET'), api: 'https://api.github.com', web: 'https://github.com' },
  mail: { from: str('EMAIL_FROM'), key: str('EMAIL_PROVIDER_API_KEY'), url: str('EMAIL_API_URL') || 'https://api.resend.com/emails' },
  /** Any OpenAI-compatible endpoint, including a local Ollama or vLLM server. */
  llm: { url: str('LLM_BASE_URL').replace(/\/+$/, ''), key: str('LLM_API_KEY'), model: str('LLM_MODEL'), concurrency: num('LLM_CONCURRENCY', 8) },
  adminEmail: str('ADMIN_BOOTSTRAP_EMAIL').toLowerCase(),
};

export const features = {
  github: Boolean(config.github.id && config.github.secret && config.siteUrl),
  mail: Boolean(config.mail.from && config.mail.key && config.siteUrl),
  llm: Boolean(config.llm.url && config.llm.model),
};
