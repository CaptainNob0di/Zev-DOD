// Full screen buttons for the menu, the pause screen and touch play.
// Computers, Android and iPad can do it from a button. iPhone browsers can't, so there the button explains the Home Screen way.
export function fullScreen(member) {
  const d = document, root = d.documentElement, all = [...d.querySelectorAll('.fs')], help = d.getElementById('fshelp'), can = d.fullscreenEnabled || d.webkitFullscreenEnabled, on = () => d.fullscreenElement || d.webkitFullscreenElement, app = navigator.standalone || (matchMedia('(display-mode: fullscreen)').matches && !on()) || matchMedia('(display-mode: standalone)').matches, phone = /iPhone|iPod/.test(navigator.userAgent);
  const paint = () => { const f = !!on(); for (const b of all) { b.hidden = can ? app && !f && matchMedia('(display-mode: fullscreen)').matches : app || !phone || b.classList.contains('hud'); b.classList.toggle('on', f); b.querySelector('span').textContent = f ? 'Exit full screen' : 'Full screen'; b.setAttribute('aria-label', f ? 'Exit full screen' : 'Full screen'); } };
  async function flip() {
    try {
      if (on()) return void await (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen());
      await navigator.keyboard?.lock?.(['Escape']); // where the browser allows it, Esc still pauses the game and holding Esc leaves full screen
    } catch { }
  }
  const close = () => { help.hidden = true; };
  for (const b of all) b.onclick = e => { e.stopPropagation(); if (can) return flip(); d.getElementById('fssave').textContent = member() ? 'Sign in there too, and your climb comes with you.' : 'The icon starts with an empty save. Use Sign in to save here first, then sign in there, and your climb comes with you.'; help.hidden = false; d.getElementById('fsok').focus(); };
  d.getElementById('fsok').onclick = close; help.onclick = e => { if (e.target === help) close(); }; addEventListener('keydown', e => { if (e.code === 'Escape') close(); });
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) d.addEventListener(n, () => { paint(); if (!on()) navigator.keyboard?.unlock?.(); dispatchEvent(new Event('resize')); }); paint();
}
