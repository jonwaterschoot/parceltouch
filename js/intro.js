/* The intro: what the game is and where its trees, brains and drops come from.
   Opens on the first visit, and later from the Menu. The picture is PT.art.knobs in js/art.js. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  PT.createIntro = function (done, skip) {
    const box = $('intro'), picture = box.querySelector('canvas');
    let timer = 0;
    box.addEventListener('click', e => { if (e.target === box || e.target.closest('#play')) box.close(); // the backdrop too
      if (e.target.closest('#skip')) { box.close(); skip(); }
      if (e.target.closest('#before')) { box.close(); PT.openLogin(); }
    });
    box.addEventListener('close', () => { clearInterval(timer); done(); });
    return {
      open() {
        let tick = 0;
        PT.art.knobs(picture, still.matches ? 200 : 0);
        clearInterval(timer);
        if (!still.matches) timer = setInterval(() => { if (!document.hidden) PT.art.knobs(picture, ++tick); }, 60);
        $('before').hidden = !PT.openLogin || PT.signedIn();
        box.showModal();
        box.scrollTop = 0;
      },
    };
  };
})(globalThis);
