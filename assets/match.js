/* Matching game: letters on the left, their photos in random order on the right.
   The child draws a line (or taps a letter and then a photo). Uses the words, photos and signs of learn.js. */
(() => {
  const T = {bn: 'অক্ষর মেলাও', az: 'Match ABC'}, N = learn.count, ROW = 5, C = ['#c4351f', '#0b7a43', '#0a5fb8', '#8a3ab0', '#b05a00'];
  const icon = p => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
  const box = document.createElement('div'); box.id = 'match'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  box.innerHTML = `<div class="m-top"><button class="m-close" aria-label="Books / বই">${icon('M4 11l8-7 8 7v9h-5v-6H9v6H4z')}</button><div class="m-name"></div><button class="m-again" aria-label="আবার এলোমেলো করো / Mix again">${icon('M20 11a8 8 0 1 0-2 6M20 5v6h-6')}</button></div>
    <div class="m-game"><div class="m-l"></div><div class="m-r"></div><svg class="m-lines" aria-hidden="true"></svg>
      <div class="m-win"><svg class="m-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.600 7 .8-5.200 4.900 1.500 7L12 17.700 5.700 21.300l1.500-7L2 9.400l7-.8z"/></svg><b></b><div><button class="m-replay"></button><button class="m-go"></button></div></div></div>
    <div class="m-nav"><button class="m-prev" aria-label="আগের দল / Back">${icon('M15 5l-7 7 7 7')}</button><span class="m-no"></span><button class="m-next" aria-label="পরের দল / Next">${icon('M9 5l7 7-7 7')}</button></div>`;
  document.body.append(box);
  const $ = q => box.querySelector(q), game = $('.m-game');
  let k = 'bn', at = 0, set = [], left = 0, sel = null, drag = null, timer = 0, back = null, stars = [];
  const rounds = () => Math.ceil(N[k] / ROW), no = n => k === 'bn' ? String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]) : n;
  const keep = (name, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(`sara-match-${name}-${k}`)); localStorage.setItem(`sara-match-${name}-${k}`, JSON.stringify(v)); } catch (e) {} return null; };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function letters() { // the last group is short: earlier letters come back to fill it
    const a = []; for (let i = at * ROW + 1; i <= Math.min(N[k], at * ROW + ROW); i++) a.push(i);
    if (a.length < ROW) a.push(...shuffle(Array.from({length: at * ROW}, (_, i) => i + 1)).slice(0, ROW - a.length)); return a;
  }
  function mixed() { let o; do o = shuffle([0, 1, 2, 3, 4]); while (o.filter((v, i) => v === i).length > 1); return o; } // never nearly in order
  function draw() {
    clearTimeout(timer); say.stop(); sel = drag = null; left = ROW; $('.m-win').classList.remove('on'); $('.m-lines').replaceChildren(); game.className = 'm-game ' + k; box.lang = k === 'bn' ? 'bn' : 'en';
    set = letters().map(i => ({id: `${k}-${i}`, l: learn.words[k][i - 1][0], w: learn.words[k][i - 1][1], p: learn.photo(k, i)}));
    $('.m-l').innerHTML = set.map((x, i) => `<button class="m-it m-lt" data-i="${i}" style="--c:${C[i]}" aria-label="${x.l}"><span>${learn.show(x.l)}</span></button>`).join('');
    $('.m-r').innerHTML = mixed().map(i => `<button class="m-it m-ph" data-i="${i}" aria-label="${set[i].w}"><img alt="" draggable="false" src="${set[i].p}"><span class="m-w">${set[i].w}</span></button>`).join('');
    $('.m-name').textContent = T[k]; $('.m-no').textContent = `${stars.includes(at) ? '⭐ ' : ''}${no(at + 1)} / ${no(rounds())}`; $('.m-prev').disabled = !at; $('.m-next').disabled = at === rounds() - 1;
    $('.m-win b').textContent = k === 'bn' ? 'সাবাশ!' : 'Well done!'; $('.m-replay').textContent = k === 'bn' ? 'আবার খেলো' : 'Play again'; $('.m-go').textContent = k === 'bn' ? 'পরেরটা' : 'Next'; $('.m-go').hidden = at === rounds() - 1;
    keep('at', at);
  }
  const go = n => { if (n >= 0 && n < rounds()) { at = n; draw(); } };
  const isL = e => e.classList.contains('m-lt');
  const spot = e => { const r = e.getBoundingClientRect(), o = game.getBoundingClientRect(); return [(isL(e) ? r.right : r.left) - o.left, r.top + r.height / 2 - o.top]; };
  const curve = (a, b) => { const m = (b[0] - a[0]) / 2; return `M${a}C${a[0] + m},${a[1]} ${b[0] - m},${b[1]} ${b}`; };
  function line(id, c) { let p = $(`path[data-k="${id}"]`); if (!p) { p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.dataset.k = id; $('.m-lines').append(p); } p.setAttribute('stroke', c); return p; }
  const drop = () => $('path[data-k="live"]')?.remove();
  const near = (x, y) => [...box.querySelectorAll('.m-it:not(.done)')].find(e => { const r = e.getBoundingClientRect(); return x > r.left - 22 && x < r.right + 22 && y > r.top - 5 && y < r.bottom + 5; });
  const shake = e => { e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); };
  function pick(e) { if (sel) { sel.classList.remove('sel'); if (!isL(sel) && !sel.classList.contains('done')) sel.style.removeProperty('--c'); } sel = e; if (e) { e.classList.add('sel'); if (!isL(e)) e.style.setProperty('--c', '#0066cc'); } }
  function join(a, b) {
    const L = isL(a) ? a : b, R = L === a ? b : a, i = +L.dataset.i; pick(null); drop();
    if (L.dataset.i !== R.dataset.i) { say.play('w-' + set[+R.dataset.i].id); shake(L); shake(R); return; } // wrong: the photo says its own name
    R.style.setProperty('--c', C[i]); L.classList.add('done', 'ok'); R.classList.add('done', 'ok'); line(i, C[i]).setAttribute('d', curve(spot(L), spot(R))); say.play(set[i].id);
    if (!--left) timer = setTimeout(() => { if (!stars.includes(at)) keep('stars', stars = [...stars, at]); $('.m-win').classList.add('on'); say.play('ok-1'); $('.m-no').textContent = `⭐ ${no(at + 1)} / ${no(rounds())}`; }, 3600);
  }
  function tap(t) { if (sel && sel !== t && isL(sel) !== isL(t)) return join(sel, t); pick(sel === t ? null : t); say.play((isL(t) ? 'l-' : 'w-') + set[+t.dataset.i].id); }
  game.addEventListener('pointerdown', e => { const t = e.target.closest('.m-it'); if (drag || !t || t.classList.contains('done')) return; e.preventDefault(); try { game.setPointerCapture(e.pointerId); } catch (_) {} drag = {id: e.pointerId, t, x: e.clientX, y: e.clientY, far: false}; });
  game.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.far && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 12) { drag.far = true; pick(drag.t); say.play((isL(drag.t) ? 'l-' : 'w-') + set[+drag.t.dataset.i].id); }
    if (drag.far) { const o = game.getBoundingClientRect(); line('live', isL(drag.t) ? C[+drag.t.dataset.i] : '#0066cc').setAttribute('d', curve(spot(drag.t), [e.clientX - o.left, e.clientY - o.top])); }
  });
  game.addEventListener('pointerup', e => { if (!drag || e.pointerId !== drag.id) return; const q = drag; drag = null; if (!q.far) return tap(q.t); const h = near(e.clientX, e.clientY); if (h && isL(h) !== isL(q.t)) join(q.t, h); else { pick(null); drop(); } });
  game.addEventListener('pointercancel', () => { drag = null; pick(null); drop(); });
  $('.m-close').onclick = close; $('.m-again').onclick = draw; $('.m-replay').onclick = draw; $('.m-go').onclick = $('.m-next').onclick = () => go(at + 1); $('.m-prev').onclick = () => go(at - 1);
  addEventListener('keydown', e => { if (!box.classList.contains('on')) return; if (e.key === 'Escape') close(); const t = e.target.closest?.('.m-it'); if (t && !t.classList.contains('done') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tap(t); } });
  addEventListener('resize', () => { if (!box.classList.contains('on')) return; drag = null; drop(); box.querySelectorAll('.m-lt.done').forEach(L => $(`path[data-k="${L.dataset.i}"]`)?.setAttribute('d', curve(spot(L), spot($(`.m-ph[data-i="${L.dataset.i}"]`))))); });
  function open(kind) { k = kind; stars = keep('stars') || []; at = Math.min(Math.max(0, +keep('at') || 0), rounds() - 1); back = document.activeElement; box.classList.add('on'); draw(); $('.m-close').focus({preventScroll: true}); }
  function close() { clearTimeout(timer); say.stop(); box.classList.remove('on'); if (back) back.focus({preventScroll: true}); }
  window.match = {open, close, titles: T};
})();
