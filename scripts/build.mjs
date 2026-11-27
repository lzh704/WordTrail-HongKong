import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = p => readFileSync(resolve(root, p), 'utf8');
let html = read('index.html');
// 只合併本項目的腳本和 CSS；外部 CDN 保持原樣。
html = html.replace(/<link rel="stylesheet" href="((?:css)\/[^"<>]+)">/g,
  (_, path) => `<style>\n${read(path)}\n</style>`);
html = html.replace(/<script src="((?:data|js)\/[^"<>]+)"><\/script>/g,
  (_, path) => `<script>\n${read(path).replace(/<\/script/gi, '<\\/script')}\n</script>`);
const out = resolve(root, 'dist/index.html');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html, 'utf8');
console.log(`Build complete: ${out}`);
