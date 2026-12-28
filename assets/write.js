/* Big-letter writing: shows how a letter is written, then the child traces it.
   Letters: assets/guides/letters.json = {id: [letter, [w, h], outline ('' = draw the strokes thick), [stroke paths in writing order]]}, made by tools/build_letters.py */
(() => {
  const base = document.currentScript.src.replace(/write\.js.*$/, 'guides/letters.json?v=5'), S = 1000, $ = s => box.querySelector(s);
  const INK = ['#e53935', '#fb8c00', '#2e9e44', '#1e6fe0', '#7e3fbf'];
  let data, box, ids = [], at = 0, lines = [], cur = null, done = false, col = INK[3], ctx, svg, paths = [];
  const load = async () => data || (data = await (window.LETTERS || fetch(base).then(r => { if (!r.ok) throw Error('letters'); return r.json(); })));
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  function build() {
    box = document.createElement('div'); box.id = 'write'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Write the letter / অক্ষর লেখো');
    box.innerHTML = `<div class="w-top"><button class="w-close" aria-label="Close / বন্ধ">${icon('M6 6l12 12M18 6L6 18')}</button><button class="w-show">${icon('M8 5l11 7-11 7z')}<span>দেখাও</span></button><b class="w-name"></b><button class="w-prev" aria-label="Previous letter / আগের অক্ষর">${icon('M15 5l-7 7 7 7')}</button><button class="w-next" aria-label="Next letter / পরের অক্ষর">${icon('M9 5l7 7-7 7')}</button></div>
      <div class="w-stage"><div class="w-pad"><svg class="w-letter" viewBox="0 0 ${S} ${S}" aria-hidden="true"></svg><canvas></canvas><div class="w-ok" aria-hidden="true">${icon('M12 3l2.700 5.900 6.300.700-4.700 4.300 1.300 6.300L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.700z')}সাবাশ!</div></div></div>
      <div class="w-dock">${INK.map(c => `<button class="w-ink" style="--c:${c}" data-c="${c}" aria-label="রং / Colour"></button>`).join('')}<button class="w-clear">${icon('M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13')}<span>মুছো</span></button></div>`;
    document.body.append(box);
    svg = guide.svg(); svg.setAttribute('viewBox', `0 0 ${S} ${S}`); $('.w-pad').insertBefore(svg, $('.w-ok'));
    const c = $('canvas'); ctx = c.getContext('2d');
    const pt = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * S, (e.clientY - r.top) / r.height * S]; };
    c.onpointerdown = e => { e.preventDefault(); if (cur) return; clearTimeout(go.t); guide.stop(svg); try { c.setPointerCapture(e.pointerId); } catch (_) {} cur = {id: e.pointerId, c: col, p: [pt(e)]}; lines.push(cur); draw(); };
    c.onpointermove = e => { if (!cur || cur.id !== e.pointerId) return; const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const v of ev.length ? ev : [e]) cur.p.push(pt(v)); draw(); };
    c.onpointerup = c.onpointercancel = e => { if (!cur || cur.id !== e.pointerId) return; cur = null; check(); clearTimeout(go.t); if (!done) go.t = setTimeout(() => box.classList.contains('on') && !cur && !done && loop(), 4000); };
    $('.w-close').onclick = close; $('.w-show').onclick = show; $('.w-prev').onclick = () => go(at - 1); $('.w-next').onclick = () => go(at + 1);
    $('.w-clear').onclick = () => { lines = []; done = false; draw(); };
    box.querySelectorAll('.w-ink').forEach(b => b.onclick = () => { col = b.dataset.c; inks(); }); inks();
    addEventListener('resize', () => box.classList.contains('on') && fit());
    addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('on')) close(); });
  }
  const inks = () => box.querySelectorAll('.w-ink').forEach(b => b.classList.toggle('on', b.dataset.c === col));
  function fit() { const r = $('.w-stage').getBoundingClientRect(), w = Math.floor(Math.min(r.width, r.height)), c = $('canvas'), k = Math.min(devicePixelRatio || 1, 2); $('.w-pad').style.width = $('.w-pad').style.height = w + 'px'; c.width = c.height = w * k; draw(); }
  function draw() {
    const f = ctx.canvas.width / S; ctx.setTransform(f, 0, 0, f, 0, 0); ctx.clearRect(0, 0, S, S); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 40;
    for (const l of lines) { ctx.strokeStyle = l.c; ctx.beginPath(); l.p.forEach((q, i) => i ? ctx.lineTo(...q) : ctx.moveTo(...q)); if (l.p.length < 2) ctx.lineTo(l.p[0][0] + .1, l.p[0][1]); ctx.stroke(); }
  }
  const quiet = () => localStorage.getItem('sara:sound') === '0';
  function check() {
    if (done || !guide.traced(paths, lines.map(l => l.p), 60).every(Boolean)) return;
    done = true; $('.w-ok').classList.add('on'); if (window.say && !quiet()) say.play('ok-' + (1 + at % 2)); clearTimeout(check.t); check.t = setTimeout(() => $('.w-ok').classList.remove('on'), 2400);
  }
  const loop = () => guide.play(svg, paths, undefined, 1, 3000); // shown again every few seconds until the child starts
  function show() { clearTimeout(go.t); if (window.say) say.play(ids[at]); loop(); }
  // paths are stored in the letter's own size; move and scale the numbers into the 1000 x 1000 pad
  const place = (d, k, x, y) => { let n = 0; return d.replace(/-?\d+\.?\d*/g, v => (+v * k + (n++ % 2 ? y : x)).toFixed(1)); };
  function go(i) {
    if (i < 0 || i >= ids.length) return; at = i; lines = []; done = false; clearTimeout(check.t); $('.w-ok').classList.remove('on');
    const [name, [w, h], outline, st] = data[ids[at]], k = Math.min(800 / w, 800 / h, 2.1), x = (S - w * k) / 2, y = (S - h * k) / 2;
    paths = st.map(d => place(d, k, x, y));
    const at0 = paths.map(d => d.match(/-?\d+\.?\d*/g).slice(0, 2).map(Number)), shift = at0.map((p, n) => { const s = at0.slice(0, n).filter(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 46).length; return [p[0] + s * 50, p[1]]; });
    $('.w-letter').innerHTML = `<g transform="translate(${x} ${y}) scale(${k})">${outline ? `<path d="${outline}" fill="#dbe3ee"/>` : st.map(d => `<path d="${d}" fill="none" stroke="#dbe3ee" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</g>` + paths.map((d, n) => `<path d="${d}" fill="none" stroke="#7d8aa0" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 18"/>`).join('') + shift.map((p, n) => `<circle cx="${p[0]}" cy="${p[1]}" r="23" fill="#22a24a"/><text x="${p[0]}" y="${p[1] + 11}" text-anchor="middle" font-size="31" font-weight="700" fill="#fff">${'১২৩৪৫৬'[n]}</text>`).join('');
    $('.w-name').textContent = name; $('.w-prev').disabled = !at; $('.w-next').disabled = at === ids.length - 1; guide.stop(svg); fit();
    clearTimeout(go.t); go.t = setTimeout(() => box.classList.contains('on') && show(), 450);
  }
  function close() { clearTimeout(go.t); guide.stop(svg); if (window.say) say.stop(); box.classList.remove('on'); cur = null; if (back) back.focus(); dispatchEvent(new Event('write:close')); }
  let back = null;
  window.write = {
    async open(id, list) { try { await load(); } catch (_) { return false; } if (!data[id]) return false; if (!box) build(); back = document.activeElement; ids = list || Object.keys(data).filter(k => k.slice(0, 2) === id.slice(0, 2)); box.classList.add('on'); go(ids.indexOf(id)); $('.w-show').focus(); return true; },
    place, close: () => box && box.classList.contains('on') && close(), load
  };
})();
