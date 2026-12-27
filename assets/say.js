/* Spoken letters and words (assets/audio/<id>.mp3). One player for the whole app; a tap starts it, as iPad requires. */
(() => {
  const base = document.currentScript.src.replace(/say\.js.*$/, 'audio/'), VERSION = 4, player = new Audio();
  let queue = [];
  const next = () => { const id = queue.shift(); if (!id) return; player.src = `${base}${id}.mp3?v=${VERSION}`; const p = player.play(); if (p) p.catch(() => {}); };
  player.onended = next;
  window.say = {
    play(...ids) { queue = ids.flat(); next(); },
    stop() { queue = []; player.pause(); },
    // spoken clips that belong to a book page (letter pages of the three books we drew or checked)
    page(book, p) {
      if (book === 'alphabet') return p >= 4 && p <= 15 ? [`bn-${p - 3}`] : p >= 17 && p <= 55 ? [`bn-${p - 4}`] : p >= 57 && p <= 82 ? [`az-${p - 56}`] : [];
      if (book === 'missing') return p >= 4 && p <= 29 ? [`az-${p - 3}`] : p >= 31 && p <= 42 ? [`bn-${p - 30}`] : p >= 44 && p <= 82 ? [`bn-${p - 31}`] : [];
      if (book === 'lines') return p >= 2 && p <= 25 ? [`line-${p}`] : [];
      if (book === 'numbers') return p >= 4 && p <= 13 ? [`num-${p - 3}`, `bnum-${p - 3}`] : [];
      return [];
    }
  };
})();
