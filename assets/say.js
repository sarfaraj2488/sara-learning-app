/* Spoken letters and words (assets/audio/<id>.mp3). One player for the whole app; a tap starts it, as iPad requires. */
(() => {
  const base = document.currentScript.src.replace(/say\.js.*$/, 'audio/'), VERSION = 5, player = new Audio();
  const PAGES = {animals: ['an', 26], body: ['bo', 18], colours: ['co', 20], 'days-months': ['dm', 29], family: ['fa', 26], food: ['fo', 26], nature: ['na', 26], 'numbers-11-20': ['nt', 24], rhymes: ['rh', 32], shan: ['sh', 9], vehicles: ['ve', 26]};
  let queue = [];
  const next = () => { const id = queue.shift(); if (!id) return; player.src = `${base}${id}.mp3?v=${VERSION}`; const p = player.play(); if (p) p.catch(() => {}); };
  player.onended = next;
  window.say = {
    play(...ids) { queue = ids.flat(); next(); },
    stop() { queue = []; player.pause(); },
    // spoken clips that belong to a book page (every page of every book)
    page(book, p) {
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
