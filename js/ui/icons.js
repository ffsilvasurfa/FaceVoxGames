// Bold, simple line icons for the bottom menu and big buttons.
const svg = (body) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
export const ICONS = {
  home: svg('<path d="M6 22 24 7l18 15"/><path d="M11 19v21h26V19"/><path d="M20 40V28h8v12"/>'),
  games: svg('<circle cx="24" cy="24" r="18"/><circle cx="17.5" cy="19.5" r="1.5" fill="currentColor"/><circle cx="30.5" cy="19.5" r="1.5" fill="currentColor"/><path d="M15 28c2.5 4.5 5.5 6.5 9 6.5s6.5-2 9-6.5"/>'),
  stats: svg('<path d="M8 40h32"/><path d="M13 40V28"/><path d="M21 40V18"/><path d="M29 40V24"/><path d="M37 40V10"/>'),
  // Black-and-white versions for the Progress chart key.
  aah: svg('<circle cx="24" cy="24" r="18"/><path d="M16 17h4M28 17h4"/><ellipse cx="24" cy="30" rx="5" ry="6.5" fill="currentColor"/>'),
  smile: svg('<circle cx="24" cy="24" r="18"/><path d="M16 18q2-2 4 0M28 18q2-2 4 0"/><path d="M13 25h22q-2 11-11 11t-11-11z" fill="currentColor"/>'),
  next: svg('<path d="M17 9l15 15-15 15"/>'),
  // ">>" for moving on to the next step (PLAY is only for starting a game).
  cont: svg('<path d="M9 10l13 14-13 14"/><path d="M24 10l13 14-13 14"/>'),
};
