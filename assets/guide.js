/* Shows a child where a line starts and which way it goes, and notices when it has been traced.
   Paths use page units (1150 x 1628), the same as the drawn pages. */
(() => {
  const NS = 'http://www.w3.org/2000/svg', el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  let run = 0;
  window.guide = {
    svg() { const s = el('svg', {viewBox: '0 0 1150 1628', 'aria-hidden': 'true'}); s.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; return s; },
    stop(svg) { run++; svg.replaceChildren(); },
    async play(svg, paths, colour = '#ff9500') {
      const my = ++run; svg.replaceChildren();
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      for (const d of paths) {
        const line = el('path', {d, fill: 'none', stroke: colour, 'stroke-width': 16, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: .85});
        const dot = el('circle', {r: 30, fill: colour, stroke: '#fff', 'stroke-width': 7}); svg.append(line, dot);
        const len = line.getTotalLength(), ms = calm ? 1 : Math.max(900, Math.min(5200, len * 2.1)); line.style.strokeDasharray = len; let t0;
        await new Promise(done => { const step = t => { if (my !== run) return done(); t0 ??= t; const k = Math.min(1, (t - t0) / ms), p = line.getPointAtLength(len * k);
          line.style.strokeDashoffset = len * (1 - k); dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); k < 1 ? requestAnimationFrame(step) : done(); }; requestAnimationFrame(step); });
        if (my !== run) return; await new Promise(r => setTimeout(r, calm ? 700 : 260)); if (my !== run) return; dot.remove();
      }
      await new Promise(r => setTimeout(r, 900)); if (my === run) svg.replaceChildren();
    },
    // strokes: [[[x,y],...],...] in page units. Returns how many of the paths are well covered.
    traced(paths, strokes, near = 46) {
      const pts = strokes.flatMap(s => s.flatMap((p, i) => { const q = s[i + 1]; if (!q) return [p]; const n = Math.ceil(Math.hypot(q[0]-p[0], q[1]-p[1]) / 18) || 1; return Array.from({length: n}, (_, k) => [p[0]+(q[0]-p[0])*k/n, p[1]+(q[1]-p[1])*k/n]); }));
      return paths.map(d => { const e = el('path', {d}), len = e.getTotalLength(), n = Math.max(12, Math.round(len / 25)); let hit = 0;
        for (let i = 0; i <= n; i++) { const q = e.getPointAtLength(len * i / n); if (pts.some(p => Math.hypot(p[0]-q.x, p[1]-q.y) < near)) hit++; } return hit / (n + 1) > .85; });
    }
  };
})();
