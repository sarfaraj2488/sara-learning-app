/* Shows a child where a line starts and which way it goes, and notices when it has been traced.
   Paths use page units (1150 x 1628), the same as the drawn pages. */
(() => {
  const NS = 'http://www.w3.org/2000/svg', el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  let run = 0;
  window.guide = {
    svg() { const s = el('svg', {viewBox: '0 0 1150 1628', 'aria-hidden': 'true'}); s.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; return s; },
    stop(svg) { run++; svg.replaceChildren(); },
    async play(svg, paths, colour = '#ff9500', small = 1, again = 0) { // small: size of a little letter against a full page line; again: play once more after this pause (ms), until stop()
      const my = ++run, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; if (!paths.length) return;
      do {
      svg.replaceChildren();
      for (const d of paths) {
        const line = el('path', {d, fill: 'none', stroke: colour, 'stroke-width': Math.max(10, 16 * small), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: .85});
        const dot = el('circle', {r: Math.max(15, 30 * small), fill: colour, stroke: '#fff', 'stroke-width': Math.max(4, 7 * small)}); svg.append(line, dot);
        const len = line.getTotalLength(), ms = calm ? 1 : Math.max(1400, Math.min(7800, len * 3.2 / small)); line.style.strokeDasharray = len; let t0;
        await new Promise(done => { const step = t => { if (my !== run) return done(); t0 ??= t; const k = Math.min(1, (t - t0) / ms), p = line.getPointAtLength(len * k);
          line.style.strokeDashoffset = len * (1 - k); dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); k < 1 ? requestAnimationFrame(step) : done(); }; requestAnimationFrame(step); });
        if (my !== run) return; await new Promise(r => setTimeout(r, calm ? 700 : 450)); if (my !== run) return; dot.remove();
      }
      await new Promise(r => setTimeout(r, 900)); if (my !== run) return; svg.replaceChildren();
      if (again && !calm) await new Promise(r => setTimeout(r, again));
      } while (again && !calm && my === run);
    },
    // strokes: [[[x,y],...],...] in page units. Returns how many of the paths are well covered.
    traced(paths, strokes, near = 46) {
      const pts = strokes.flatMap(s => s.flatMap((p, i) => { const q = s[i + 1]; if (!q) return [p]; const n = Math.ceil(Math.hypot(q[0]-p[0], q[1]-p[1]) / 18) || 1; return Array.from({length: n}, (_, k) => [p[0]+(q[0]-p[0])*k/n, p[1]+(q[1]-p[1])*k/n]); }));
      return paths.map(d => { const e = el('path', {d}), len = e.getTotalLength(), n = Math.max(12, Math.round(len / 25)); let hit = 0;
        for (let i = 0; i <= n; i++) { const q = e.getPointAtLength(len * i / n); if (pts.some(p => Math.hypot(p[0]-q.x, p[1]-q.y) < near)) hit++; } return hit / (n + 1) > .85; });
    }
  };
})();
