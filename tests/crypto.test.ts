import { describe, expect, it } from 'vitest';
import { open, openJson, seal, sealJson } from '../server/crypto.js';
describe('encryption at rest', () => {
  it('round-trips and hides the plaintext', () => {
    const sealed = seal('my secret goal');
    expect(sealed).not.toContain('secret'); expect(open(sealed)).toBe('my secret goal');
    expect(seal('x')).not.toBe(seal('x'));
    expect(openJson(sealJson({ a: 1 }))).toEqual({ a: 1 });
    expect(open('{"legacy":true}')).toBe('{"legacy":true}');
  });
  it('rejects tampered data', () => {
    const s = seal('hello'); const t = s.slice(0, -4) + (s.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    expect(() => open(t)).toThrow();
  });
});
