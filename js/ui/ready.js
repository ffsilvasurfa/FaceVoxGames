// "Ready?" button: nothing starts until the player taps it, so nobody is rushed.
// Shows a big pulsing play button in the given place (or floating over the screen with float: true).
export function waitTap(place, { label = 'Start', icon = '▶', float = false } = {}) {
  return new Promise((resolve) => {
    const b = document.createElement('button');
    b.className = 'ready-btn' + (float ? ' float' : '');
    b.setAttribute('aria-label', label);
    b.textContent = icon;
    b.onclick = () => { b.remove(); resolve(); };
    place.append(b);
  });
}
