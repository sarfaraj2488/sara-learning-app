/* First words, Bengali and English: hear the word, tap its letters in order, then see and hear the whole word.
   Bengali letters are drawn from word-shapes.json (tools/letters/word_shapes.py), so each part keeps its colour and signs show without a dotted circle. */
(() => {
  const T = {bn: 'আমার প্রথম শব্দ', az: 'My First Words'};
  // [group, words]; a word is "word:photo and sound" - photos bn-1.. az-1.. come from the reading books
  const G = {
    bn: [['জল', 'জল:wb-1 ফল:wb-2 ঘর:wb-3 বল:wb-4 বক:wb-5 নখ:wb-6 রথ:wb-18 কলম:wb-7'], ['া', 'মা:wb-8 চা:wb-9 হাত:wb-10 কলা:bn-13 মাছ:bn-37 ছাতা:bn-19 তালা:bn-28 থালা:bn-29'], ['িী', 'পাখি:bn-33 হাতি:bn-44 টিয়া:bn-23 ঘড়ি:bn-16 গাড়ি:bn-45 নদী:wb-11 চিনি:wb-12'], ['ুূ', 'ফুল:bn-34 চুল:wb-13 দুধ:wb-14 মুখ:wb-15 গরু:bn-15 পুতুল:wb-16 নূপুর:wb-17']],
    az: [['a', 'cat:az-3 bat:we-1 hat:we-2 bag:we-3 van:az-22 jam:we-4'], ['e', 'hen:az-8 bed:we-5 pen:wb-7 net:we-6 leg:we-7 jet:we-8'], ['i', 'pig:we-9 pin:we-10 lip:we-11 bin:we-12 zip:we-13 six:we-14'], ['o', 'dog:az-4 box:we-15 pot:we-16 fox:we-17 mop:we-18 log:we-19'], ['u', 'sun:az-19 bus:we-20 cup:we-21 nut:we-22 hut:we-23 mug:we-24']]
  };
  const NO = Object.fromEntries(Object.entries({'জ': 20, 'ল': 40, 'ফ': 34, 'ঘ': 16, 'র': 39, 'ব': 35, 'ক': 13, 'ন': 32, 'খ': 14, 'থ': 29, 'ম': 37, 'চ': 18, 'হ': 44, 'ত': 28, 'ছ': 19, 'প': 33, 'ট': 23, 'য়': 47, 'ড়': 45, 'গ': 15, 'দ': 30, 'ধ': 31}).map(([l, n]) => [l.normalize('NFC'), n])), KAR = {'া': 1, 'ি': 2, 'ী': 3, 'ু': 4, 'ূ': 5};
  const POS = {'bn-15': '50% 28%', 'bn-23': '50% 12%', 'bn-34': '50% 25%', 'bn-44': '50% 12%', 'bn-19': '50% 25%', 'bn-33': '50% 40%', 'az-3': '50% 14%', 'az-4': '50% 14%', 'az-8': '50% 12%'};
  const C = ['#c4351f', '#0a5fb8', '#0b7a43', '#8a3ab0', '#b05a00'], B = ['#fde6e1', '#dfecfb', '#ddf3e6', '#f1e4f8', '#fdebd2'];
  const W = {}, START = {};
  for (const k in G) { W[k] = []; START[k] = []; G[k].forEach(([, list], g) => { START[k].push(W[k].length); list.split(' ').forEach(x => { const [w, p] = x.normalize('NFC').split(':'); W[k].push({w, p, g, parts: k === 'bn' ? w.match(/.\u09bc?/g) : [...w]}); }); }); }
  const src = document.currentScript.src, dir = src.replace(/words\.js.*$/, ''), V = '?v=1';
  const icon = p => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
  const spk = '<svg class="sp" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zM16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/></svg>';
  const box = document.createElement('div'); box.id = 'words'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  box.innerHTML = `<div class="w-top"><button class="w-close" aria-label="Books / বই">${icon('M4 11l8-7 8 7v9h-5v-6H9v6H4z')}</button><div class="w-name"></div><span class="w-gap"></span></div><div class="w-tabs"></div>
    <div class="w-main"><button class="w-ph"><img alt="" draggable="false">${spk}</button><div class="w-side"><div class="w-slots"></div><div class="w-tray"></div><div class="w-done"><button class="w-big"><span></span>${spk}</button><div class="w-act"><button class="w-again"></button><button class="w-go"></button></div></div></div></div>
    <div class="w-nav"><button class="w-prev" aria-label="আগের শব্দ / Back">${icon('M15 5l-7 7 7 7')}</button><span class="w-no"></span><button class="w-next" aria-label="পরের শব্দ / Next">${icon('M9 5l7 7-7 7')}</button></div>`;
  document.body.append(box);
  const $ = q => box.querySelector(q); let k = 'bn', at = 0, put = 0, stars = [], back = null, shapes = null, timer = 0, slow = 0;
  const it = () => W[k][at], no = n => k === 'bn' ? String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]) : n;
  const keep = (n, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(`sara-words-${n}-${k}`)); localStorage.setItem(`sara-words-${n}-${k}`, JSON.stringify(v)); } catch (e) {} return null; };
  // in English the vowel is always red; in Bengali the colours follow the letters
  const tone = i => k === 'az' ? [1, 0, 2][i] : i % 5;
  const svg = ([b, paths], low, high, colour) => `<svg viewBox="${b[0] - 20} ${Math.min(b[1], high) - 20} ${b[2] - b[0] + 40} ${Math.max(b[3], low) - Math.min(b[1], high) + 40}" aria-hidden="true">${paths.map(([i, d]) => `<path fill="${colour(i)}" d="${d}"/>`).join('')}</svg>`;
  const letter = p => k === 'az' ? `<b>${p}</b>` : svg(shapes.parts[p], 230, -850, () => 'currentColor');
  const sound = p => k === 'az' ? 'ph-' + p : KAR[p] ? 'kar-' + KAR[p] : 'l-bn-' + NO[p];
  const word = x => /^w/.test(x.p) && !(k === 'az' && x.p === 'wb-7') ? x.p : k === 'az' && x.p === 'wb-7' ? 'we-25' : 'w-' + x.p;
  const photo = x => `${dir}photos/${x.p}.webp${V}`;
  function mixed(n) { const a = [...Array(n).keys()], ps = it().parts; let t = 0; do { for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } } while (a.every((v, i) => ps[v] === ps[i]) && t++ < 20); return a; }
  function draw(speak) {
    clearTimeout(timer); clearTimeout(slow); say.stop(); put = 0; const x = it(), ps = x.parts; box.className = `on ${k}`; box.lang = k === 'bn' ? 'bn' : 'en';
    $('.w-name').textContent = T[k];
    $('.w-tabs').innerHTML = G[k].map(([g], i) => `<button data-g="${i}" class="${i === x.g ? 'on' : ''}" aria-label="${g}">${k === 'az' ? `<b>${g}</b>` : i ? [...g].map(letter).join('') : `<span>${g}</span>`}</button>`).join('');
    const im = $('.w-ph img'); im.src = photo(x); im.style.objectPosition = POS[x.p] || '50% 45%'; $('.w-ph').setAttribute('aria-label', x.w);
    $('.w-side').style.setProperty('--n', ps.length);
    $('.w-slots').innerHTML = ps.map((p, i) => `<button class="w-s" data-i="${i}" style="--c:${C[tone(i)]};--b:${B[tone(i)]}" disabled aria-label="${p}">${letter(p)}</button>`).join('');
    $('.w-tray').innerHTML = mixed(ps.length).map(i => `<button class="w-t" data-p="${ps[i]}" style="--c:${C[tone(i)]}" aria-label="${ps[i]}">${letter(ps[i])}</button>`).join('');
    $('.w-big span').innerHTML = k === 'az' ? ps.map((p, i) => `<b style="color:${C[tone(i)]}">${p}</b>`).join('') : svg(shapes.words[x.w].slice(1), 60, -700, i => C[tone(i)]); $('.w-big').setAttribute('aria-label', x.w);
    $('.w-again').textContent = k === 'bn' ? 'আবার বানাও' : 'Build again'; $('.w-go').textContent = k === 'bn' ? 'পরেরটা' : 'Next'; $('.w-go').hidden = at === W[k].length - 1;
    count(); $('.w-prev').disabled = !at; $('.w-next').disabled = at === W[k].length - 1; keep('at', at);
    if (at + 1 < W[k].length) new Image().src = photo(W[k][at + 1]);
    if (speak) say.play(word(x)); wait();
  }
  const count = () => { $('.w-no').textContent = `${stars.includes(at) ? '⭐ ' : ''}${no(at + 1)} / ${no(W[k].length)}`; };
  const wait = () => { clearTimeout(slow); slow = setTimeout(hint, 7000); }; // a child who waits is shown the next letter
  function hint() { const p = it().parts[put]; box.querySelectorAll('.w-t').forEach(e => e.classList.remove('hint')); const t = [...box.querySelectorAll('.w-t:not(.gone)')].find(e => e.dataset.p === p); if (t) t.classList.add('hint'); }
  const pop = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
  function tap(t) {
    const ps = it().parts; if (put >= ps.length || t.classList.contains('gone')) return;
    if (t.dataset.p !== ps[put]) { pop(t, 'no'); hint(); return; }
    t.classList.add('gone'); t.classList.remove('hint'); const s = $(`.w-s[data-i="${put}"]`); s.classList.add('in'); s.disabled = false; pop(s, 'pop'); put++;
    if (put < ps.length) { say.play(sound(t.dataset.p)); wait(); return; }
    clearTimeout(slow); const x = it(); if (!stars.includes(at)) { stars.push(at); keep('stars', stars); } count();
    say.play(sound(t.dataset.p), word(x)); timer = setTimeout(() => { box.classList.add('full'); pop($('.w-big span'), 'pop'); }, 900);
  }
  const go = n => { if (n >= 0 && n < W[k].length) { at = n; draw(true); } };
  $('.w-tray').addEventListener('pointerup', e => { const t = e.target.closest('.w-t'); if (t) tap(t); });
  $('.w-tray').addEventListener('click', e => { const t = e.target.closest('.w-t'); if (t && !e.detail) tap(t); }); // keyboard
  $('.w-slots').onclick = e => { const s = e.target.closest('.w-s.in'); if (s) { say.play(sound(it().parts[s.dataset.i])); pop(s, 'pop'); } };
  $('.w-ph').onclick = () => { say.play(word(it())); pop($('.w-ph'), 'pop'); };
  $('.w-big').onclick = () => { say.play(...it().parts.map(sound), word(it())); pop($('.w-big span'), 'pop'); };
  $('.w-tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(START[k][+b.dataset.g]); };
  $('.w-again').onclick = () => go(at); $('.w-go').onclick = $('.w-next').onclick = () => go(at + 1); $('.w-prev').onclick = () => go(at - 1); $('.w-close').onclick = close;
  addEventListener('keydown', e => { if (!box.classList.contains('on')) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') go(at + 1); if (e.key === 'ArrowLeft') go(at - 1); });
  async function open(kind) {
    k = kind; back = document.activeElement; stars = keep('stars') || []; at = Math.min(Math.max(0, +keep('at') || 0), W[k].length - 1);
    if (k === 'bn' && !shapes) try { shapes = await (await fetch(dir + 'word-shapes.json' + V)).json(); } catch (e) { return; }
    draw(true); $('.w-close').focus({preventScroll: true});
  }
  function close() { clearTimeout(timer); clearTimeout(slow); say.stop(); box.className = ''; if (back) back.focus({preventScroll: true}); }
  window.words = {open, close, titles: T, count: {bn: W.bn.length, az: W.az.length}, list: W, sound, word: (kind, x) => { const o = k; k = kind; const r = word(x); k = o; return r; }};
})();
