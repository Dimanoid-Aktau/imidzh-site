/* node test.mjs — runs after build.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// app.js is a classic script (so index.html also opens straight from the folder),
// so run it in a sandbox and take the functions it hands over.
const ctx = { globalThis: null };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(readFileSync('./dist/assets/app.js', 'utf8'), ctx);
const { buildBookingMessage, validateBooking } = ctx.imidzh;

const t = JSON.parse(readFileSync('./src/i18n.json', 'utf8')).ru;

// full booking: date flips to DD.MM.YYYY, every filled field is listed
const msg = buildBookingMessage(
  { name: ' Асель ', phone: '+7 701 000 00 00', service: 'Маникюр', date: '2026-01-15', time: '14:30', note: '' },
  t,
);
assert.equal(msg, [
  t.msg_intro, '',
  `${t.msg_name}: Асель`,
  `${t.msg_phone}: +7 701 000 00 00`,
  `${t.msg_service}: Маникюр`,
  `${t.msg_date}: 15.01.2026`,
  `${t.msg_time}: 14:30`,
].join('\n'));

// empty fields are dropped, not printed as blanks
assert.equal(
  buildBookingMessage({ name: 'A', phone: '87051112233', service: '', date: '', time: '', note: '' }, t),
  [t.msg_intro, '', `${t.msg_name}: A`, `${t.msg_phone}: 87051112233`].join('\n'),
);

// a date the browser hands over in another shape is passed through untouched
assert.match(buildBookingMessage({ name: 'A', phone: '87051112233', date: '15.01.2026' }, t), /15\.01\.2026/);

// validation
assert.equal(validateBooking({ name: '', phone: '87051112233' }, t).field, 'name');
assert.equal(validateBooking({ name: 'A', phone: '123' }, t).field, 'phone');
assert.equal(validateBooking({ name: 'A', phone: '+7 (705) 355-67-41' }, t), null);

// every page actually rendered and carries its own lang
for (const [file, lang] of [['dist/index.html', 'ru'], ['dist/kk/index.html', 'kk'], ['dist/en/index.html', 'en']]) {
  const html = readFileSync(file, 'utf8');
  assert.ok(new RegExp(`^<!DOCTYPE html>\\s*<html lang="${lang}"`).test(html), `${file}: wrong lang`);
  assert.ok(!html.includes('{{'), `${file}: unresolved placeholder`);
  assert.ok(html.includes('hreflang="x-default"'), `${file}: no hreflang`);
  assert.ok(html.includes('77053556741'), `${file}: no WhatsApp number`);
}

console.log('  all checks passed');
