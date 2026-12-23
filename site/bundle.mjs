/* Собирает каждую страницу в ОДИН файл: стили, скрипт и логотип внутри.
   Такой файл кладётся прямо в F:\Имидж и открывается двойным кликом.
   node bundle.mjs   (после node build.mjs)                               */

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dist = (f) => join(root, 'dist', f);
const outDir = join(root, '..');                 // F:\Имидж

const PAGES = {                                  // исходник → имя одного файла
  'index.html': 'index.html',
  'kk/index.html': 'index-kk.html',
  'en/index.html': 'index-en.html',
};

const css = readFileSync(dist('assets/styles.css'), 'utf8');
const js = readFileSync(dist('assets/app.js'), 'utf8');

const dataUri = (file, mime) =>
  `data:${mime};base64,${readFileSync(dist(`assets/${file}`)).toString('base64')}`;

const svg = Object.fromEntries(
  ['logo-full.svg', 'logo-crest.svg', 'logo-word.svg', 'flower.svg', 'bloom.svg']
    .map((f) => [f, dataUri(f, 'image/svg+xml')]),
);
const favicon = dataUri('favicon.png', 'image/png');

// картинки внутри CSS — тоже внутрь
let cssInline = css;
for (const [name, uri] of Object.entries(svg)) {
  cssInline = cssInline.split(`url(${name})`).join(`url("${uri}")`);
}

for (const [from, to] of Object.entries(PAGES)) {
  let html = readFileSync(dist(from), 'utf8');

  // замена строкой съела бы $$ в коде (это спецсимвол String.replace) —
  // поэтому везде функция: она отдаёт текст как есть
  html = html
    .replace(/<link rel="stylesheet" href="[^"]*assets\/styles\.css[^"]*">/, () => `<style>\n${cssInline}\n</style>`)
    .replace(/<script src="[^"]*assets\/app\.js[^"]*" defer><\/script>/, () => `<script>\n${js}\n</script>`)
    .replace(/<link rel="stylesheet" href="[^"]*assets\/leaflet\.css">/, () => `<style>\n${readFileSync(dist('assets/leaflet.css'), 'utf8')}\n</style>`)
    .replace(/<script src="[^"]*assets\/leaflet\.js" defer><\/script>/, () => `<script>\n${readFileSync(dist('assets/leaflet.js'), 'utf8')}\n</script>`)
    .replace(/href="[^"]*assets\/favicon\.png"/g, () => `href="${favicon}"`)
    .replace(/content="[^"]*assets\/og\.jpg"/g, () => `content="${favicon}"`);

  // переключатель языков — на соседние файлы
  for (const [src, file] of Object.entries(PAGES)) {
    const dir = src === 'index.html' ? '' : src.slice(0, 3);   // '', 'kk/', 'en/'
    html = html
      .replace(new RegExp(`href="(\\.\\./)?${dir}index\\.html"`, 'g'), `href="${file}"`)
      .replace(/href="index\.html"(?=[^>]*class="brand")/g, 'href="index.html"');
  }
  html = html.replace(/href="\.\.\/index\.html"/g, 'href="index.html"');

  // фотографии — внутрь файла, чтобы он остался одним файлом
  for (const f of readdirSync(dist('assets')).filter((f) => f.endsWith('.jpg'))) {
    const uri = dataUri(f, 'image/jpeg');
    html = html.split(`assets/${f}`).join(uri).split(`url('${f}')`).join(`url('${uri}')`);
  }

  // абсолютные ссылки на сайт в og:image и JSON-LD остаются — они для поисковиков
  if (/(src|href)="(\.\.\/)?assets\//.test(html)) throw new Error(`${to}: остался внешний файл`);

  // встроенный скрипт должен разбираться — иначе страница молча не оживёт
  const inline = html.match(/<script>([\s\S]*?)<\/script>/);
  if (!inline) throw new Error(`${to}: скрипт не встроился`);
  new vm.Script(inline[1], { filename: to });

  writeFileSync(join(outDir, to), html, 'utf8');
  console.log(`  ../${to}`, (Buffer.byteLength(html) / 1024).toFixed(0), 'КБ');
}
