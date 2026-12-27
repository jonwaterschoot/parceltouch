/* A button in the header that hides the browser's own bars. Only on a touch screen, and only where it works: iPhones do not allow it. */
if (document.fullscreenEnabled && matchMedia('(pointer: coarse)').matches) {
  const button = Object.assign(document.createElement('button'), { id: 'full', innerHTML: '<svg viewBox="0 0 12 12" aria-hidden="true"><path/></svg>' });
  const page = document.documentElement, on = () => document.fullscreenElement === page;
  const show = () => {
    const name = on() ? 'Leave full screen' : 'Full screen';
    button.title = name;
    button.setAttribute('aria-label', name);
    button.querySelector('path').setAttribute('d', on() ? 'M3 0h2v5H0V3h3zM7 0h2v3h3v2H7zM0 7h5v5H3V9H0zM7 7h5v2H9v3H7z' : 'M0 0h5v2H2v3H0zM7 0h5v5h-2V2H7zM0 7h2v3h3v2H0zM10 7h2v5H7v-2h3z');
  };
  button.addEventListener('click', () => { (on() ? document.exitFullscreen() : page.requestFullscreen({ navigationUI: 'hide' })).catch(() => {}); });
  document.addEventListener('fullscreenchange', show);
  show();
  document.querySelector('header .swap').after(button);
  document.body.classList.add('can-fill');
}
