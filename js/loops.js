/* The loops for the sound input, on the standalone page and in the friend's studio: a list beside the microphone and the file.
   They are Jon's, in simple-touch-web, and the Simple Touch library plays the same ones. A loop that is added there also
   appears here. Without internet the list stays away. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const HOME = 'https://jonwaterschoot.github.io/simple-touch-web/demo/loops/';

  async function get(file) {
    const r = await fetch(HOME + file);
    if (!r.ok) throw new Error(`${file}: ${r.status}`);
    return r;
  }

  // pick(loop): a loop was chosen, { name, file, bpm }, or nothing at all to switch it off.
  PT.createLoops = function (holder, pick) {
    const el = document.createElement('select');
    let list = [];
    el.className = 'loops';
    el.hidden = true;
    el.setAttribute('aria-label', 'Loop for the sound input');
    el.addEventListener('change', () => pick(list.find(l => l.file === el.value)));
    holder.after(el);
    return {
      async load() {
        if (list.length) return;
        try {
          const all = await (await get('loops.json')).json();
          if (list.length) return;
          list = all.filter(l => typeof l?.name === 'string' && /^[\w.-]+$/.test(l.file));
          el.replaceChildren(new Option('Loops', ''), ...list.map(l => new Option(l.bpm ? `${l.name}, ${l.bpm} bpm` : l.name, l.file)));
          el.hidden = !list.length;
        } catch (e) { console.warn(e); }
      },
      async bytes(loop) { return (await get(loop.file)).arrayBuffer(); },
      // The loop that plays, or none.
      show(loop) { el.value = loop?.file || ''; el.classList.toggle('on', !!loop); },
    };
  };
})(globalThis);
