/* Imidzh Beauty Studio — site behaviour. No dependencies. */

/* Всё внутри замыкания: страница не объявляет глобальных имён,
   поэтому чужой скрипт или расширение браузера её не ломает. */
(() => {
  'use strict';

  /* ── booking message ──────────────────────────────────────────
     Pure: takes form values + translated labels, returns the text
     that gets handed to WhatsApp. Covered by test.mjs.            */
  function buildBookingMessage(data, t) {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(data.date || '')
      ? data.date.split('-').reverse().join('.')
      : (data.date || '');

    const rows = [
      [t.msg_name, data.name],
      [t.msg_phone, data.phone],
      [t.msg_service, data.service],
      [t.msg_date, date],
      [t.msg_time, data.time],
      [t.msg_note, data.note],
    ].filter(([, v]) => (v || '').trim() !== '');

    return [t.msg_intro, '', ...rows.map(([k, v]) => `${k}: ${String(v).trim()}`)].join('\n');
  }

  function validateBooking(data, t) {
    if (!(data.name || '').trim()) return { field: 'name', message: t.f_err_name };
    if (((data.phone || '').match(/\d/g) || []).length < 7) return { field: 'phone', message: t.f_err_phone };
    return null;
  }

  /* ── wiring ─────────────────────────────────────────────────── */
  function init() {
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];

    /* header state */
    const hdr = $('#hdr');
    const onScroll = () => {
      hdr.classList.toggle('is-stuck', scrollY > 40);
      $('#top').classList.toggle('is-on', scrollY > 600);
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    /* mobile menu */
    const nav = $('#nav'), burger = $('#burger');
    const setMenu = (open) => {
      nav.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('is-locked', open);
    };
    burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });

    /* reveal + merging headings */
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    $$('section, .reveal, .merge').forEach((el) => io.observe(el));

    /* active nav link */
    const links = new Map($$('.nav a[href^="#"]').map((a) => [a.getAttribute('href').slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const a = links.get(e.target.id);
        if (a) a.classList.toggle('is-active', e.isIntersecting);
      }
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });

    /* reviews slider */
    const track = $('#rv');
    $$('.slider__nav').forEach((b) => b.addEventListener('click', () => {
      const card = track.querySelector('.rv');
      const step = card ? card.offsetWidth + 20 : track.clientWidth * 0.8;
      track.scrollBy({ left: step * Number(b.dataset.dir), behavior: 'smooth' });
    }));

    /* chat dock */
    const chat = $('#chat'), menu = $('#chat-menu');
    const setChat = (open) => { chat.setAttribute('aria-expanded', String(open)); menu.hidden = !open; };
    chat.addEventListener('click', () => setChat(chat.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('click', (e) => { if (!e.target.closest('.dock')) setChat(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      setChat(false);
      if (nav.classList.contains('is-open')) setMenu(false);
    });

    /* back to top */
    $('#top').addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));

    /* booking → WhatsApp.
       The submit control is a real <a>: its href is rebuilt on every keystroke,
       so the click is an ordinary link — no popup blocker, no window.open. */
    const form = $('#book');
    const err = $('#book-err');
    const send = $('#book-send');
    const t = JSON.parse(document.documentElement.dataset.i18n);

    const values = () => Object.fromEntries(new FormData(form).entries());
    const sync = () => {
      const text = encodeURIComponent(buildBookingMessage(values(), t));
      send.href = `https://wa.me/${t.whatsapp}?text=${text}`;
    };
    form.addEventListener('input', sync);
    sync();

    send.addEventListener('click', (e) => {
      const data = values();
      $$('.is-bad', form).forEach((el) => el.classList.remove('is-bad'));

      const bad = validateBooking(data, t);
      if (bad) {
        e.preventDefault();
        err.textContent = bad.message;
        err.hidden = false;
        const field = form.elements[bad.field];
        field.classList.add('is-bad');
        field.focus();
        return;
      }
      err.hidden = true;
      sync();
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); send.click(); });

    /* map: some hosts block third-party frames — fall back to address + link */
    const frame = $('.map iframe');
    if (frame && frame.dataset.src) {
      const box = frame.closest('.map');
      let loaded = false;
      frame.addEventListener('load', () => { loaded = true; box.classList.remove('is-flat'); });

      // адрес ставим сами, когда карта уже на экране: иначе кадр рисует себя
      // по размеру, которого у него ещё нет, и карта выходит крошечной
      const show = () => {
        if (frame.src) return;
        frame.src = frame.dataset.src;
        setTimeout(() => { if (!loaded) box.classList.add('is-flat'); }, 8000);
      };
      const watch = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        watch.disconnect();
        show();
      }, { rootMargin: '200px' });
      watch.observe(box);

      // поворот экрана меняет ширину — кадр перерисовываем под новый размер
      let w = box.clientWidth, t;
      addEventListener('resize', () => {
        if (!frame.src || Math.abs(box.clientWidth - w) < 60) return;
        w = box.clientWidth;
        clearTimeout(t);
        t = setTimeout(() => { frame.src = frame.dataset.src; }, 400);
      });
    }

    /* footer year */
    const yr = $('#yr');
    if (yr) yr.textContent = String(new Date().getFullYear());
  }

  if (typeof document !== 'undefined') {
    document.readyState === 'loading'
      ? document.addEventListener('DOMContentLoaded', init)
      : init();
  }

  /* handed to test.mjs; harmless in the browser */
  if (typeof globalThis !== 'undefined') {
    globalThis.imidzh = { buildBookingMessage, validateBooking };
  }

})();
