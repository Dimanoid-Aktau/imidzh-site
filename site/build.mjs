/* Renders one template into three stand-alone language pages.
   node build.mjs   →   dist/index.html (ru), dist/kk/, dist/en/      */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = (f) => join(root, 'src', f);
const out = (f) => join(root, 'dist', f);

const i18n = JSON.parse(readFileSync(src('i18n.json'), 'utf8'));
const tpl = readFileSync(src('template.html'), 'utf8');
const S = i18n._site;
const LANGS = ['ru', 'kk', 'en'];
const DIR = { ru: '', kk: 'kk/', en: 'en/' };

// отпечаток файла: меняется только когда меняется содержимое
const stamp = (f) => createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 8);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const write = (rel, text) => {
  mkdirSync(dirname(out(rel)), { recursive: true });
  writeFileSync(out(rel), text, 'utf8');
};

/* ── per-language page ─────────────────────────────────────── */
function render(code) {
  const t = i18n[code];
  const base = code === 'ru' ? '' : '../';
  const canonical = `${S.origin}/${DIR[code]}`;

  const parts = {
    base,
    home: 'index.html',
    origin: S.origin,
    canonical,
    phone: S.phone,
    phone_href: S.phone_href,
    whatsapp: S.whatsapp,
    instagram: S.instagram,
    lat: S.lat,
    lon: S.lon,
    bbox: S.bbox,
    year: S.year,
    vCss: stamp(src('styles.css')),
    vJs: stamp(src('app.js')),
    photoHero: S.photo_hero ? ` style="--photo:url('${S.photo_hero}')"` : '',  // путь от styles.css
    photoAbout: S.photo_about ? ` style="--photo:url('${S.photo_about}')"` : '',  // путь от styles.css

    hreflang: [...LANGS, 'x-default']
      .map((l) => `<link rel="alternate" hreflang="${l}" href="${S.origin}/${DIR[l === 'x-default' ? 'ru' : l]}">`)
      .join('\n'),

    langLinks: LANGS.map((l) => {
      const href = l === code ? 'index.html' : `${base}${DIR[l]}index.html`;
      const cur = l === code ? ' aria-current="true"' : '';
      return `<a href="${href}" hreflang="${l}" lang="${l}"${cur} title="${esc(i18n[l].name)}">${esc(i18n[l].short)}</a>`;
    }).join(''),

    services: t.services.map((s, i) => `
      <li class="card reveal" style="--d:${i * 70}ms">
        <div class="card__ph"${s.img ? ` style="--photo:url('${s.img}')"` : ''}></div>
        <span class="card__n">${esc(s.n)}</span>
        <h3 class="card__t">${esc(s.t)}</h3>
        <p class="card__d">${esc(s.d)}</p>
        <a class="card__go" href="#booking" aria-label="${esc(t.services_cta)}: ${esc(s.t)}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h14M13 6l6 6-6 6"/></svg>
        </a>
      </li>`).join(''),

    price: t.price.map((sec, i) => `
      <section class="price__sec reveal" style="--d:${i * 90}ms">
        <h3 class="price__st">${esc(sec.t)}</h3>
        <div class="price__cols">
          ${sec.groups.map((g) => `
          <div class="pcard">
            <h4 class="pcard__t">${esc(g.g)}</h4>
            <dl class="pcard__l">
              ${g.rows.map(([label, value]) => `<div class="pcard__r"><dt>${esc(label)}</dt><dd>${esc(value)}&nbsp;${esc(t.price_cur)}</dd></div>`).join('\n              ')}
            </dl>
          </div>`).join('')}
        </div>
      </section>`).join(''),

    serviceOptions: t.services.map((s) => `<option value="${esc(s.t)}">${esc(s.t)}</option>`).join('\n                '),

    footerServices: t.services.map((s) => `<a href="#services">${esc(s.t)}</a>`).join('\n          '),

    reviews: t.reviews.map((r, i) => `
          <li class="rv reveal" style="--d:${i * 60}ms">
            <div class="rv__stars" aria-label="5/5">${'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 7.7l5.4-.8z"/></svg>'.repeat(5)}</div>
            <p class="rv__q" aria-hidden="true">&ldquo;</p>
            <blockquote class="rv__t" lang="${r.lang}">${esc(r.t)}</blockquote>
            <div class="rv__f"><span class="rv__a">${esc(r.a)}</span><span class="rv__s">${esc(r.s)}</span></div>
          </li>`).join(''),

    search: `${t.meta_title}. ${t.meta_desc} ${t.about_p1}`.slice(0, 560),
    jsonld: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BeautySalon',
      name: 'Imidzh Beauty Studio',
      alternateName: 'Салон красоты «Имидж»',
      description: t.meta_desc,
      url: canonical,
      image: `${S.origin}/assets/og.jpg`,
      telephone: S.phone,
      inLanguage: code,
      priceRange: '$$',
      address: {
        '@type': 'PostalAddress',
        streetAddress: t.c_address,
        addressLocality: code === 'en' ? 'Aktau' : (code === 'kk' ? 'Ақтау' : 'Актау'),
        addressRegion: code === 'en' ? 'Mangystau Region' : (code === 'kk' ? 'Маңғыстау облысы' : 'Мангистауская область'),
        addressCountry: 'KZ',
      },
      geo: { '@type': 'GeoCoordinates', latitude: S.lat, longitude: S.lon },
      openingHoursSpecification: [{
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: S.hours_open, closes: S.hours_close,
      }],
      sameAs: [S.instagram],
      award: t.perk1,
      aggregateRating: { '@type': 'AggregateRating', ratingValue: '4.9', reviewCount: '350' },
      makesOffer: t.services.map((s) => ({
        '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.t, description: s.d },
      })),
    }),
  };

  /* strings the browser needs at runtime (form labels + WhatsApp number) */
  const runtime = { whatsapp: S.whatsapp };
  for (const k of Object.keys(t)) if (k.startsWith('msg_') || k.startsWith('f_err')) runtime[k] = t[k];
  parts.i18njs = esc(JSON.stringify(runtime));

  let html = tpl
    .replace(/\{\{@(\w+)\}\}/g, (m, k) => {
      if (!(k in parts)) throw new Error(`[${code}] unknown block {{@${k}}}`);
      return parts[k];
    })
    .replace(/\{\{(\w+)\}\}/g, (m, k) => {
      if (!(k in t)) throw new Error(`[${code}] missing translation "${k}"`);
      return esc(t[k]);
    });

  if (html.includes('{{')) throw new Error(`[${code}] unresolved placeholder left in output`);

  write(`${DIR[code]}index.html`, html);
  return html.length;
}

/* ── all languages must carry the same keys ────────────────── */
const keys = (o) => Object.keys(o).filter((k) => !['services', 'reviews', 'price'].includes(k)).sort().join(',');
for (const l of LANGS.slice(1)) {
  if (keys(i18n[l]) !== keys(i18n.ru)) {
    const miss = Object.keys(i18n.ru).filter((k) => !(k in i18n[l]));
    const extra = Object.keys(i18n[l]).filter((k) => !(k in i18n.ru));
    throw new Error(`[${l}] key mismatch — missing: ${miss} | extra: ${extra}`);
  }
  if (i18n[l].services.length !== i18n.ru.services.length) throw new Error(`[${l}] service count differs`);
  if (i18n[l].price.length !== i18n.ru.price.length) throw new Error(`[${l}] price card count differs`);
}

/* ── render + static files ─────────────────────────────────── */
for (const l of LANGS) console.log(`  ${DIR[l] || './'}index.html`, render(l), 'bytes');

mkdirSync(out('assets'), { recursive: true });
copyFileSync(src('styles.css'), out('assets/styles.css'));
copyFileSync(src('app.js'), out('assets/app.js'));
for (const f of ['logo-full.svg', 'logo-crest.svg', 'logo-word.svg', 'flower.svg', 'bloom.svg'])
  copyFileSync(src(f), out(`assets/${f}`));
for (const f of readdirSync(src('photos')))
  copyFileSync(src(`photos/${f}`), out(`assets/${f}`));
for (const f of readdirSync(src('vendor')))
  copyFileSync(src(`vendor/${f}`), out(`assets/${f}`));

write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${LANGS.map((l) => `  <url>
    <loc>${S.origin}/${DIR[l]}</loc>
${LANGS.map((a) => `    <xhtml:link rel="alternate" hreflang="${a}" href="${S.origin}/${DIR[a]}"/>`).join('\n')}
    <changefreq>monthly</changefreq>
    <priority>${l === 'ru' ? '1.0' : '0.9'}</priority>
  </url>`).join('\n')}
</urlset>
`);

write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${S.origin}/sitemap.xml\n`);

console.log('  sitemap.xml, robots.txt, assets/ — ok');
