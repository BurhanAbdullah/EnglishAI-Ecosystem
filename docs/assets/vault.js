/* Encrypts what the site saves in this browser (AES-256-GCM). The key is made on the device, kept in
   IndexedDB and can't be exported. This protects the stored files; anyone who can open this browser
   profile can still open the site and see the progress. Backups can be locked with a password. */
(() => {
  const PREFIX = 'enc1:', enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const request = r => new Promise((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
  let keyPromise;
  function deviceKey() {
    return keyPromise ||= (async () => {
      const open = indexedDB.open('modern-english', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('keys');
      const db = await request(open), store = mode => db.transaction('keys', mode).objectStore('keys');
      const saved = await request(store('readonly').get('device'));
      if (saved) return saved;
      const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      try { await request(store('readwrite').add(key, 'device')); return key; }
      catch { return request(store('readonly').get('device')); } // another tab made it first
    })();
  }
  async function encrypt(key, text) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
    return { iv: b64(iv), data: b64(data) };
  }
  const decrypt = async (key, iv, data) => dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(data)));
  const passwordKey = async (password, salt) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' },
    await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);

  window.MEVault = {
    /** For browser storage. Falls back to plain text only where the browser has no encryption. */
    async seal(text) {
      try { const { iv, data } = await encrypt(await deviceKey(), text); return `${PREFIX}${iv}:${data}`; } catch { return text; }
    },
    /** Returns null when the value can't be read. */
    async open(value) {
      if (!value?.startsWith(PREFIX)) return value;
      try { const [iv, data] = value.slice(PREFIX.length).split(':'); return await decrypt(await deviceKey(), iv, data); } catch { return null; }
    },
    async lock(text, password) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      return JSON.stringify({ locked: 1, salt: b64(salt), ...(await encrypt(await passwordKey(password, salt), text)) });
    },
    async unlock(file, password) { return decrypt(await passwordKey(password, unb64(file.salt)), file.iv, file.data); },
  };
})();
