// Writes the production copy of the website to dist/public: scripts and styles minified,
// comments removed, and the offline engine left out (the server keeps the bank and model).
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { transformSync } from 'esbuild';

const src = 'docs', out = 'dist/public';
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(src, out, { recursive: true, filter: path => !/(^|\/)(assets\/engine\.js|README[^/]*\.md)$/.test(path) });
let saved = 0;
for (const entry of readdirSync(out, { recursive: true, withFileTypes: true })) {
  const path = join(entry.parentPath, entry.name), ext = extname(entry.name);
  if (!entry.isFile() || !['.js', '.css', '.html'].includes(ext)) continue;
  const before = readFileSync(path, 'utf8');
  const after = ext === '.html'
    ? before.replace(/<!--[\s\S]*?-->/g, '').replace(/\n\s+/g, '\n')
    : transformSync(before, { loader: ext.slice(1), minify: true, legalComments: 'none', target: ext === '.js' ? 'es2020' : undefined }).code;
  writeFileSync(path, after);
  saved += before.length - after.length;
}
console.log(`dist/public written (${Math.round(saved / 1024)} KB smaller)`);
