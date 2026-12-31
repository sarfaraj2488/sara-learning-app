'use strict';
/* Sara Learning App v2 — fresh catalog on every open, big native-feel controls,
   no long-press selection/callout, per-user progress. */
const $ = s => document.querySelector(s);
const appEl = document.getElementById('app');
const csrf = appEl.dataset.csrf;
const userId = appEl.dataset.userId || '0';
const userName = appEl.dataset.userName || '';
const userEmail = appEl.dataset.userEmail || '';
const isAdmin = appEl.dataset.isAdmin === '1';
const COLORS = ['#222222','#e53935','#fb8c00','#fdd835','#43a047','#00acc1','#1e88e5','#5e35b1','#d81b60','#8d6e63','#ffffff','#26a69a'];
const SIZES = [0.004, 0.008, 0.014, 0.022];
let books = [], state = {books:{}, settings:{}};
let curBook = null, curPage = 1, strokes = [], undoStack = [], redoStack = [];
let tool = 'pen', color = '#e53935', sizeIdx = 1, zoom = 1, pan = {x:0,y:0};
let pencilOnly = false, starOn = false, saveTimer = null, pageAspect = 1.4142;
const guideSvg = guide.svg(), AGAIN = 3000; let guidePaths = [], guideTimer = 0, modelPlay = null;
let currentView = 'shelf', catalogEtag = null, catalogSig = '', newBookIds = new Set();

/* ---- Long-press protection: no selection, callout or context menu ---- */
['contextmenu','selectstart','dragstart'].forEach(ev =>
  document.addEventListener(ev, e => {
    if (!e.target.closest('input,textarea')) e.preventDefault();
  }, {capture:true}));
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (e.target.closest('#draw,#page-viewport')) e.preventDefault(); }, {passive:false});
document.addEventListener('touchstart', e => {
  // Block iOS long-press callout on images/canvas/buttons; inputs stay normal.
  if (e.target.closest('img,canvas,.book-card,.thumb,.tool,.swatch')) {
    // pointer events still fire; this only stops the callout/selection path
    if (e.touches.length === 1 && e.target.closest('img')) e.preventDefault();
  }
}, {passive:false});

async function api(action, opts = {}) {
  const headers = {'X-CSRF-Token':csrf};
  if (!opts.form) headers['Content-Type'] = 'application/json';
  if (action === 'catalog' && catalogEtag) headers['If-None-Match'] = catalogEtag;
  const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 8000);
  const res = await fetch('api.php?action=' + action, { signal: ctrl.signal,
    method: opts.body || opts.form ? 'POST' : 'GET',
    headers,
    body: opts.form ? opts.form : (opts.body ? JSON.stringify(opts.body) : undefined),
    credentials: 'same-origin',
    cache: 'no-store'
  });
  clearTimeout(to);
  if (res.status === 503 && !opts._retry) { // server busy: wait and try once more, never log out
    await new Promise(r => setTimeout(r, 1500));
    return api(action, {...opts, _retry: true});
  }
  if (res.status === 401) { location.reload(); throw new Error('login'); }
  if (res.status === 304) return null; // catalog unchanged
  const et = res.headers.get('ETag'); if (et) catalogEtag = et;
  if (!res.ok) {
    let msg = 'api ' + res.status;
    try { const j = await res.json(); if (j.error) msg = j.error; } catch(e) {}
    throw new Error(msg);
  }
  return res.json();
}
const imgUrl = (book, page, thumb) => { const b = books.find(x => x.id === book);
  return `img.php?b=${encodeURIComponent(book)}&p=${page}${thumb ? '&t=1' : ''}&v=${b && b.v || 0}`; };
const bookMeta = id => id.startsWith('practice-') ? {id,title:id==='practice-blank'?'Practice Blank':id==='practice-bengali'?'Practice Bengali Line':'Practice 4-Line English',bn:id==='practice-blank'?'অনুশীলন খালি পৃষ্ঠা':id==='practice-bengali'?'বাংলা লাইন খাতা':'চার লাইন ইংরেজি খাতা',pages:10} : books.find(b => b.id === id);
function setSave(txt) { $('#save-state').textContent = txt; }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---- Fresh data: catalog + progress from server, never stale ---- */
async function refreshCatalog(reason) {
  try {
    const data = await api('catalog');
    if (!data) return; // 304: nothing changed
    const sig = JSON.stringify([data.catalog, data.books, data.settings]);
    if (sig === catalogSig) return;
    catalogSig = sig;
    const knownKey = `sara:knownBooks:u${userId}`;
    let known = null;
    try { known = JSON.parse(localStorage.getItem(knownKey) || 'null'); } catch(e) {}
    const ids = data.catalog.map(b => b.id);
    newBookIds = new Set(known ? ids.filter(id => !known.includes(id)) : []);
    try { localStorage.setItem(knownKey, JSON.stringify(ids)); } catch(e) {}
    books = data.catalog;
    try { localStorage.setItem(`sara:catalog:u${userId}`, JSON.stringify(data)); } catch(e) {}
    state = {books: data.books || {}, settings: data.settings || {}};
    if (state.settings.pencilOnly !== undefined)
      pencilOnly = state.settings.pencilOnly === '1' || state.settings.pencilOnly === 1;
    pencilNote();
    if (currentView === 'shelf') renderShelf();
    else if (currentView === 'grid' && curBook && bookMeta(curBook)) openGrid(curBook, true);
    if (newBookIds.size && reason !== 'init') setSave('New book! 📚');
  } catch(e) {
    if (!books.length) { try { const c = JSON.parse(localStorage.getItem(`sara:catalog:u${userId}`) || 'null'); if (c) { books = c.catalog; state = {books:c.books||{}, settings:c.settings||{}}; renderShelf(); } } catch(err) {} setSave('Offline mode 📴'); }
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshCatalog('resume');
});
window.addEventListener('online', () => { setSave('Back online'); refreshCatalog('online'); syncSave(); });
window.addEventListener('pageshow', e => { if (e.persisted) refreshCatalog('pageshow'); });

function show(view) {
  if (view !== 'page') { say.stop(); clearTimeout(guideTimer); guide.stop(guideSvg); } write.close();
  currentView = view; document.body.classList.toggle('on-page', view === 'page'); $('#dock').classList.remove('open');
  ['shelf','grid','page','draw'].forEach(v => $('#view-' + v).classList.toggle('hidden', v !== view));
}
function renderShelf() {
  const shelf = $('#shelf'); shelf.innerHTML = '';
  $('#shelf-user').textContent = userName ? userName : '';
  // reading books come first: big photos and sound, no writing
  ['bn','az'].forEach(k => {
    const card = document.createElement('button'); card.className = 'book-card'; card.style.setProperty('--c', '#0066cc');
    card.innerHTML = `<img draggable="false" src="${learn.cover(k)}" alt=""><h3>${learn.titles[k]}</h3><div class="bn">${k === 'bn' ? 'দেখো আর শোনো' : 'English ABC শেখা'}</div><div class="book-meta"><span>${learn.count[k]} letters অক্ষর</span></div>`;
    card.onclick = () => learn.open(k); shelf.appendChild(card);
  });
  ['bn','az'].forEach(k => { // matching game: letter to photo
    const card = document.createElement('button'); card.className = 'book-card'; card.style.setProperty('--c', '#0066cc');
    card.innerHTML = `<img draggable="false" src="${learn.cover('match-' + k)}" alt=""><h3>${match.titles[k]}</h3><div class="bn">${k === 'bn' ? 'দাগ টেনে ছবির সঙ্গে মেলাও' : 'ABC ছবির সঙ্গে মেলাও'}</div><div class="book-meta"><span>${learn.count[k]} letters অক্ষর</span></div>`;
    card.onclick = () => match.open(k); shelf.appendChild(card);
  });
  ['bn','az'].forEach(k => { // first words: letters joined into a word
    const card = document.createElement('button'); card.className = 'book-card'; card.style.setProperty('--c', '#0066cc');
    card.innerHTML = `<img draggable="false" src="${learn.cover('words-' + k)}" alt=""><h3>${words.titles[k]}</h3><div class="bn">${k === 'bn' ? 'অক্ষর জুড়ে শব্দ বানাও' : 'ইংরেজি শব্দ বানাও'}</div><div class="book-meta"><span>${words.count[k]} words শব্দ</span></div>`;
    card.onclick = () => words.open(k); shelf.appendChild(card);
  });
  ['bn','az'].forEach(k => { // counting 1 to 10
    const card = document.createElement('button'); card.className = 'book-card'; card.style.setProperty('--c', '#0066cc');
    card.innerHTML = `<img draggable="false" src="${learn.cover('count-' + k)}" alt=""><h3>${counting.titles[k]}</h3><div class="bn">${k === 'bn' ? 'এক থেকে দশ গোনো' : 'ইংরেজিতে 1 থেকে 10 গোনো'}</div><div class="book-meta"><span>10 numbers সংখ্যা</span></div>`;
    card.onclick = () => counting.open(k); shelf.appendChild(card);
  });
  const vc = document.createElement('button'); vc.className = 'book-card video-card'; vc.style.setProperty('--c', '#0066cc'); // all films, played from YouTube
  vc.innerHTML = `<img draggable="false" src="${learn.cover('videos')}" alt=""><h3>সারার ভিডিও</h3><div class="bn">গান গাও আর শেখো</div><div class="book-meta"><span>${videos.count} videos ভিডিও</span></div>`;
  vc.onclick = () => videos.open(); shelf.appendChild(vc);
  [['practice-blank','Practice Blank','অনুশীলন খালি পৃষ্ঠা','📄','#f59e0b'],['practice-fourline','Practice 4-Line English','চার লাইন ইংরেজি খাতা','✏️','#2563eb'],['practice-bengali','Practice Bengali Line','বাংলা লাইন খাতা','ব','#16a34a']].forEach(([id,title,bn,icon,c])=>{
    const card=document.createElement('button'); card.className='book-card'; card.style.setProperty('--c',c);
    card.innerHTML=`<div class="cover">${icon}</div><h3>${title}</h3><div class="bn">${bn}</div><div class="book-meta"><span>10 pages পৃষ্ঠা</span><span>Memory ✓</span></div>`;
    card.onclick=()=>openGrid(id); shelf.appendChild(card);
  });
  const dc=document.createElement('button'); dc.className='book-card'; dc.style.setProperty('--c','#ec4899');
  dc.innerHTML=`<div class="cover">🎨</div><h3>Drawing Colouring</h3><div class="bn">ছবি রঙ করো</div><div class="book-meta"><span>97 images</span><span>Basic · Medium · Advanced</span></div>`;
  dc.onclick=()=>{location.href='colour/';}; shelf.appendChild(dc);
  books.forEach(b => {
    const st = state.books[b.id] || {lastPage:1, stars:[], drawn:[]};
    const done = new Set([...(st.stars||[]), ...(st.drawn||[])]).size;
    const pct = b.pages ? Math.round(done / b.pages * 100) : 0;
    const card = document.createElement('button');
    card.className = 'book-card'; card.style.setProperty('--c', b.color);
    card.innerHTML = `${newBookIds.has(b.id) ? '<span class="new-badge">NEW নতুন 📚</span>' : ''}
      <img loading="lazy" draggable="false" src="${imgUrl(b.id,1,true)}" alt="">
      <h3>${esc(b.title)}</h3><div class="bn">${esc(b.bn)}</div>
      <div class="book-meta"><span>${b.pages} pages পৃষ্ঠা</span><span>⭐ ${(st.stars||[]).length}</span></div>
      <div class="progress"><i style="width:${pct}%"></i></div>
      <div class="book-meta"><span>${done ? 'Continue page ' + st.lastPage : 'Start শুরু'}</span><span>${pct}%</span></div>`;
    card.onclick = () => openGrid(b.id);
    shelf.appendChild(card);
  });
  $('#app-title').textContent = 'Sara Learning App';
  $('#app-subtitle').textContent = 'সারা লার্নিং অ্যাপ';
  show('shelf');
}
/* Load only the thumbnails the child can see (browsers' own lazy loading fetches almost the whole book). */
let thumbIO = null;
function lazyThumbs(grid) {
  if (thumbIO) thumbIO.disconnect();
  thumbIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const i = e.target; thumbIO.unobserve(i); i.src = i.dataset.src;
  }), {root: $('#view-grid'), rootMargin: '250px 0px'});
  setTimeout(() => grid.querySelectorAll('img[data-src]').forEach(i => thumbIO.observe(i)), 90); // after jumping to the last page
}
function openGrid(id, keepScroll) {
  curBook = id;
  const b = bookMeta(id); if (!b) { renderShelf(); return; }
  const st = state.books[id] || {lastPage:1, stars:[], drawn:[]};
  $('#grid-title').innerHTML = `${esc(b.title)} <span class="bn">/ ${esc(b.bn)}</span>`;
  $('#btn-resume').textContent = `পৃষ্ঠা ${st.lastPage} থেকে চালিয়ে যাও`;
  $('#btn-resume').onclick = () => openPage(id, st.lastPage || 1);
  const grid = $('#page-grid'); grid.innerHTML = '';
  for (let p = 1; p <= b.pages; p++) {
    const t = document.createElement('button');
    t.className = 'thumb' + (p === st.lastPage ? ' last' : '');
    t.innerHTML = id.startsWith('practice-') ? `<canvas width="220" height="311" data-practice-thumb="${p}"></canvas>` : `<img decoding="async" draggable="false" data-src="${imgUrl(id,p,true)}" alt="Page ${p}">
      ${(st.stars||[]).includes(p) ? '<span class="badge">⭐</span>' : ''}
      ${(st.drawn||[]).includes(p) ? '<span class="dot"></span>' : ''}
      <div class="num">${p}</div>`;
    t.onclick = () => openPage(id, p);
    grid.appendChild(t);
  }
  show('grid'); lazyThumbs(grid);
  if(id.startsWith('practice-')) grid.querySelectorAll('[data-practice-thumb]').forEach(async cv=>{
    const pg=+cv.dataset.practiceThumb, x=cv.getContext('2d');
    const paint=strokes=>{
      x.fillStyle='#fffdf4'; x.fillRect(0,0,220,311);
      if(id!=='practice-blank'){ x.strokeStyle='rgba(239,68,68,.5)'; x.beginPath(); x.moveTo(22,0); x.lineTo(22,311); x.stroke(); }
      if(id==='practice-fourline') for(let y=34;y<300;y+=34){ x.strokeStyle='rgba(37,99,235,.8)'; [0,24].forEach(o=>{x.beginPath();x.moveTo(0,y+o);x.lineTo(220,y+o);x.stroke();}); x.strokeStyle='rgba(147,197,253,.9)'; [8,16].forEach(o=>{x.beginPath();x.moveTo(0,y+o);x.lineTo(220,y+o);x.stroke();}); }
      if(id==='practice-bengali'){ x.strokeStyle='rgba(22,163,74,.75)'; for(let y=40;y<310;y+=27){x.beginPath();x.moveTo(0,y);x.lineTo(220,y);x.stroke();} }
      (strokes||[]).forEach(st=>{ if(st.tool==='eraser') return; x.strokeStyle=st.color; x.globalAlpha=st.tool==='marker'?0.42:1; x.lineWidth=Math.max(1,st.width*220*2); x.lineCap='round'; x.lineJoin='round'; x.beginPath();
        st.points.forEach((pt,i)=> i?x.lineTo(pt[0]*220,pt[1]*311):x.moveTo(pt[0]*220,pt[1]*311)); x.stroke(); x.globalAlpha=1; });
    };
    let local=null; try{ local=JSON.parse(localStorage.getItem(`sara:u${userId}:${id}:${pg}`)||'null'); }catch(e){}
    paint(local?local.strokes:[]); if(local) return;
    try{ const d=await api(`page&book=${encodeURIComponent(id)}&page=${pg}`); paint(local&&local.pending?local.strokes:d.strokes); }catch(e){}
  });
  if (!keepScroll) {
    const last = grid.children[(st.lastPage || 1) - 1];
    if (last) setTimeout(() => last.scrollIntoView({block:'center'}), 60);
  }
}

/* ---------- Drawing page ---------- */
const canvas = $('#draw'), ctx = canvas.getContext('2d');
let autoZoom = false, base = {w:1, h:1, vw:1, vh:1};
const clampPan = () => { const x = Math.max(0, (base.w*zoom - base.vw)/2), y = Math.max(0, (base.h*zoom - base.vh)/2);
  pan.x = Math.max(-x, Math.min(x, pan.x)); pan.y = Math.max(-y, Math.min(y, pan.y)); };
const widthZoom = () => Math.min(3, base.vw / base.w);
function placePage() { clampPan();
  $('#page-wrap').style.transform = `translate(-50%,-50%) translate(${pan.x}px,${pan.y}px) scale(${zoom})`;
  $('#btn-zoom').classList.toggle('sel', zoom > 1.01); }
function layoutPage() {
  const vp = $('#page-viewport'), wrap = $('#page-wrap');
  const vw = vp.clientWidth, vh = vp.clientHeight;
  if (!vw || !vh) return;
  const w = Math.min(vw, vh / pageAspect), h = w * pageAspect;
  base = {w, h, vw, vh};
  if (autoZoom && vh < 420 && vw > vh) { zoom = widthZoom(); pan = {x:0, y:1e6}; hint('দুই আঙুলে পাতা সরাও'); } // phone held sideways
  autoZoom = false;
  wrap.style.width = w + 'px'; wrap.style.height = h + 'px';
  placePage();
  const dpr = Math.min(window.devicePixelRatio || 1, 2), k = Math.min(dpr * zoom, Math.sqrt(4e6 / (w * h))); // sharp when zoomed, within memory
  const cw = Math.round(w * k), ch = Math.round(h * k);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  redraw();
}
let hintT; function hint(t) { const h = $('#hint'); h.textContent = t; h.classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => h.classList.remove('on'), 2200); }
function drawStroke(s, from = 1) {
  const W = canvas.width, H = canvas.height;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = s.tool === 'eraser' ? 'destination-out' : 'source-over';
  ctx.globalAlpha = s.tool === 'marker' ? 0.42 : 1;
  ctx.strokeStyle = s.color; ctx.fillStyle = s.color;
  const pts = s.points;
  if (pts.length === 1) {
    const r = Math.max(1, s.width * W * (0.5 + (pts[0][2] ?? 0.5))) / 2;
    ctx.beginPath(); ctx.arc(pts[0][0]*W, pts[0][1]*H, r, 0, Math.PI*2); ctx.fill();
  } else {
    for (let i = from; i < pts.length; i++) {
      const p0 = pts[i-1], p1 = pts[i];
      const pressure = 0.45 + ((p0[2] ?? 0.5) + (p1[2] ?? 0.5)) / 2;
      ctx.lineWidth = Math.max(1, s.width * W * pressure * (s.tool === 'marker' ? 2.4 : s.tool === 'eraser' ? 2.6 : 1));
      ctx.beginPath();
      ctx.moveTo(p0[0]*W, p0[1]*H);
      const mx = (p0[0]+p1[0])/2*W, my = (p0[1]+p1[1])/2*H;
      ctx.quadraticCurveTo(p0[0]*W, p0[1]*H, mx, my);
      ctx.lineTo(p1[0]*W, p1[1]*H);
      ctx.stroke();
    }
  }
  ctx.restore();
}
function redraw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  strokes.forEach(s => drawStroke(s));
  $('#btn-undo').disabled = !undoStack.length;
  $('#btn-redo').disabled = !redoStack.length;
}
function localKey(book = curBook, page = curPage) { return `sara:u${userId}:${book}:${page}`; }
function queueSave() {
  try { localStorage.setItem(localKey(), JSON.stringify({strokes, star: starOn, pending: true})); } catch(e) {}
  setSave('Saving…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(syncSave, 700); savePending = true;
}
let savePending = false, openSeq = 0;
/* Leaving a page: send its unsaved strokes now, before the page changes. */
function flushSave() { if (savePending) { clearTimeout(saveTimer); syncSave(); } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave(); });
const slim = list => list.map(s => ({...s, points: s.points.map(p => p.map(v => Math.round(v * 1e4) / 1e4))}));
async function syncSave() {
  if (!curBook) return;
  savePending = false;
  const book = curBook, page = curPage, payload = slim(strokes);
  try {
    await api('save', {body:{book, page, strokes: payload}});
    try {
      const k = localKey(book, page);
      const cur = JSON.parse(localStorage.getItem(k) || 'null');
      if (cur) { cur.pending = false; localStorage.setItem(k, JSON.stringify(cur)); }
    } catch(e) {}
    const st = state.books[book];
    if (st) {
      st.drawn = (st.drawn || []).filter(p => p !== page);
      if (payload.length) st.drawn.push(page);
    }
    setSave('Saved ✓');
  } catch(e) { setSave('Offline — saved on iPad'); }
}
async function openPage(id, page) {
  flushSave();
  const seq = ++openSeq;
  curBook = id; curPage = page; zoom = 1; pan = {x:0,y:0}; autoZoom = true;
  const b = bookMeta(id); if (!b) { renderShelf(); return; }
  $('#page-title').textContent = b.title;
  $('#page-label').textContent = `পৃষ্ঠা ${page} / ${b.pages}`;
  $('#btn-prev').disabled = page <= 1;
  $('#btn-next').disabled = page >= b.pages;
  show('page');
  setGuide(id, page);
  const clips = say.page(id, page); $('#btn-say').classList.toggle('hidden', !clips.length);
  if (clips.length && soundOn) say.play(clips); else say.stop();
  const img = $('#page-img');
  img.onload = () => { pageAspect = img.naturalHeight / img.naturalWidth; layoutPage(); };
  if (id.startsWith('practice-')) { img.src = practiceBg(id); pageAspect = 1.4142; layoutPage(); }
  else img.src = imgUrl(id, page, false);
  if (!id.startsWith('practice-')) [page-1, page+1].forEach(p => { if (p >= 1 && p <= b.pages) { const i = new Image(); i.src = imgUrl(id, p, false); } });
  strokes = []; undoStack = []; redoStack = []; starOn = false; updateStar(); redraw(); layoutPage();
  let local = null;
  try { local = JSON.parse(localStorage.getItem(localKey()) || 'null'); } catch(e) {}
  try {
    if (local && local.strokes) { strokes = local.strokes; starOn = !!local.star; updateStar(); redraw(); } // show at once
    const before = strokes.length;
    const data = await api(`page&book=${encodeURIComponent(id)}&page=${page}`);
    if (seq !== openSeq) return; // the child already moved to another page
    if (savePending || drawing || strokes.length !== before) { api('lastpage', {body:{book:id, page}}).catch(() => {}); return; } // already writing: keep it
    if (local && local.pending) {
      strokes = local.strokes || []; starOn = !!local.star; syncSave();
    } else {
      strokes = data.strokes || []; starOn = !!data.star;
      try { localStorage.setItem(localKey(), JSON.stringify({strokes, star: starOn, pending:false})); } catch(e) {}
    }
  } catch(e) {
    if (seq !== openSeq) return;
    if (local) { strokes = local.strokes || []; starOn = !!local.star; }
    setSave('Offline mode');
  }
  updateStar(); redraw();
  const st = state.books[id]; if (st) st.lastPage = page;
  api('lastpage', {body:{book:id, page}}).catch(() => {});
}
/* Books with lines to trace: a moving dot shows the way, and a finished page gets its star by itself. */
const GUIDED = ['lines'], guideData = {};
$('#page-wrap').append(guideSvg);
// the way is shown again every few seconds; on pages to trace it waits while the child draws and ends with the star
function guideSoon(ms) {
  clearTimeout(guideTimer); const at = curBook + curPage;
  guideTimer = setTimeout(() => {
    if (currentView !== 'page' || at !== curBook + curPage) return;
    if (modelPlay) modelPlay(0); else if (guidePaths.length && !drawing && !starOn) guide.play(guideSvg, guidePaths, undefined, 1, AGAIN);
  }, ms);
}
addEventListener('write:close', () => guideSoon(1200));
async function setGuide(id, page) {
  clearTimeout(guideTimer); modelPlay = null;
  const wide = GUIDED.includes(id); if (wide !== setGuide.wide) { setGuide.wide = wide; $('#sizes').children[wide ? 3 : 1].click(); } // small hands: a thick line
  guide.stop(guideSvg); guidePaths = []; $('#btn-guide').classList.toggle('hidden', !letterOf(id, page)); $('#bravo').classList.remove('on');
  setHeads(id, page); setTiles(id, page); setModels(id, page);
  if (!wide) return;
  try { guideData[id] ??= await fetch(`assets/guides/${id}.json?v=1`).then(r => r.json()); } catch(e) { return; }
  if (curBook !== id || curPage !== page) return;
  guidePaths = guideData[id][page] || []; $('#btn-guide').classList.toggle('hidden', !guidePaths.length);
  guideSoon(700);
}
// letter pages of the alphabet and missing-letter books: a big letter that shows how to write it
const letterOf = (id, p) => (id === 'alphabet' || id === 'missing') ? say.clips(id, p).filter(c => /^(az|bn)-\d+$/.test(c))[0] || '' : '';
$('#btn-guide').onclick = () => { const l = letterOf(curBook, curPage); clearTimeout(guideTimer); l ? write.open(l) : guide.play(guideSvg, guidePaths, undefined, 1, AGAIN); };
// alphabet pages: the first box is a finished letter; a tap writes it there, so the child can copy it
const models = document.createElement('div'); models.id = 'models'; $('#page-wrap').append(models); let modelData = null;
// the card on top of a letter page: the letter side says only the letter, the picture side says letter and word
const heads = document.createElement('div'); heads.id = 'heads'; $('#page-wrap').append(heads);
const SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zM16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/></svg>';
const sayButton = (clip, label) => {
  const b = document.createElement('button'); b.setAttribute('aria-label', label); b.innerHTML = SPEAKER;
  b.onclick = () => { say.play(clip); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }; return b;
};
// chart pages: every letter box says its own letter and word
const tiles = document.createElement('div'); tiles.id = 'tiles'; $('#page-wrap').append(tiles);
const pageBoxes = async () => modelData ??= await fetch('assets/guides/models.json?v=3').then(r => r.json());
async function setTiles(id, page) {
  tiles.replaceChildren(); if (id !== 'alphabet' && id !== 'missing') return;
  let t; try { t = (await pageBoxes()).tiles[id + '-' + page]; } catch(e) { return; }
  if (!t || curBook !== id || curPage !== page) return;
  tiles.replaceChildren(...t.map(([clip, x, y, w, h]) => { const b = sayButton(clip, 'Listen / শোনো ' + clip); b.style.cssText = `left:${x/11.5}%;top:${y/16.28}%;width:${w/11.5}%;height:${h/16.28}%`; return b; }));
}
function setHeads(id, page) {
  heads.replaceChildren(); const letter = letterOf(id, page); if (!letter) return;
  heads.replaceChildren(...[['l-' + letter, 'Letter only / শুধু অক্ষর'], [letter, 'Letter and word / অক্ষর ও শব্দ']].map(x => sayButton(...x)));
}
async function setModels(id, page) {
  models.replaceChildren(); const letter = id === 'alphabet' && letterOf(id, page); if (!letter) return;
  let all; try { await pageBoxes(); all = await write.load(); } catch(e) { return; }
  const m = modelData.pages[page]; if (curBook !== id || curPage !== page || !m || !all[m[0]]) return;
  const playRow = r => guide.play(guideSvg, all[m[0]][3].map(d => write.place(d, m[1], m[2], m[3][r])), '#ff9500', m[1], AGAIN); modelPlay = playRow;
  models.replaceChildren(...modelData.cells.map(([x, y, w, h], r) => {
    const b = document.createElement('button'); b.style.cssText = `left:${x/11.5}%;top:${y/16.28}%;width:${w/11.5}%;height:${h/16.28}%`; b.setAttribute('aria-label', 'Show how / লেখা দেখাও');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';
    b.onclick = () => { clearTimeout(guideTimer); if (soundOn) say.play([letter]); playRow(r); }; return b;
  }));
  guideSoon(900);
}
function checkTraced() {
  if (!guidePaths.length || starOn) return;
  const lines = strokes.filter(s => s.tool !== 'eraser').map(s => s.points.map(p => [p[0] * 1150, p[1] * 1628]));
  if (!guide.traced(guidePaths, lines).every(Boolean)) return;
  $('#btn-star').click(); $('#bravo').classList.add('on'); setTimeout(() => $('#bravo').classList.remove('on'), 2400);
}
function updateStar() { $('#btn-star').classList.toggle('on', starOn); if (starOn && guidePaths.length) { clearTimeout(guideTimer); guide.stop(guideSvg); } }

/* Pointer drawing: Apple Pencil (pen) with pressure, finger, mouse. */
let drawing = null, pinch = null;
/* Two fingers move and zoom the page; the dot made by the first finger is taken back. */
const fingers = new Map(), vpEl = $('#page-viewport');
const spread = () => { const [a, b] = [...fingers.values()]; return {d: Math.hypot(a.x-b.x, a.y-b.y) || 1, x: (a.x+b.x)/2, y: (a.y+b.y)/2}; };
vpEl.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  fingers.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if (fingers.size !== 2 || (drawing && !fingers.has(drawing.id))) return; // a pencil is writing: ignore the hand
  if (drawing) { strokes = undoStack.pop() || []; drawing = null; redraw(); }
  pinch = {...spread(), zoom, pan: {...pan}, t: Date.now(), moved: false};
}, true);
window.addEventListener('pointermove', e => {
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if (!pinch || fingers.size < 2) return;
  const n = spread(); if (Math.abs(n.d - pinch.d) > 12 || Math.hypot(n.x - pinch.x, n.y - pinch.y) > 12) pinch.moved = true; if (!pinch.moved) return;
  const r = vpEl.getBoundingClientRect(), cx = r.left + r.width/2, cy = r.top + r.height/2;
  zoom = Math.max(1, Math.min(4, pinch.zoom * n.d / pinch.d)); const q = zoom / pinch.zoom; // keep the point under the fingers
  pan = {x: n.x - cx - (pinch.x - cx - pinch.pan.x) * q, y: n.y - cy - (pinch.y - cy - pinch.pan.y) * q};
  placePage();
});
['pointerup','pointercancel'].forEach(t => window.addEventListener(t, e => {
  if (!fingers.delete(e.pointerId) || !pinch) return;
  if (!fingers.size) { const tap = !pinch.moved && Date.now() - pinch.t < 350; pinch = null; if (tap) $('#btn-undo').click(); else layoutPage(); } // a quick two-finger tap is undo
}));
vpEl.addEventListener('wheel', e => { // desktop: scroll moves, Ctrl or pinch on a touchpad zooms
  e.preventDefault();
  if (e.ctrlKey) zoom = Math.max(1, Math.min(4, zoom * Math.exp(-e.deltaY / 200))); else { pan.x -= e.deltaX; pan.y -= e.deltaY; }
  placePage(); clearTimeout(vpEl._t); vpEl._t = setTimeout(layoutPage, 150);
}, {passive:false});
document.addEventListener('keydown', e => {
  if (currentView !== 'page' || !$('#modal-backdrop').classList.contains('hidden')) return;
  if (e.key === 'ArrowRight') $('#btn-next').click(); else if (e.key === 'ArrowLeft') $('#btn-prev').click();
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); $(e.shiftKey ? '#btn-redo' : '#btn-undo').click(); }
});
function toPage(e) {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height,
          e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5];
}
canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  const isPen = e.pointerType === 'pen';
  if (!isPen && pencilOnly) { hint('শুধু পেন্সিল চালু আছে (⚙ থেকে বদলানো যায়)'); return; } // palm/thumb fully ignored
  if (pinch) return;
  if (drawing) return;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  undoStack.push(strokes.slice()); if (undoStack.length > 60) undoStack.shift();
  redoStack = [];
  if (guidePaths.length) { clearTimeout(guideTimer); guide.stop(guideSvg); }
  drawing = {id:e.pointerId, stroke:{tool, color, width:SIZES[sizeIdx], points:[toPage(e)]}};
  strokes.push(drawing.stroke);
  drawStroke(drawing.stroke);
});
canvas.addEventListener('pointermove', e => {
  if (!drawing || e.pointerId !== drawing.id) return;
  e.preventDefault();
  let events = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  if (!events.length) events = [e];
  const s = drawing.stroke, n0 = s.points.length;
  events.forEach(ev => {
    const p = toPage(ev), last = s.points[s.points.length - 1];
    if (Math.hypot(p[0]-last[0], p[1]-last[1]) > 0.0012) s.points.push(p);
  });
  if (s.points.length > n0) drawStroke(s, n0);
});
function endPointer(e) {
  if (drawing && e.pointerId === drawing.id) { drawing = null; queueSave(); checkTraced(); if (guidePaths.length && !starOn) guideSoon(4000); }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('lostpointercapture', endPointer);

/* Dock */
function buildToolbar() {
  const colors = $('#colors');
  COLORS.forEach(c => {
    const b = document.createElement('button');
    b.className = 'swatch' + (c === color ? ' sel' : '');
    b.style.background = c; b.title = c; b.setAttribute('aria-label', 'Colour ' + c);
    b.onclick = () => { color = c; if (tool === 'eraser') setTool('pen');
      colors.querySelectorAll('.swatch').forEach(x => x.classList.toggle('sel', x === b)); };
    colors.appendChild(b);
  });
  const sizes = $('#sizes');
  SIZES.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'size-btn' + (i === sizeIdx ? ' sel' : '');
    b.setAttribute('aria-label', 'Brush size ' + (i + 1));
    const d = 6 + i * 6;
    b.innerHTML = `<i style="width:${d}px;height:${d}px"></i>`;
    b.onclick = () => { sizeIdx = i;
      sizes.querySelectorAll('.size-btn').forEach((x, j) => x.classList.toggle('sel', j === i)); };
    sizes.appendChild(b);
  });
}
function setTool(t) {
  tool = t;
  ['pen','marker','eraser'].forEach(x => $('#tool-' + x).classList.toggle('sel', x === t));
}
$('#tool-pen').onclick = () => setTool('pen');
$('#tool-marker').onclick = () => setTool('marker');
$('#tool-eraser').onclick = () => setTool('eraser');
$('#btn-undo').onclick = () => { if (!undoStack.length) return;
  redoStack.push(strokes.slice()); strokes = undoStack.pop(); redraw(); queueSave(); };
$('#btn-redo').onclick = () => { if (!redoStack.length) return;
  undoStack.push(strokes.slice()); strokes = redoStack.pop(); redraw(); queueSave(); };
$('#btn-clear').onclick = () => confirmModal(
  'Clear this page? <span class="bn">এই পৃষ্ঠা মুছবে?</span>',
  'The writing on this page will be removed. The star stays.',
  'Clear মুছুন', async () => {
    undoStack.push(strokes.slice()); redoStack = [];
    strokes = []; redraw(); queueSave();
    api('clearpage', {body:{book:curBook, page:curPage}}).catch(() => {});
  });
$('#btn-say').onclick = () => say.play(say.page(curBook, curPage));
$('#btn-star').onclick = async () => {
  starOn = !starOn; updateStar();
  if (starOn && soundOn) say.play('ok-' + (1 + (curPage % 2)));
  const st = state.books[curBook];
  if (st) { st.stars = (st.stars||[]).filter(p => p !== curPage); if (starOn) st.stars.push(curPage); }
  try { const l = JSON.parse(localStorage.getItem(localKey()) || '{}');
        l.star = starOn; localStorage.setItem(localKey(), JSON.stringify(l)); } catch(e) {}
  try { await api('star', {body:{book:curBook, page:curPage, star:starOn}}); setSave('Saved ✓'); }
  catch(e) { setSave('Offline — saved on iPad'); }
};
$('#btn-zoom').onclick = () => {
  if (zoom > 1.01) { zoom = 1; pan = {x:0,y:0}; } else { zoom = Math.max(1.6, widthZoom()); pan = {x:0, y:1e6}; hint('দুই আঙুলে পাতা সরাও'); }
  layoutPage();
};
$('#btn-more').onclick = () => { const o = $('#dock').classList.toggle('open'); $('#btn-more').setAttribute('aria-expanded', o); };
$('#more').addEventListener('click', () => $('#dock').classList.remove('open'));
document.addEventListener('pointerdown', e => { if (!e.target.closest('#more,#btn-more')) $('#dock').classList.remove('open'); });
$('#btn-prev').onclick = () => { if (curPage > 1) openPage(curBook, curPage - 1); };
$('#btn-next').onclick = () => { const b = bookMeta(curBook); if (b && curPage < b.pages) openPage(curBook, curPage + 1); };
$('#btn-pages').onclick = () => openGrid(curBook);
$('#btn-home').onclick = async () => { flushSave(); renderShelf(); refreshCatalog('shelf'); };
$('#btn-grid-back').onclick = async () => { flushSave(); renderShelf(); refreshCatalog('shelf'); };
window.addEventListener('resize', () => { if (currentView === 'page') { zoom = 1; pan = {x:0,y:0}; autoZoom = true; layoutPage(); } });

/* Modal + parents / account */
function openModal(html) { $('#modal-body').innerHTML = html; $('#modal-backdrop').classList.remove('hidden'); }
function closeModal() { $('#modal-backdrop').classList.add('hidden'); }
$('#modal-backdrop').addEventListener('click', e => { if (e.target.id === 'modal-backdrop') closeModal(); });
function confirmModal(title, text, yesLabel, onYes) {
  openModal(`<h2>${title}</h2><p>${text}</p>
    <div class="modal-actions"><button id="m-no">No না</button>
    <button id="m-yes" class="danger">${yesLabel}</button></div>`);
  $('#m-no').onclick = closeModal;
  $('#m-yes').onclick = () => { closeModal(); onYes(); };
}
function pencilNote() {} // the page itself tells a finger when only the pencil is on
$('#btn-parents').onclick = () => {
  const b = curBook ? bookMeta(curBook) : null;
  openModal(`<h2>Parents <span class="bn">/ অভিভাবক</span></h2>
    <div class="account-chip">
      <div class="aname">👋 ${esc(userName || 'Family')}</div>
      <div class="aemail">${esc(userEmail || 'Old family password login')}</div>
      ${isAdmin ? '<div class="aemail">⭐ Admin — can add new books</div>' : ''}
    </div>
    <div class="parent-row"><span>Pencil only (palm rejection)<br><span class="bn">শুধু পেন্সিল — হাতের ছাপ পড়বে না</span></span>
      <button id="p-pencil" class="switch ${pencilOnly ? 'on' : ''}" aria-label="Pencil only"></button></div>
    <div class="parent-row"><span>Fullscreen<br><span class="bn">পূর্ণ পর্দা</span></span>
      <button id="p-full" class="pill">Open খুলুন</button></div>
    ${userEmail ? `<div class="parent-row"><span>Change password<br><span class="bn">পাসওয়ার্ড বদলান</span></span>
      <button id="p-changepw" class="pill">Change বদলান</button></div>` : ''}
    ${isAdmin ? `<div class="parent-row"><span>Add a new book 📚<br><span class="bn">নতুন বই যোগ করুন</span></span>
      <button id="p-addbook" class="pill primary">Add book যোগ</button></div>` : ''}
    ${b ? `<div class="parent-row"><span>Clear whole book: ${esc(b.title)}<br><span class="bn">পুরো বইয়ের লেখা ও তারা মুছুন</span></span>
      <button id="p-clearbook" class="pill">Clear মুছুন</button></div>` : ''}
    ${isAdmin && b ? `<div class="parent-row"><span>Hide this book: ${esc(b.title)}<br><span class="bn">এই বই লুকান (লেখা থাকবে)</span></span>
      <button id="p-hidebook" class="pill">Hide লুকান</button></div>` : ''}
    <div class="parent-row"><span>Log out<br><span class="bn">লগ আউট</span></span>
      <button id="p-logout" class="pill">Log out</button></div>
    <h3>Help / সাহায্য</h3>
    <ul>
      <li><b>New books appear by themselves:</b> when a book is added on the server, it shows here next time the app opens, with a NEW badge.</li>
      <li><b>Add to Home Screen:</b> in Safari tap Share ⬆️ → <b>Add to Home Screen</b>. It gets its own app icon.</li>
      <li><b>Guided Access:</b> iPad Settings → Accessibility → Guided Access ON, then triple-click the side button inside the app so the child cannot tap out. Triple-click + passcode to exit.</li>
      <li>Writing saves automatically on every page, separately for each user. ⭐ means the page is done.</li>
      <li>Zoom with the magnifier button or two fingers. Two fingers also move the page.</li>
      <li class="bn">প্রতিটি পৃষ্ঠায় লেখা নিজে থেকে সেভ হয়। শেষ হলে ⭐ চাপুন।</li>
      <li>Some voices were made with ElevenLabs (<a href="https://elevenlabs.io" target="_blank" rel="noopener">elevenlabs.io</a>). <span class="bn">কিছু কণ্ঠ ElevenLabs দিয়ে তৈরি।</span></li>
      <li><b>Videos</b> play from our YouTube channel, <a href="https://www.youtube.com/@LearnWithSaraBangla" target="_blank" rel="noopener">Learn with Sara</a>, so they need the internet. YouTube may show an advertisement, and tapping its name opens YouTube. Stay near your child, or turn on Guided Access. <span class="bn">ভিডিওগুলো আমাদের YouTube channel থেকে চলে, তাই ইন্টারনেট লাগে। YouTube বিজ্ঞাপন দেখাতে পারে, আর YouTube লেখায় চাপ দিলে YouTube খুলে যায়। শিশুর কাছে থাকুন, অথবা Guided Access চালু রাখুন।</span></li>
      <li>The songs were made with Google Gemini and their pictures with ChatGPT. <span class="bn">গানগুলো Google Gemini আর গানের ছবি ChatGPT দিয়ে তৈরি।</span></li>
    </ul>
    <div class="modal-actions"><button id="m-close" class="primary">Close বন্ধ করুন</button></div>`);
  $('#m-close').onclick = closeModal;
  $('#p-pencil').onclick = async e => {
    pencilOnly = !pencilOnly;
    e.currentTarget.classList.toggle('on', pencilOnly);
    pencilNote();
    api('settings', {body:{pencilOnly}}).catch(() => {});
  };
  $('#p-full').onclick = () => {
    const el = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
  };
  const cp = $('#p-changepw');
  if (cp) cp.onclick = () => {
    openModal(`<h2>Change password <span class="bn">/ পাসওয়ার্ড বদলান</span></h2>
      <p class="err hidden" id="cp-err"></p><p class="ok hidden" id="cp-ok"></p>
      <label>Current password / <span class="bn">এখনকার পাসওয়ার্ড</span>
        <input id="cp-cur" type="password" autocomplete="current-password"></label>
      <label>New password / <span class="bn">নতুন পাসওয়ার্ড</span>
        <input id="cp-new" type="password" autocomplete="new-password"></label>
      <label>New password again / <span class="bn">আবার নতুন পাসওয়ার্ড</span>
        <input id="cp-new2" type="password" autocomplete="new-password"></label>
      <div class="modal-actions"><button id="cp-cancel">Cancel বাতিল</button>
      <button id="cp-save" class="primary">Save সেভ করুন</button></div>`);
    $('#cp-cancel').onclick = closeModal;
    $('#cp-save').onclick = async () => {
      const err = $('#cp-err'), ok = $('#cp-ok');
      err.classList.add('hidden'); ok.classList.add('hidden');
      const cur = $('#cp-cur').value, nw = $('#cp-new').value, nw2 = $('#cp-new2').value;
      if (nw.length < 6) { err.textContent = 'New password must be at least 6 characters.'; err.classList.remove('hidden'); return; }
      if (nw !== nw2) { err.textContent = 'New passwords do not match. / পাসওয়ার্ড মিলছে না'; err.classList.remove('hidden'); return; }
      try {
        await api('changepassword', {body:{current:cur, new:nw}});
        ok.textContent = '✅ Password changed. / পাসওয়ার্ড বদলে গেছে';
        ok.classList.remove('hidden');
      } catch(e) {
        err.textContent = e.message === 'wrong_current'
          ? 'Current password is not correct. / এখনকার পাসওয়ার্ড ঠিক নয়'
          : 'Something went wrong. Please try again.';
        err.classList.remove('hidden');
      }
    };
  };
  const ab = $('#p-addbook');
  if (ab) ab.onclick = () => {
    openModal(`<h2>Add a new book 📚 <span class="bn">/ নতুন বই</span></h2>
      <p>Choose the page pictures in order (001, 002, 003…). They will appear
      on the bookshelf for every user right away.</p>
      <p class="err hidden" id="ab-err"></p><p class="ok hidden" id="ab-ok"></p>
      <label>Book name (English) <input id="ab-title" type="text" maxlength="160" placeholder="e.g. Nature and Weather"></label>
      <label>Book name (Bengali) <span class="bn">বইয়ের নাম</span> <input id="ab-bn" type="text" maxlength="160" placeholder="প্রকৃতি ও আবহাওয়া"></label>
      <label>Cover colour <input id="ab-color" type="color" value="#26a69a"></label>
      <label>Page pictures / <span class="bn">পৃষ্ঠার ছবি</span>
        <input id="ab-files" type="file" accept="image/webp,image/png,image/jpeg" multiple></label>
      <div class="modal-actions"><button id="ab-cancel">Cancel বাতিল</button>
      <button id="ab-save" class="primary">Add book যোগ করুন</button></div>`);
    $('#ab-cancel').onclick = closeModal;
    $('#ab-save').onclick = async () => {
      const err = $('#ab-err'), ok = $('#ab-ok'), btn = $('#ab-save');
      err.classList.add('hidden'); ok.classList.add('hidden');
      const title = $('#ab-title').value.trim();
      const files = $('#ab-files').files;
      if (!title) { err.textContent = 'Please write the book name.'; err.classList.remove('hidden'); return; }
      if (!files.length) { err.textContent = 'Please choose page pictures.'; err.classList.remove('hidden'); return; }
      const fd = new FormData();
      fd.append('csrf', csrf);
      fd.append('title', title);
      fd.append('bn', $('#ab-bn').value.trim());
      fd.append('color', $('#ab-color').value);
      [...files].forEach(f => fd.append('pages[]', f));
      btn.disabled = true; btn.textContent = 'Adding… যোগ হচ্ছে';
      try {
        const res = await api('addbook', {form: fd});
        ok.textContent = `✅ Book added: ${res.book.title} (${res.book.pages} pages). It is on the bookshelf now.`;
        ok.classList.remove('hidden');
        catalogEtag = null;
        await refreshCatalog('addbook');
      } catch(e) {
        err.textContent = 'Could not add the book (' + e.message + '). Please try again.';
        err.classList.remove('hidden');
      }
      btn.disabled = false; btn.textContent = 'Add book যোগ করুন';
    };
  };
  const hb = $('#p-hidebook');
  if (hb) hb.onclick = () => confirmModal(
    `Hide this book? <span class="bn">বই লুকাবেন?</span>`,
    `<b>${esc(b.title)}</b> will disappear from the bookshelf for everyone. Writing and stars are kept and the book can be restored later.`,
    'Hide লুকান', async () => {
      await api('removebook', {body:{book:curBook}}).catch(() => {});
      catalogEtag = null;
      await refreshCatalog('hidebook');
      renderShelf();
    });
  const cb = $('#p-clearbook');
  if (cb) cb.onclick = () => confirmModal(
    `Clear whole book? <span class="bn">পুরো বই মুছবে?</span>`,
    `All your writing and stars in <b>${esc(b.title)}</b> will be removed. This cannot be undone.`,
    'Clear all সব মুছুন', async () => {
      await api('clearbook', {body:{book:curBook}}).catch(() => {});
      const st = state.books[curBook]; if (st) { st.stars = []; st.drawn = []; }
      strokes = []; starOn = false; updateStar(); redraw();
      Object.keys(localStorage).filter(k => k.startsWith(`sara:u${userId}:${curBook}:`))
        .forEach(k => localStorage.removeItem(k));
    });
  $('#p-logout').onclick = async () => {
    await api('logout', {body:{}}).catch(() => {});
    location.reload();
  };
};

/* Init: always fresh catalog from server on open. */
(async function init() {
  buildToolbar();
  pencilNote();
  try { // show the last known shelf at once, then update it from the server
    const c = JSON.parse(localStorage.getItem(`sara:catalog:u${userId}`) || 'null');
    if (c && c.catalog) { books = c.catalog; state = {books: c.books || {}, settings: c.settings || {}};
      if (state.settings.pencilOnly !== undefined) pencilOnly = String(state.settings.pencilOnly) === '1'; pencilNote(); }
  } catch(e) {}
  renderShelf();
  await refreshCatalog('init');
})();

/* Refresh icon: clear cache, fetch fresh from server */
const refreshBtn = document.getElementById('btn-refresh');
if (refreshBtn) refreshBtn.onclick = async () => {
  refreshBtn.classList.add('spin'); setSave('Refreshing…');
  try { // keep downloaded page images: they carry their own version
    if ('caches' in window) { const ks = await caches.keys(); await Promise.all(ks.filter(k => !k.startsWith('sara-pages')).map(k => caches.delete(k))); }
    if ('serviceWorker' in navigator) { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.update())); }
  } catch(e) {}
  catalogEtag = null; catalogSig = '';
  await refreshCatalog('manual');
  if (curBook && currentView === 'page') openPage(curBook, curPage);
  refreshBtn.classList.remove('spin'); setSave('Fresh ✓');
};

function practiceBg(id){
  const c=document.createElement('canvas'); c.width=900; c.height=1273; const x=c.getContext('2d');
  x.fillStyle='#fffdf4'; x.fillRect(0,0,900,1273);
  for(let i=0;i<7000;i++){ x.fillStyle=`rgba(180,160,120,${Math.random()*0.06})`; x.fillRect(Math.random()*900,Math.random()*1273,1.5,1.5); }
  if(id==='practice-blank') return c.toDataURL('image/png'); // fully blank
  x.fillStyle='rgba(100,116,139,.85)'; x.font='28px sans-serif'; x.fillText('Practice · '+new Date().toLocaleDateString('en-IN'),620,45);
  x.strokeStyle='rgba(239,68,68,.5)'; x.lineWidth=3; x.beginPath(); x.moveTo(90,0); x.lineTo(90,1273); x.stroke();
  if(id==='practice-fourline'){
    for(let y=140;y<1180;y+=140){
      // 2 thick lines, 2 thin lines between them
      x.setLineDash([]); x.strokeStyle='rgba(37,99,235,.85)'; x.lineWidth=4;
      x.beginPath(); x.moveTo(0,y); x.lineTo(900,y); x.stroke();
      x.beginPath(); x.moveTo(0,y+100); x.lineTo(900,y+100); x.stroke();
      x.strokeStyle='rgba(147,197,253,.9)'; x.lineWidth=2;
      [33,66].forEach(o=>{ x.beginPath(); x.moveTo(0,y+o); x.lineTo(900,y+o); x.stroke(); });
    }
  } else if(id==='practice-bengali'){
    x.strokeStyle='rgba(22,163,74,.75)'; x.lineWidth=3;
    for(let y=160;y<1220;y+=110){ x.beginPath(); x.moveTo(0,y); x.lineTo(900,y); x.stroke(); }
  }
  return c.toDataURL('image/png');
}
/* Writing sound: soft pencil scratch while drawing */
let soundOn = localStorage.getItem('sara:sound') !== '0', audioCtx=null, noiseGain=null;
function startSound(){ if(!soundOn) return; try{
  if(!audioCtx){ audioCtx=new (window.AudioContext||window.webkitAudioContext)();
    const len=audioCtx.sampleRate; const buf=audioCtx.createBuffer(1,len,audioCtx.sampleRate); const d=buf.getChannelData(0);
    for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*0.35;
    const src=audioCtx.createBufferSource(); src.buffer=buf; src.loop=true;
    const f=audioCtx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=2800;
    noiseGain=audioCtx.createGain(); noiseGain.gain.value=0;
    src.connect(f).connect(noiseGain).connect(audioCtx.destination); src.start();
  }
  audioCtx.resume(); noiseGain.gain.setTargetAtTime(0.05,audioCtx.currentTime,0.03);
}catch(e){} }
function stopSound(){ if(noiseGain&&audioCtx) noiseGain.gain.setTargetAtTime(0,audioCtx.currentTime,0.03); }
let lastSoundPos=null;
canvas.addEventListener('pointermove',e=>{ if(!drawing||e.pointerId!==drawing.id){stopSound();return;} const d=lastSoundPos?Math.hypot(e.clientX-lastSoundPos.x,e.clientY-lastSoundPos.y):0; lastSoundPos={x:e.clientX,y:e.clientY}; if(d>1.5){ startSound(); if(noiseGain&&audioCtx) noiseGain.gain.setTargetAtTime(Math.min(0.09,0.02+d*0.004),audioCtx.currentTime,0.02);} else stopSound(); });
canvas.addEventListener('pointerdown',e=>{ lastSoundPos={x:e.clientX,y:e.clientY}; });
['pointerup','pointercancel','lostpointercapture'].forEach(ev=>canvas.addEventListener(ev,stopSound));
const soundBtn=document.getElementById('btn-sound');
function soundLabel(){ if(soundBtn) { soundBtn.classList.toggle('off',!soundOn); soundBtn.setAttribute('aria-pressed',soundOn); } }
if(soundBtn) soundBtn.onclick=()=>{ soundOn=!soundOn; localStorage.setItem('sara:sound',soundOn?'1':'0'); soundLabel(); if(!soundOn){ stopSound(); say.stop(); } };
soundLabel();

/* Save page as photo */
const photoBtn=document.getElementById('btn-photo');
if(photoBtn) photoBtn.onclick=async ()=>{
  // Screenshot flash + shutter sound + thumbnail pop
  let flash=document.getElementById('shot-flash');
  if(!flash){ flash=document.createElement('div'); flash.id='shot-flash'; document.body.appendChild(flash); }
  flash.classList.add('on'); setTimeout(()=>flash.classList.remove('on'),90);
  try{ const ac=audioCtx||new (window.AudioContext||window.webkitAudioContext)(); audioCtx=ac;
    [0,0.09].forEach((t,i)=>{ const o=ac.createOscillator(),g=ac.createGain(); o.type='square'; o.frequency.value=i?1800:2400;
      g.gain.setValueAtTime(0.12,ac.currentTime+t); g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+t+0.05);
      o.connect(g).connect(ac.destination); o.start(ac.currentTime+t); o.stop(ac.currentTime+t+0.06); });
  }catch(e){}
  await new Promise(r=>setTimeout(r,380));
  const out=document.createElement('canvas'); out.width=canvas.width; out.height=canvas.height;
  const o=out.getContext('2d'); const img=document.getElementById('page-img');
  o.fillStyle='#fff'; o.fillRect(0,0,out.width,out.height);
  try{o.drawImage(img,0,0,out.width,out.height);}catch(e){}
  o.drawImage(canvas,0,0);
  const name=`sara-${curBook}-page${curPage}.png`;
  out.toBlob(async blob=>{
    let thumb=document.getElementById('shot-thumb');
    if(!thumb){ thumb=document.createElement('img'); thumb.id='shot-thumb'; document.body.appendChild(thumb); }
    thumb.src=URL.createObjectURL(blob); thumb.classList.add('on');
    setTimeout(()=>thumb.classList.remove('on'),2600);
    const file=new File([blob],name,{type:'image/png'});
    if(navigator.canShare && navigator.canShare({files:[file]})){
      try{ await navigator.share({files:[file],title:'Sara practice'}); setSave('Photo shared 📸'); return; }catch(e){ if(e.name==='AbortError') return; }
    }
    const url=URL.createObjectURL(blob);
    const w=window.open(url,'_blank');
    if(!w){ const a=document.createElement('a'); a.download=name; a.href=url; a.click(); }
    setSave('Long-press photo → Save 📸');
  },'image/png');
};
/* Daily star reward */
(function(){
  const today=new Date().toDateString(); const key='sara:daily:'+today;
  const orig=queueSave;
  window.addEventListener('load',()=>{
    if(localStorage.getItem(key)) return;
    setTimeout(()=>{ if(strokes && strokes.length){ localStorage.setItem(key,'1'); setSave('⭐ Daily star!'); } },4000);
  });
})();


/* Drawing colouring: sample left, colour right, 50+50+50 */
const DRAW={
 basic:"🍎🍌🍊🍇🍓🥭🍍🥕🍅🌽🌻🌷🌹🌼🍀🌳☀️🌙⭐☁️🌈🐶🐱🐰🐥🦋🐠🐢🏠🚗🚌🚲✈️⚽🎈🎁🍦🍰🥛🍞🥚🧸👑🎩👗👟☂️🔑📚✏️".match(/./gu),
 medium:"🦁🐯🐘🦒🦓🐵🦊🐼🐨🐸🦉🦅🦆🐴🐮🐷🐑🐐🦌🦜🐙🦀🐬🐳🦈🌴🌵🍄🌺🌸🍋🍐🍑🍒🥝🥑🍆🥦🧅🧄🥔🍕🍔🌮🍩🍪🎂🎸🎺🥁".match(/./gu),
 advanced:"🦄🐲🦖🦕🐉🦚🦩🦢🦤🦥🦦🦨🦡🦫🦔🦇🐺🦝🦙🦘🐆🐅🦏🦛🐊🦭🦈🐋🦑🦐🦞🦀🐚🪸🌋🏰🎡🎢🚀🛸🚁⛵🚢🎠🎪🎭🎨🩰🎻🪁".match(/./gu)
};
let drawLevel='basic', drawIdx=0, drawStrokes=[], drawCurrent=null, drawColor='#e53935', drawBrush=26;
function openDrawing(){ show('draw'); $('#app-title').textContent='Drawing Colouring'; $('#app-subtitle').textContent='ছবি রঙ করো';
  const lv=$('#draw-levels'); lv.innerHTML='';
  [['basic','⭐ Basic 97'],['medium','⭐⭐ Medium 97'],['advanced','⭐⭐⭐ Advanced 97']].forEach(([k,label])=>{
    const b=document.createElement('button'); b.className='pill'+(k===drawLevel?' primary':''); b.textContent=label;
    b.onclick=()=>{drawLevel=k; openDrawing();}; lv.appendChild(b);
  });
  const g=$('#draw-grid'); g.innerHTML=''; $('#draw-stage').classList.add('hidden'); $('#draw-tools').classList.add('hidden'); g.classList.remove('hidden');
  Array.from({length:97}).forEach((_,i)=>{ const em='';
    const b=document.createElement('button'); b.className='draw-card'; b.innerHTML=`<img src="${drawImg(i,'color')}" style="width:100%;height:110px;object-fit:contain">`; b.onclick=()=>openDrawImage(i); g.appendChild(b);
  });
}
function openDrawImage(i){ drawIdx=i; const em=DRAW[drawLevel][i];
  $('#draw-grid').classList.add('hidden'); $('#draw-stage').classList.remove('hidden'); $('#draw-tools').classList.remove('hidden');
  const simple=drawLevel!=='advanced';
  $('#draw-sample').innerHTML=`<img src="${drawImg(drawIdx,'color')}">`; $('#draw-guide').innerHTML=`<img src="${drawImg(drawIdx,'outline')}">`;
  $('#draw-guide').classList.toggle('basic-fill',false);
  if(drawLevel==='basic'){
    const saved=JSON.parse(localStorage.getItem(`sara:fill:${drawIdx}`)||'{}');
    $('#draw-guide').querySelectorAll('svg *').forEach((el,i)=>{
      if(saved[i]) el.setAttribute('fill',saved[i]);
      el.addEventListener('pointerdown',e=>{ e.stopPropagation(); el.setAttribute('fill',drawColor); saved[i]=drawColor; localStorage.setItem(`sara:fill:${drawIdx}`,JSON.stringify(saved)); });
    });
  }
  $('#draw-sample').classList.remove('singular'); $('#draw-guide').classList.remove('outline');
  const cv=$('#draw-canvas'), wrap=$('#draw-wrap');
  cv.width=wrap.clientWidth*2; cv.height=wrap.clientHeight*2;
  drawStrokes=JSON.parse(localStorage.getItem(`sara:draw:${drawLevel}:${i}`)||'[]'); redrawDraw();
  const t=$('#draw-tools'); t.innerHTML='';
  [...COLORS,'#ffffff','#000000','#795548','#ff9800','#cddc39','#009688','#673ab7','#ff4081'].forEach(c=>{ const b=document.createElement('button'); b.className='swatch'; b.style.background=c; b.onclick=()=>drawColor=c; t.appendChild(b); });
  const wheel=document.createElement('input'); wheel.type='color'; wheel.value=drawColor; wheel.title='Colour wheel'; wheel.oninput=()=>drawColor=wheel.value; t.appendChild(wheel);
  const helper=document.createElement('button'); helper.className='pill'; helper.textContent='🎯 Helper: tap sample colour';
  helper.onclick=()=>{ helper.textContent='🎯 Now tap any colour on left image'; $('#draw-sample').onclick=e=>{
    const img=$('#draw-sample').querySelector('img');
    if(img){ const r=img.getBoundingClientRect(), cv=document.createElement('canvas'); cv.width=img.naturalWidth; cv.height=img.naturalHeight;
      const x=cv.getContext('2d'); x.drawImage(img,0,0); const px=x.getImageData(Math.floor((e.clientX-r.left)/r.width*cv.width),Math.floor((e.clientY-r.top)/r.height*cv.height),1,1).data;
      drawColor='#'+[px[0],px[1],px[2]].map(v=>v.toString(16).padStart(2,'0')).join(''); wheel.value=drawColor; helper.textContent='🎯 Colour selected '+drawColor; return; }
    const svg=$('#draw-sample').querySelector('svg'); if(svg){ const el=document.elementFromPoint(e.clientX,e.clientY); const f=el&&el.getAttribute&&el.getAttribute('fill'); if(f&&f.startsWith('#')){drawColor=f; wheel.value=f; helper.textContent='🎯 Colour selected '+f; return;} }
    helper.textContent='🎯 Helper: tap sample colour'; }; };
  t.appendChild(helper);
  const undo=document.createElement('button'); undo.className='pill'; undo.textContent='↩️ Undo';
  undo.onclick=()=>{ drawStrokes.pop(); saveDraw(); redrawDraw(); }; t.appendChild(undo);
  if(drawLevel==='advanced'){
    [16,26,40].forEach(sz=>{ const b=document.createElement('button'); b.className='pill'; b.textContent='💧 '+sz; b.onclick=()=>drawBrush=sz; t.appendChild(b); });
    const ph=document.createElement('button'); ph.className='pill primary'; ph.textContent='📸 Share Painting';
    ph.onclick=()=>{ const cv=$('#draw-canvas'),out=document.createElement('canvas'); out.width=cv.width; out.height=cv.height;
      const o=out.getContext('2d'); o.fillStyle='#fffdf4'; o.fillRect(0,0,out.width,out.height);
      o.font=`${out.height*0.62}px SaraFour,serif`; o.textAlign='center'; o.globalAlpha=0.16; o.fillText(DRAW[drawLevel][drawIdx],out.width/2,out.height*0.72); o.globalAlpha=1; o.drawImage(cv,0,0);
      out.toBlob(async blob=>{ const file=new File([blob],'sara-painting.png',{type:'image/png'});
        if(navigator.canShare&&navigator.canShare({files:[file]})){ try{await navigator.share({files:[file],title:'Sara Painting'});return;}catch(e){} }
        const a=document.createElement('a'); a.download='sara-painting.png'; a.href=URL.createObjectURL(blob); a.click(); }); };
    t.appendChild(ph);
  }
  const clear=document.createElement('button'); clear.className='pill'; clear.textContent='🗑️ Clear'; clear.onclick=()=>{drawStrokes=[]; saveDraw(); redrawDraw(); localStorage.removeItem(`sara:fill:${drawIdx}`); if(drawLevel==='basic') openDrawImage(drawIdx);}; t.appendChild(clear);
  const back=document.createElement('button'); back.className='pill primary'; back.textContent='⬅ All images'; back.onclick=openDrawing; t.appendChild(back);
}
function redrawDraw(){ const cv=$('#draw-canvas'),x=cv.getContext('2d'); x.clearRect(0,0,cv.width,cv.height);
  drawStrokes.forEach(st=>{ if(st.tool==='fill'){ floodFill(st.points[0],st.color); return; } const wc=st.tool==='watercolor';
    x.globalCompositeOperation=wc?'multiply':'source-over'; x.globalAlpha=wc?0.20:1;
    x.shadowColor=wc?st.color:'transparent'; x.shadowBlur=wc?18:0;
    x.strokeStyle=st.color; x.lineWidth=st.width; x.lineCap='round'; x.lineJoin='round'; x.beginPath();
    st.points.forEach((p,i)=> i?x.lineTo(p[0]*cv.width,p[1]*cv.height):x.moveTo(p[0]*cv.width,p[1]*cv.height)); x.stroke(); x.globalAlpha=1; x.shadowBlur=0; x.globalCompositeOperation='source-over'; }); }
function saveDraw(){ localStorage.setItem(`sara:draw:${drawLevel}:${drawIdx}`,JSON.stringify(drawStrokes)); }
(function(){ const cv=document.getElementById('draw-canvas'); if(!cv) return;
  cv.addEventListener('pointerdown',e=>{ if(pencilOnly && e.pointerType!=='pen') return; e.preventDefault();
    if(drawLevel==='basic'){ floodFill(e); return; }
    const r=cv.getBoundingClientRect(); drawCurrent={color:drawColor,tool:drawLevel==='advanced'?'watercolor':'pen',width:drawLevel==='advanced'?drawBrush*2:14,points:[[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]]};
    drawStrokes.push(drawCurrent); redrawDraw(); });
  cv.addEventListener('pointermove',e=>{ if(!drawCurrent) return; const r=cv.getBoundingClientRect();
    drawCurrent.points.push([(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]); redrawDraw(); });
  ['pointerup','pointercancel'].forEach(ev=>cv.addEventListener(ev,()=>{ if(drawCurrent){drawCurrent=null; saveDraw();} }));
  document.getElementById('draw-back').onclick=()=>{ refreshCatalog('shelf'); renderShelf(); };
})();
/* Maximize practice full screen */
/* Full screen: only the page. The round button (or Escape) brings the tools back. */
function setMax(on){ document.body.classList.toggle('max',on); zoom=1; pan={x:0,y:0}; autoZoom=true; setTimeout(layoutPage,60); setTimeout(layoutPage,350); }
$('#btn-max').onclick=()=>{ setMax(true); const r=document.documentElement.requestFullscreen; if(r) r.call(document.documentElement).catch(()=>{}); };
$('#btn-exitmax').onclick=()=>{ setMax(false); if(document.fullscreenElement) document.exitFullscreen().catch(()=>{}); };
document.addEventListener('fullscreenchange',()=>{ if(!document.fullscreenElement&&document.body.classList.contains('max')) setMax(false); });

/* Real black-outline colouring shapes: left singular colour, right outline */
function shapeSVG(i,colored,colorCount){
  const cols=['#ef4444','#f59e0b','#22c55e','#3b82f6','#a855f7','#ec4899','#f97316','#14b8a6'];
  const fill=colored?cols[i%cols.length]:'#ffffff', stroke='#111', sw=7;
  const face=`<circle cx="82" cy="92" r="7" fill="#111"/><circle cx="118" cy="92" r="7" fill="#111"/><path d="M82 118 Q100 136 118 118" fill="none" stroke="#111" stroke-width="6" stroke-linecap="round"/>`;
  const type=i%10; let body='';
  if(type===0){ // flower like sample
    let petals=''; for(let k=0;k<8;k++){ const a=k*Math.PI/4; petals+=`<ellipse cx="${100+Math.cos(a)*52}" cy="${92+Math.sin(a)*52}" rx="34" ry="24" transform="rotate(${k*45} ${100+Math.cos(a)*52} ${92+Math.sin(a)*52})" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`; }
    body=petals+`<circle cx="100" cy="92" r="42" fill="${colored?'#fde68a':'#fff'}" stroke="${stroke}" stroke-width="${sw}"/>${face}<path d="M100 134 Q96 172 88 198" fill="none" stroke="${stroke}" stroke-width="${sw}"/><path d="M94 172 Q58 146 34 168 Q58 196 94 184Z" fill="${colored?'#22c55e':'#fff'}" stroke="${stroke}" stroke-width="${sw}"/><path d="M96 182 Q132 154 162 176 Q138 204 96 192Z" fill="${colored?'#22c55e':'#fff'}" stroke="${stroke}" stroke-width="${sw}"/>`;
  } else if(type===1) body=`<circle cx="100" cy="100" r="72" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>${face}`;
  else if(type===2) body=`<path d="M100 178 C30 120 38 48 76 48 C94 48 100 64 100 72 C100 64 106 48 124 48 C162 48 170 120 100 178Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>${face}`;
  else if(type===3) body=`<path d="M100 24 L124 78 L182 82 L136 118 L152 176 L100 142 L48 176 L64 118 L18 82 L76 78Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>${face}`;
  else if(type===4) body=`<path d="M34 104 L100 40 L166 104 V176 H34Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/><rect x="82" y="124" width="36" height="52" fill="#fff" stroke="${stroke}" stroke-width="${sw}"/>`;
  else if(type===5) body=`<ellipse cx="100" cy="112" rx="76" ry="52" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/><circle cx="58" cy="62" r="28" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/><path d="M42 44 L34 18 L62 34M72 42 L84 16 L92 44" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>${face}`;
  else if(type===6) body=`<path d="M28 112 Q76 52 138 84 L178 52 Q174 112 178 164 L138 128 Q76 164 28 112Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/><circle cx="66" cy="102" r="7" fill="#111"/>`;
  else if(type===7) body=`<path d="M100 34 C150 34 168 82 142 118 C162 150 132 182 100 166 C68 182 38 150 58 118 C32 82 50 34 100 34Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/><path d="M100 34 Q104 16 124 12" fill="none" stroke="${stroke}" stroke-width="${sw}"/>${face}`;
  else if(type===8) body=`<rect x="36" y="62" width="128" height="76" rx="18" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/><path d="M58 62 L78 30 H126 L146 62" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/><circle cx="64" cy="144" r="18" fill="#fff" stroke="${stroke}" stroke-width="${sw}"/><circle cx="138" cy="144" r="18" fill="#fff" stroke="${stroke}" stroke-width="${sw}"/>`;
  else body=`<path d="M100 24 C140 58 150 104 128 150 H72 C50 104 60 58 100 24Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/><path d="M72 150 L52 184 L84 168M128 150 L148 184 L116 168" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/><circle cx="100" cy="92" r="24" fill="#fff" stroke="${stroke}" stroke-width="${sw}"/>`;
  if(colored && colorCount>1){ let n=0; const pal=['#ef4444','#f59e0b','#22c55e','#3b82f6','#a855f7','#ec4899','#f97316','#14b8a6','#eab308','#06b6d4'];
    body=body.replace(/fill="[^"]*"/g,m=> m.includes('#111')?m:`fill="${pal[(n++)%colorCount]}"`); }
  return `<svg viewBox="0 0 200 210" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
}


function drawImg(i,kind){ return i<26?`assets/draw/az-${i+1}-${kind}.webp?v=36`:i<77?`assets/draw/bn-${i-25}-${kind}.webp?v=36`:i<87?`assets/draw/num-${i-76}-${kind}.webp?v=36`:`assets/draw/bnum-${i-86}-${kind}.webp?v=36`; }

function floodFill(e,replay){
  const cv=$('#draw-canvas'), x=cv.getContext('2d'), r=cv.getBoundingClientRect();
  const sx=replay?Math.floor(e[0]*cv.width):Math.floor((e.clientX-r.left)/r.width*cv.width), sy=replay?Math.floor(e[1]*cv.height):Math.floor((e.clientY-r.top)/r.height*cv.height);
  const img=x.getImageData(0,0,cv.width,cv.height), d=img.data;
  const guide=$('#draw-guide img'); let barrier=null;
  if(guide&&guide.naturalWidth){ const bc=document.createElement('canvas'); bc.width=cv.width; bc.height=cv.height;
    const scale=Math.min(cv.width/guide.naturalWidth,cv.height/guide.naturalHeight), gw=guide.naturalWidth*scale, gh=guide.naturalHeight*scale;
    const bx=bc.getContext('2d'); for(let dx=-4;dx<=4;dx+=2)for(let dy=-4;dy<=4;dy+=2)bx.drawImage(guide,(cv.width-gw)/2+dx,(cv.height-gh)/2+dy,gw,gh); barrier=bc.getContext('2d').getImageData(0,0,cv.width,cv.height).data; }
  const hex=(replay||drawColor).replace('#',''), tr=parseInt(hex.slice(0,2),16), tg=parseInt(hex.slice(2,4),16), tb=parseInt(hex.slice(4,6),16);
  const stack=[[sx,sy]], seen=new Set();
  while(stack.length){ const [px,py]=stack.pop(), key=py*cv.width+px;
    if(px<0||py<0||px>=cv.width||py>=cv.height||seen.has(key)) continue; seen.add(key);
    const o=key*4; if(d[o+3]>40) continue; if(barrier && barrier[o]<90 && barrier[o+1]<90 && barrier[o+2]<90) continue;
    d[o]=tr; d[o+1]=tg; d[o+2]=tb; d[o+3]=255;
    stack.push([px+1,py],[px-1,py],[px,py+1],[px,py-1]);
    if(seen.size>400000) break;
  }
  x.putImageData(img,0,0);
  if(!replay){drawStrokes.push({color:drawColor,tool:'fill',width:1,points:[[sx/cv.width,sy/cv.height]]}); saveDraw();}
}
