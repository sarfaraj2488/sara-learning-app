/* Spoken letters and words (assets/audio/<id>.mp3). One player for the whole app; a tap starts it, as iPad requires. */
(() => {
  const base = document.currentScript.src.replace(/say\.js.*$/, 'audio/'), VERSION = 5, player = new Audio();
  const PAGES = {animals: ['an', 26], body: ['bo', 18], colours: ['co', 20], 'days-months': ['dm', 29], family: ['fa', 26], food: ['fo', 26], nature: ['na', 26], 'numbers-11-20': ['nt', 24], rhymes: ['rh', 32], shan: ['sh', 9], vehicles: ['ve', 26]};
  // clips not recorded yet (tools/page_lines_todo.json); a page without any clip hides its speaker button
  const LATER = new Set('an-19 an-20 bo-10 co-7 co-12 dm-8 dm-13 dm-17 dm-28 fa-1 fo-5 fo-7 fo-10 fo-12 na-6 na-14 na-25 nt-1 nt-3 nt-4 nt-10 nt-11 sh-3 sh-4 sh-5 sh-7 ve-5 ve-6 ve-7 ve-8 ve-9 ve-10 ve-11 ve-12 ve-13 ve-14 ve-15 ve-16 ve-17 ve-18 ve-19 ve-20 ve-21 ve-22 ve-23 ve-24 ve-25 ve-26 rh-1 rh-3 rh-4 rh-5 rh-6 rh-7 rh-8 rh-9 rh-10 rh-11 rh-12 rh-13 rh-14 rh-15 rh-16 rh-17 rh-18 rh-19 rh-20 rh-21 rh-22 rh-23 rh-24 rh-25 rh-26 rh-27 rh-28 rh-29 rh-30 rh-31 rh-32 line-en-2 line-en-3 line-en-4 line-en-5 line-en-6 line-en-7 line-en-8 line-en-9 line-en-10 line-en-11 line-en-12 line-en-13 line-en-14 line-en-15 line-en-16 line-en-17 line-en-18 line-en-19 line-en-20 line-en-21 line-en-22 line-en-23 line-en-24 line-en-25 al-1 al-3 al-16 al-56 al-83 al-84 al-85 al-86 mi-1 mi-83 mi-84 mi-85 mi-86 mi-87 mi-88 nu-1 nu-3 nu-14 nu-15 nu-16 nu-17 nu-18 nu-19 line-1'.split(' '));
  // charts and number pages can be read out with the letter and number clips we already have
  const run = (k, a, b) => Array.from({length: b - a + 1}, (_, i) => `${k}-${a + i}`), ten = [...run('bnum', 1, 10), ...run('num', 1, 10)];
  const STAND_IN = {'al-3': run('bn', 1, 12), 'al-16': run('bn', 13, 51), 'al-56': run('az', 1, 26), 'nu-3': ten, 'nu-18': ten, 'al-86': ['ok-1'], 'mi-88': ['ok-1'], 'nu-19': ['ok-1']};
  let queue = [];
  const next = () => { const id = queue.shift(); if (!id) return; player.src = `${base}${id}.mp3?v=${VERSION}`; const p = player.play(); if (p) p.catch(() => {}); };
  player.onended = next;
  window.say = {
    play(...ids) { queue = ids.flat(); next(); },
    stop() { queue = []; player.pause(); },
    // spoken clips that belong to a book page (every page of every book)
    page(book, p) { return this.clips(book, p).flatMap(id => LATER.has(id) ? STAND_IN[id] || [] : id); },
    clips(book, p) {
      if (book === 'alphabet') return p === 2 ? ['parents'] : [1, 3, 16, 56, 83, 84, 85, 86].includes(p) ? [`al-${p}`] : p >= 4 && p <= 15 ? [`bn-${p - 3}`] : p >= 17 && p <= 55 ? [`bn-${p - 4}`] : p >= 57 && p <= 82 ? [`az-${p - 56}`] : [];
      if (book === 'missing') return p === 2 || p >= 89 && p <= 91 ? ['parents'] : ({3: ['al-56'], 30: ['al-3'], 43: ['al-16']})[p] || (p === 1 || p >= 83 && p <= 88 ? [`mi-${p}`] : p >= 4 && p <= 29 ? [`az-${p - 3}`] : p >= 31 && p <= 42 ? [`bn-${p - 30}`] : p >= 44 && p <= 82 ? [`bn-${p - 31}`] : []);
      if (book === 'lines') return p === 1 ? ['line-1'] : p >= 2 && p <= 25 ? [`line-${p}`, `line-en-${p}`] : [];
      if (book === 'numbers') return p >= 4 && p <= 13 ? [`bnum-${p - 3}`, `num-${p - 3}`] : p === 2 ? ['parents'] : [1, 3].includes(p) || p >= 14 && p <= 19 ? [`nu-${p}`] : [];
      // photo books: one clip per page, Bengali first and then English; page 2 is the note for parents
      if (PAGES[book]) return p === 2 ? ['parents'] : p >= 1 && p <= PAGES[book][1] ? [`${PAGES[book][0]}-${p}`] : [];
      return [];
    }
  };
})();
