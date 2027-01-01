// Builds every app icon from docs/assets/logo.svg. Run: node scripts/make-icons.mjs (needs Playwright).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const svg = readFileSync('docs/assets/logo.svg', 'utf8');
const full = svg.replace('rx="17"', 'rx="0"'); // square art for masks and Apple
const browser = await chromium.launch(), page = await browser.newPage();
async function png(size, art, scale = 1) {
  await page.setViewportSize({ width: size, height: size });
  const inner = Math.round(size * scale), src = `data:image/svg+xml;base64,${Buffer.from(art).toString('base64')}`;
  // Maskable icons keep the drawing inside the safe circle on a solid background.
  await page.setContent(`<body style="margin:0;display:grid;place-items:center;width:${size}px;height:${size}px;background:${scale < 1 ? '#143a66' : 'transparent'}"><img src="${src}" width="${inner}" height="${inner}">`);
  await page.locator('img').evaluate(i => i.decode());
  return page.screenshot({ omitBackground: true });
}
const save = (name, data) => writeFileSync(`docs/assets/icons/${name}`, data);
const ico = [];
for (const s of [16, 24, 32, 48, 64, 128, 192, 256, 512]) { const data = await png(s, svg); save(`icon-${s}.png`, data); if ([16, 24, 32, 48, 64, 128, 256].includes(s)) ico.push([s, data]); }
for (const s of [192, 512]) save(`maskable-${s}.png`, await png(s, full, 0.8));
save('apple-touch-icon.png', await png(180, full));
// Windows .ico: a small header, one directory entry per size, then the PNG files.
const head = Buffer.alloc(6 + 16 * ico.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(ico.length, 4);
let offset = head.length;
ico.forEach(([s, d], i) => { const at = 6 + 16 * i; head.writeUInt8(s % 256, at); head.writeUInt8(s % 256, at + 1); head.writeUInt16LE(1, at + 4); head.writeUInt16LE(32, at + 6); head.writeUInt32LE(d.length, at + 8); head.writeUInt32LE(offset, at + 12); offset += d.length; });
writeFileSync('docs/favicon.ico', Buffer.concat([head, ...ico.map(([, d]) => d)]));
await browser.close();
