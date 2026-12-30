/* Sara's videos. The films stay on YouTube and play here in YouTube's own player, so they use no space on our server.
   To add one: put its YouTube id in G below and a 640x360 picture in assets/photos/video-<name>.webp. */
(() => {
  const G = [
    ['গান গাও', 'Songs', [['song-bn', 'II8CIlB6Tq8', 'স্বরবর্ণের গান', 'Bengali vowel song', '1:28'],
      ['song-k1', 'GZ5OTj5Vpqg', 'ক খ গ ঘ ঙ', 'ব্যঞ্জনবর্ণের গান ১', '1:07'], ['song-k2', 'Op9yVoVhG1s', 'ট ঠ ড ঢ ণ', 'ব্যঞ্জনবর্ণের গান ২', '1:17'], ['song-k3', 'E3UNtNeEHMI', 'প ফ ব ভ ম', 'ব্যঞ্জনবর্ণের গান ৩', '1:22'], ['song-k4', 'v7LQb9Plyec', 'ড় ঢ় য় ৎ', 'ব্যঞ্জনবর্ণের গান ৪', '1:16'],
      ['song-az', 'A0CvVfwkW5I', 'ABC Song', 'ABC গান', '2:03'], ['song-num', 'xD8qqX9-aSA', 'সংখ্যার গান', '১ থেকে ১০', '1:17'], ['song-manners', 'tXcA3mAJNyk', 'ভালো অভ্যাসের গান', 'Good manners song', '1:33']]],
    ['অক্ষর শেখো', 'Letters', [['bn', 'HwINlEGQ1tw', 'স্বরবর্ণ শেখা', 'অ আ ই ঈ', '1:53'], ['az', 'j86nm9L9BfI', 'Learn ABC', 'A থেকে Z', '3:01']]],
    ['সংখ্যা, রং আর প্রাণী', 'Numbers, colours, animals', [['num', 'zR4Z9-My8X4', 'সংখ্যা শেখা', '1 to 10', '1:37'], ['col', 'Fj9dbpt5da0', 'রং আর আকার', 'Colours and shapes', '1:37'], ['ani', 'FmQvxZ8CCwY', 'প্রাণী আর ফল', 'Animals and fruits', '2:48']]],
  ];
  const ALL = G.flatMap(g => g[2]), base = document.currentScript.src.replace(/videos\.js.*$/, 'photos/'), V = '?v=1';
  const icon = p => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`, PLAY = 'M8 5l11 7-11 7z', AGAIN = 'M20 11a8 8 0 1 0-2 6M20 5v6h-6';
  const pic = k => `${base}video-${k}.webp${V}`;
  const card = ([k, , t, s, d]) => `<button class="v-card" data-k="${k}"><span class="v-pic"><img src="${pic(k)}" alt="" draggable="false"><i>${icon(PLAY)}</i><em>${d}</em></span><b>${t}</b><small>${s}</small></button>`;
  const box = document.createElement('div'); box.id = 'videos'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'সারার ভিডিও / Videos');
  box.innerHTML = `<div class="v-top"><button class="v-back"></button><div class="v-name"></div><span class="v-gap"></span></div>
    <div class="v-list">${G.map(([t, e, l]) => `<section><h2>${t} <span>/ ${e}</span></h2><div class="v-row">${l.map(card).join('')}</div></section>`).join('')}</div>
    <div class="v-watch"><div class="v-main"><div class="v-screen"></div></div><div class="v-more">${ALL.map(card).join('')}</div></div>`;
  document.body.append(box);
  const $ = q => box.querySelector(q), screen = $('.v-screen');
  let now = null, back = null, player = null, turn = 0;
  function empty() { turn++; try { player?.destroy(); } catch (e) {} player = null; screen.innerHTML = ''; }
  // YouTube's script tells us when a film ends or cannot play. It loads only when a film is opened; without it films still play.
  let api = null;
  const ready = () => api ||= new Promise((ok, no) => {
    if (window.YT?.Player) return ok();
    const old = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { old?.(); ok(); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { api = null; s.remove(); no(); }; document.head.append(s);
  });
  function note(html, k) { empty(); screen.innerHTML = `<div class="v-note" style="--p:url('${pic(k)}')">${html}</div>`; }
  function bad(k) {
    note(`<p role="alert">ভিডিও চলছে না। ইন্টারনেট দেখে আবার চেষ্টা করো।<br>The video cannot play. Check the internet and try again.</p><div><button class="v-again">${icon(AGAIN)}<span>আবার চেষ্টা করো</span></button></div>`, k);
    $('.v-again').onclick = () => watch(k);
  }
  function ended(k) { // our own ending, so the child goes on to one of Sara's films
    const n = ALL[(ALL.findIndex(v => v[0] === k) + 1) % ALL.length];
    note(`<div><button class="v-again">${icon(AGAIN)}<span>আবার দেখো</span></button><button class="v-next"><img src="${pic(n[0])}" alt="" draggable="false"><span>পরেরটা: ${n[2]}</span></button></div>`, k);
    $('.v-again').onclick = () => watch(k); $('.v-next').onclick = () => watch(n[0]);
  }
  function watch(k) { // called from a tap, so the sound may start at once where the browser allows it
    const v = ALL.find(x => x[0] === k); now = k; empty(); const mine = turn;
    box.classList.add('watching'); $('.v-name').textContent = v[2]; $('.v-back').innerHTML = icon('M15 5l-7 7 7 7'); $('.v-back').setAttribute('aria-label', 'All videos / সব ভিডিও');
    box.querySelectorAll('.v-more .v-card').forEach(c => { const me = c.dataset.k === k; c.classList.toggle('me', me); if (me) { c.setAttribute('aria-current', 'true'); const m = $('.v-more'); m.scrollTo({top: c.offsetTop - m.offsetTop - 8, left: c.offsetLeft - m.offsetLeft - 8}); } else c.removeAttribute('aria-current'); });
    if (!navigator.onLine) return bad(k);
    const f = document.createElement('iframe'); f.title = v[2]; f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin'; // YouTube refuses to play when it cannot see which site it is on
    f.src = `https://www.youtube-nocookie.com/embed/${v[1]}?autoplay=1&playsinline=1&rel=0&iv_load_policy=3&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
    screen.append(f);
    ready().then(() => { if (mine !== turn) return; player = new YT.Player(f, {events: {onStateChange: e => { if (mine === turn && e.data === 0) ended(k); }, onError: () => { if (mine === turn) bad(k); }}}); }).catch(() => {});
  }
  function list() {
    const was = now; now = null; empty(); box.classList.remove('watching'); $('.v-name').textContent = 'সারার ভিডিও'; $('.v-back').innerHTML = icon('M4 11l8-7 8 7v9h-5v-6H9v6H4z'); $('.v-back').setAttribute('aria-label', 'Books / বই');
    if (was) $(`.v-list [data-k="${was}"]`).focus({preventScroll: true});
  }
  function open() { back = document.activeElement; say.stop(); box.classList.add('on'); list(); $('.v-list').scrollTop = 0; $('.v-back').focus({preventScroll: true}); }
  function close() { empty(); now = null; box.classList.remove('on', 'watching'); back?.focus({preventScroll: true}); }
  $('.v-back').addEventListener('click', () => now ? list() : close());
  box.addEventListener('click', e => { const c = e.target.closest('.v-card'); if (c && c.dataset.k !== now) watch(c.dataset.k); });
  box.addEventListener('keydown', e => { if (e.key === 'Escape') now ? list() : close(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) try { player?.pauseVideo?.(); } catch (e) {} });
  window.videos = {open, close, watch, count: ALL.length};
})();
