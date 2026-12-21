import { config } from './config.js';
import { busy, HttpError } from './http.js';

/** Fixed-window counters, held per worker process and bounded in size. */
export class RateLimiter {
  private counts = new Map<string, { n: number; reset: number }>();
  constructor(private readonly max: number, private readonly windowMs: number) {}
  private entry(key: string) {
    const now = Date.now();
    let entry = this.counts.get(key);
    if (!entry || entry.reset <= now) {
      if (this.counts.size >= 50000) {
        for (const [k, v] of this.counts) if (v.reset <= now) this.counts.delete(k);
        if (this.counts.size >= 50000) this.counts.clear();
      }
      entry = { n: 0, reset: now + this.windowMs };
      this.counts.set(key, entry);
    }
    return entry;
  }
  check(key: string): void {
    const entry = this.entry(key);
    if (config.rateLimits && entry.n >= this.max) {
      const seconds = Math.ceil((entry.reset - Date.now()) / 1000);
      throw new HttpError(429, 'rate_limited', `Too many tries. Please wait ${seconds > 90 ? `${Math.ceil(seconds / 60)} minutes` : `${seconds} seconds`}.`, seconds);
    }
  }
  hit(key: string): void { this.entry(key).n++; }
  take(key: string): void { this.check(key); this.hit(key); }
  clear(key: string): void { this.counts.delete(key); }
}

/** Runs at most `concurrency` jobs at once, with a bounded waiting line. */
export class Gate {
  private active = 0;
  private waiting: Array<() => void> = [];
  constructor(private readonly concurrency: number, private readonly maxWaiting: number) {}
  async run<T>(job: () => Promise<T>): Promise<T> {
    if (this.active >= this.concurrency) {
      if (this.waiting.length >= this.maxWaiting) throw busy();
      await new Promise<void>(resolve => this.waiting.push(resolve)); // the finishing job hands over its slot
    } else this.active++;
    try { return await job(); }
    finally {
      const next = this.waiting.shift();
      if (next) next(); else this.active--;
    }
  }
}
