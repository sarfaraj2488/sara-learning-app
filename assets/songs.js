/* Song videos: one big player for the whole screen. The videos come from the server in pieces (nothing is kept on the device). */
(() => {
  const T = {bn: 'স্বরবর্ণের গান', az: 'ABC Song'}, LIST = Object.keys(T), base = document.currentScript.src.replace(/songs\.js.*$/, 'songs/'), V = '?v=1';
  const icon = p => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`, PLAY = 'M8 5l11 7-11 7z', STOP = 'M8 5v14M16 5v14', AGAIN = 'M20 11a8 8 0 1 0-2 6M20 5v6h-6';
  const box = document.createElement('div'); box.id = 'song'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  box.innerHTML = `<div class="s-top"><button class="s-close" aria-label="Books / বই">${icon('M4 11l8-7 8 7v9h-5v-6H9v6H4z')}</button><div class="s-name"></div><button class="s-other"></button></div>
    <div class="s-screen"><video playsinline preload="none" disablepictureinpicture></video><div class="s-wait" aria-hidden="true"></div><button class="s-big" aria-label="Play / চালাও">${icon(PLAY)}</button><p class="s-err" role="alert">ভিডিও চলছে না। ইন্টারনেট দেখে আবার চেষ্টা করো।<br>The video cannot play. Check the internet and try again.</p></div>
    <div class="s-bar"><button class="s-play" aria-label="Play or stop / চালাও বা থামাও">${icon(PLAY)}</button><input class="s-seek" type="range" min="0" max="1000" value="0" aria-label="Place in the song / গানের জায়গা"><span class="s-time">0:00</span></div>`;
  document.body.append(box);
  const $ = q => box.querySelector(q), v = $('video'), seek = $('.s-seek');
  let k = 'bn', back = null, moving = false;
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const state = () => { box.classList.toggle('playing', !v.paused); const d = v.ended ? AGAIN : PLAY; $('.s-big').innerHTML = icon(d); $('.s-play').innerHTML = icon(v.paused ? d : STOP); };
  const play = () => { box.classList.remove('bad'); if (v.error) v.load(); const p = v.play(); if (p) p.catch(() => {}); };
  const toggle = () => v.paused ? play() : v.pause();
  function load(kind) { // called from a tap, so the sound may start at once (iPad rule)
    k = kind; const o = LIST[(LIST.indexOf(k) + 1) % LIST.length];
    box.classList.remove('bad', 'wait'); box.lang = k === 'bn' ? 'bn' : 'en'; $('.s-name').textContent = T[k]; $('.s-other').textContent = T[o]; $('.s-other').onclick = () => load(o);
    seek.value = 0; $('.s-time').textContent = '0:00'; v.poster = `${base}${k}.webp${V}`; v.src = `${base}${k}.mp4${V}`; play();
  }
  function open(kind) { back = document.activeElement; say.stop(); box.classList.add('on'); load(kind); $('.s-close').focus({preventScroll: true}); }
  function close() { v.pause(); v.removeAttribute('src'); v.load(); box.classList.remove('on', 'playing', 'wait', 'bad'); back?.focus({preventScroll: true}); }
  ['play', 'pause', 'ended'].forEach(e => v.addEventListener(e, state));
  v.addEventListener('waiting', () => box.classList.add('wait')); ['playing', 'canplay', 'pause'].forEach(e => v.addEventListener(e, () => box.classList.remove('wait')));
  v.addEventListener('error', () => { if (!v.getAttribute('src')) return; box.classList.remove('wait'); box.classList.add('bad'); });
  v.addEventListener('timeupdate', () => { if (!moving && v.duration) seek.value = Math.round(v.currentTime / v.duration * 1000); $('.s-time').textContent = clock(v.currentTime); });
  seek.addEventListener('input', () => { moving = true; if (v.duration) { v.currentTime = seek.value / 1000 * v.duration; } }); seek.addEventListener('change', () => { moving = false; });
  $('.s-screen').addEventListener('click', toggle); $('.s-play').addEventListener('click', toggle); $('.s-close').addEventListener('click', close);
  box.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) v.pause(); });
  window.songs = {open, close, titles: T, list: LIST};
})();
