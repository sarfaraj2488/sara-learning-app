/* Spoken letters and words (assets/audio/<id>.mp3). One player for the whole app; a tap starts it, as iPad requires. */
(() => {
  const base = document.currentScript.src.replace(/say\.js.*$/, 'audio/'), VERSION = 5, player = new Audio();
  const NEWER = {'l-bn-5': 6, 'l-bn-6': 6, 'l-bn-27': 6, 'l-bn-45': 6, 'l-bn-46': 6, 'bn-50': 6, 'w-bn-50': 6, 'wb-14': 6, 'we-1': 6, 'we-20': 6, 'ph-a': 6, 'ph-b': 6, 'ph-c': 6, 'ph-d': 6, 'ph-f': 6, 'ph-g': 6, 'ph-m': 6, 'ph-p': 6, 'ph-t': 6, 'ph-h': 6, 'ph-j': 6, 'ph-l': 6, 'ph-n': 7, 'ph-s': 6, 'ph-z': 6}; // clips replaced later: only these are fetched again
  const PAGES = {animals: ['an', 26], body: ['bo', 18], colours: ['co', 20], 'days-months': ['dm', 29], family: ['fa', 26], food: ['fo', 26], nature: ['na', 26], 'numbers-11-20': ['nt', 24], rhymes: ['rh', 32], shan: ['sh', 9], vehicles: ['ve', 26]};
  // clips not recorded yet (tools/page_lines_todo.json); a page without any clip hides its speaker button
  const LATER = new Set('co-12 dm-8 sh-7'.split(' '));
  // charts and number pages can be read out with the letter and number clips we already have
  const run = (k, a, b) => Array.from({length: b - a + 1}, (_, i) => `${k}-${a + i}`), ten = [...run('bnum', 1, 10), ...run('num', 1, 10)];
  const STAND_IN = {'al-3': run('bn', 1, 12), 'al-16': run('bn', 13, 51), 'al-56': run('az', 1, 26), 'nu-3': ten, 'nu-18': ten, 'al-86': ['ok-1'], 'mi-88': ['ok-1'], 'nu-19': ['ok-1']};
  let queue = [];
  const next = () => { const id = queue.shift(); if (!id) return; player.src = `${base}${id}.mp3?v=${NEWER[id] || VERSION}`; const p = player.play(); if (p) p.catch(() => {}); };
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
