/* Count and see, Bengali and English: tap the things one by one. Each goes into one of ten boxes, its number is spoken and the big number grows.
   After page 10 comes a game: ten scattered groups to count, pick the right number out of three.
   Page n shows n things; pictures photos/go-1..10, end lines audio/gb-1..10 and ge-1..10, numbers bnum-/num-, game lines gbq-/geq-1..10 and gb-/ge-yes, -again. */
(() => {
  const T = {bn: 'গুনে দেখো', az: 'Count With Me'};
  const NUM = {bn: 'এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ'.split(' '), az: 'one two three four five six seven eight nine ten'.split(' ')};
  const THING = {bn: 'হাতি জুতো বিড়াল গাড়ি আপেল বল পাখি ফুল মাছ ডিম'.split(' '), az: 'elephant shoes cats cars apples balls birds flowers fish eggs'.split(' ')};
  const TA = 'টা টো টে টে টা টা টা টা টা টা'.split(' ');
  const C = ['#c4351f', '#0a5fb8', '#0b7a43', '#8a3ab0', '#b05a00'];
  const dir = document.currentScript.src.replace(/count\.js.*$/, ''), V = '?v=1';
  const icon = p => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
  const spk = '<svg class="sp" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zM16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/></svg>';
  const box = document.createElement('div'); box.id = 'count'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  box.innerHTML = `<div class="g-top"><button class="g-close" aria-label="Books / বই">${icon('M4 11l8-7 8 7v9h-5v-6H9v6H4z')}</button><div class="g-name"></div><span class="g-gap"></span></div><div class="g-tabs"></div>
    <div class="g-main"><button class="g-big"><span class="g-in" aria-live="polite"><b></b><i></i></span>${spk}</button><div class="g-ten"></div></div>
    <div class="g-low"><div class="g-tray"></div><div class="g-done"><button class="g-say"><span></span>${spk}</button><div class="g-act"><button class="g-again"></button><button class="g-go"></button></div></div></div>
    <div class="g-game"><div class="g-card"></div><div class="g-ask"><button class="g-q"><span></span>${spk}</button><div class="g-ans"></div></div></div>
    <div class="g-nav"><button class="g-prev" aria-label="আগের পাতা / Back">${icon('M15 5l-7 7 7 7')}</button><span class="g-no"></span><button class="g-next" aria-label="পরের পাতা / Next">${icon('M9 5l7 7-7 7')}</button></div>`;
  document.body.append(box);
  const $ = q => box.querySelector(q), $$ = q => [...box.querySelectorAll(q)]; let k = 'bn', n = 1, put = 0, stars = [], back = null, timer = 0, slow = 0;
  const no = x => k === 'bn' ? String(x).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]) : String(x);
  const keep = (name, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(`sara-count-${name}-${k}`)); localStorage.setItem(`sara-count-${name}-${k}`, JSON.stringify(v)); } catch (e) {} return null; };
  const num = x => (k === 'bn' ? 'bnum-' : 'num-') + x, end = () => (k === 'bn' ? 'gb-' : 'ge-') + n, photo = x => `${dir}photos/go-${x}.webp${V}`;
  const pop = e => { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); };
  function big(x, off) { const e = $('.g-in'); e.classList.toggle('off', !!off); box.classList.toggle('two', x === 10); e.firstChild.textContent = no(x); e.lastChild.textContent = NUM[k][x - 1]; }
  const stop = () => { clearTimeout(timer); clearTimeout(slow); say.stop(); document.querySelectorAll('.g-fly').forEach(e => e.remove()); };
  const tabs = () => { $('.g-tabs').innerHTML = [...NUM[k], k === 'bn' ? 'কটা? খেলা' : 'How many? game'].map((w, i) => `<button data-n="${i + 1}" class="${i + 1 === n ? 'on' : ''}" aria-label="${w}">${i === 10 ? '?' : no(i + 1)}</button>`).join(''); };
  function draw(speak) {
    stop(); if (n === 11) { start(); return; } put = 0; box.className = `on ${k === 'bn' ? 'bn' : 'en'}`; box.lang = k === 'bn' ? 'bn' : 'en'; box.style.setProperty('--c', C[(n - 1) % 5]); box.style.setProperty('--col', n > 5 ? 5 : n);
    const im = `<img src="${photo(n)}" alt="" draggable="false">`;
    $('.g-name').textContent = T[k];
    tabs();
    big(n, true); // grey: how many to count
    $('.g-ten').innerHTML = NUM[k].map((w, i) => `<button class="g-c${i < n ? ' want' : ''}" data-i="${i + 1}" disabled aria-label="${w}"></button>`).join('');
    $('.g-tray').innerHTML = Array.from({length: n}, () => `<button class="g-t" aria-label="${THING[k][n - 1]}">${im}</button>`).join('');
    $('.g-say span').innerHTML = `<b>${no(n)}</b>${k === 'bn' ? TA[n - 1] : ''} ${THING[k][n - 1]}`; $('.g-say').setAttribute('aria-label', `${NUM[k][n - 1]} ${THING[k][n - 1]}`);
    $('.g-again').textContent = k === 'bn' ? 'আবার গোনো' : 'Count again'; $('.g-go').textContent = n === 10 ? (k === 'bn' ? 'খেলা: কটা?' : 'Game: how many?') : k === 'bn' ? 'পরেরটা' : 'Next';
    count(); $('.g-prev').disabled = n === 1; $('.g-next').disabled = false; keep('at', n);
    if (n < 10) new Image().src = photo(n + 1);
    if (speak) say.play(num(n)); wait();
  }
  const count = () => { $('.g-no').textContent = `${stars.includes(n) ? '⭐ ' : ''}${no(n)} / ${no(10)}`; };
  const wait = () => { clearTimeout(slow); slow = setTimeout(() => { const t = $('.g-t:not(.gone)'); if (t) t.classList.add('hint'); }, 6000); }; // a child who waits is shown what to tap
  function tap(t) {
    if (put >= n || t.classList.contains('gone')) return;
    const at = ++put, c = $(`.g-c[data-i="${at}"]`), img = t.firstElementChild, from = img.getBoundingClientRect(); t.classList.add('gone'); $$('.hint').forEach(e => e.classList.remove('hint'));
    c.classList.add('in'); c.disabled = false; c.innerHTML = `<img src="${photo(n)}" alt="" draggable="false">`; big(at); pop($('.g-in')); say.play(num(at));
    const to = c.firstChild.getBoundingClientRect();
    if (img.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const f = img.cloneNode(); f.className = 'g-fly'; f.style.cssText = `left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px;object-fit:contain`; document.body.append(f); const own = c.firstChild; own.style.visibility = 'hidden';
      const land = () => { f.remove(); own.style.visibility = ''; };
      f.animate([{transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px,${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${Math.min(from.width, from.height) / Math.min(to.width, to.height)})`}, {transform: 'none'}], {duration: 330, easing: 'cubic-bezier(.3,.8,.4,1)'}).onfinish = land; setTimeout(land, 500);
    }
    if (put < n) { wait(); return; }
    clearTimeout(slow); if (!stars.includes(n)) { stars.push(n); keep('stars', stars); } count(); say.play(num(at), end());
    timer = setTimeout(() => { box.classList.add('full'); pop($('.g-say')); }, 1100);
  }
  /* ---- the game: how many? ---- */
  let qs = [], at = 0, miss = 0, first = [], tally = 0, busy = false;
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const line = x => (k === 'bn' ? 'gb-' : 'ge-') + x, ask = () => (k === 'bn' ? 'gbq-' : 'geq-') + qs[at].thing;
  const MANY = {bn: THING.bn, az: ['elephants', ...THING.az.slice(1)]};
  function start() { // every number once, small ones first; every thing once
    const t = mix([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    qs = [...mix([1, 2, 3]), ...mix([4, 5, 6]), ...mix([7, 8, 9, 10])].map((num, i) => ({num, thing: t[i]})); at = 0; first = [];
    box.className = `on game ${k === 'bn' ? 'bn' : 'en'}`; box.lang = k === 'bn' ? 'bn' : 'en'; $('.g-name').textContent = k === 'bn' ? 'কটা?' : 'How many?';
    tabs(); $('.g-prev').disabled = false; $('.g-next').disabled = true; keep('at', 11); question();
  }
  function place() { // scatter over a grid of places, so that nothing covers anything
    const c = $('.g-card').getBoundingClientRect(), items = $$('.g-o'), m = items.length; if (!m) return; const wide = c.width > c.height;
    const [cols, rows] = wide ? (m <= 3 ? [3, 1] : m <= 6 ? [4, 2] : [5, 2]) : m <= 3 ? [2, 2] : m <= 6 ? [2, 3] : [3, 4];
    const spots = qs[at].spots[`${cols}x${rows}`] ||= mix([...Array(cols * rows).keys()]).slice(0, m);
    items.forEach((e, i) => { const [dx, dy] = qs[at].jit[i], s = spots[i]; e.style.cssText = `left:${s % cols * 100 / cols}%;top:${Math.floor(s / cols) * 100 / rows}%;width:${100 / cols}%;height:${100 / rows}%;--x:${dx}%;--y:${dy}%`; });
  }
  function question() {
    clearTimeout(timer); clearTimeout(slow); miss = tally = 0; busy = false; const q = qs[at], from = Math.min(8, Math.max(1, q.num - Math.floor(Math.random() * 3)));
    q.spots = {}; q.jit = Array.from({length: q.num}, () => [Math.random() * 12 - 6, Math.random() * 12 - 6]); box.classList.remove('over');
    $('.g-card').innerHTML = q.jit.map(() => `<button class="g-o" aria-label="${THING[k][q.thing - 1]}"><img src="${photo(q.thing)}" alt="" draggable="false"></button>`).join(''); place();
    $('.g-q span').textContent = k === 'bn' ? `কটা ${MANY.bn[q.thing - 1]}?` : `How many ${MANY.az[q.thing - 1]}?`;
    $('.g-ans').innerHTML = [0, 1, 2].map(i => `<button class="g-a" data-v="${from + i}" style="--a:${C[i]}" aria-label="${NUM[k][from + i - 1]}">${no(from + i)}</button>`).join('');
    $('.g-no').textContent = `${no(at + 1)} / ${no(10)}`; if (at < 9) new Image().src = photo(qs[at + 1].thing); say.play(ask()); nudge();
  }
  const nudge = () => { clearTimeout(slow); slow = setTimeout(() => { const o = $('.g-o:not(.in)'); if (o && !busy) o.classList.add('hint'); }, 8000); };
  const unmark = () => { tally = 0; $$('.g-o').forEach(o => { o.classList.remove('in', 'hint'); const u = o.querySelector('u'); if (u) u.remove(); }); };
  function mark(o, quiet) { o.classList.remove('hint'); o.classList.add('in'); const u = document.createElement('u'); u.textContent = no(++tally); o.append(u); if (!quiet) say.play(num(tally)); }
  function showCount() { // after two wrong picks the app counts aloud
    busy = true; unmark(); const o = $$('.g-o').sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top) || parseFloat(a.style.left) - parseFloat(b.style.left));
    const step = () => { if (tally < o.length) { mark(o[tally]); timer = setTimeout(step, 950); } else { busy = false; $(`.g-a[data-v="${qs[at].num}"]`).classList.add('hint'); } }; timer = setTimeout(step, 1500);
  }
  $('.g-card').onclick = e => {
    if (e.target.closest('.g-re')) { go(11); return; }
    const o = e.target.closest('.g-o'); if (!o || busy) return; nudge();
    if (o.classList.contains('in')) { say.play(num(+o.querySelector('u').textContent.replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d)))); return; }
    mark(o);
  };
  $('.g-ans').onclick = e => {
    const a = e.target.closest('.g-a'), q = qs[at]; if (!a || busy || a.classList.contains('no')) return; clearTimeout(slow);
    if (+a.dataset.v !== q.num) { a.classList.add('no'); miss++; say.play(line('again')); if (miss > 1) showCount(); else { unmark(); nudge(); } return; }
    busy = true; first.push(!miss); a.classList.remove('hint'); a.classList.add('yes'); $$('.g-o:not(.in)').forEach(o => mark(o, true)); say.play(num(q.num), line('yes'));
    timer = setTimeout(() => { if (at < 9) { at++; question(); } else over(); }, 2600);
  };
  function over() {
    box.classList.add('over'); const good = first.filter(Boolean).length; if (!stars.includes(11)) { stars.push(11); keep('stars', stars); }
    $('.g-card').innerHTML = `<div class="g-end"><div class="g-stars">${first.map(x => `<i class="${x ? 'y' : ''}">★</i>`).join('')}</div><p>${k === 'bn' ? `প্রথমবারেই ঠিক: <b>${no(good)}</b>` : `Right first time: <b>${good}</b>`}</p><button class="g-re">${k === 'bn' ? 'আবার খেলো' : 'Play again'}</button></div>`; say.play(line('yes'));
  }
  $('.g-q').onclick = () => { if (!busy) { say.play(ask()); pop($('.g-q')); } };
  addEventListener('resize', () => { if (box.classList.contains('game') && !box.classList.contains('over')) place(); });
  const go = x => { if (x >= 1 && x <= 11) { n = x; draw(true); } };
  $('.g-tray').addEventListener('click', e => { const t = e.target.closest('.g-t'); if (t) tap(t); });
  $('.g-ten').onclick = e => { const c = e.target.closest('.g-c.in'); if (c) { say.play(num(+c.dataset.i)); pop(c); } };
  $('.g-big').onclick = () => { say.play(num(put || n)); pop($('.g-in')); };
  $('.g-say').onclick = () => { say.play(end()); pop($('.g-say')); };
  $('.g-tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.n); };
  $('.g-again').onclick = () => go(n); $('.g-go').onclick = $('.g-next').onclick = () => go(n + 1); $('.g-prev').onclick = () => go(n - 1); $('.g-close').onclick = close;
  addEventListener('keydown', e => { if (!box.classList.contains('on')) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') go(n + 1); if (e.key === 'ArrowLeft') go(n - 1); });
  function open(kind) { k = kind; back = document.activeElement; stars = keep('stars') || []; n = Math.min(Math.max(1, +keep('at') || 1), 11); draw(true); $('.g-close').focus({preventScroll: true}); }
  function close() { stop(); box.className = ''; if (back) back.focus({preventScroll: true}); }
  window.counting = {open, close, titles: T};
})();
