/** Where the page goes next: down at a steady pace, a rest at each end, then back up faster. */
export function advance({ y, down, rest }, seconds, end, speed) {
  if (end <= 0) return { y: 0, down: true, rest };
  if (rest > 0) return { y: Math.min(y, end), down, rest: rest - seconds };
  const next = down ? y + speed * seconds : y - speed * 6 * seconds;
  if (down && next >= end) return { y: end, down: false, rest: 1.6 };
  if (!down && next <= 0) return { y: 0, down: true, rest: 1.6 };
  return { y: next, down, rest: 0 };
}

const ease = (part) => (part < 0.5 ? 2 * part * part : 1 - (2 - 2 * part) ** 2 / 2);
/** How far down the page its first device is in full view. */
function toLead(page) {
  const box = page.querySelector(".lead .moves")?.getBoundingClientRect();
  return box ? Math.max(0, page.scrollTop + Math.min(box.top - 24, box.bottom - page.clientHeight + 24)) : 0;
}

/**
 * Moves what the preview shows. Tall pictures glide through their screens, as they do in a portfolio
 * clip, and the page itself can scroll too. The page waits while the pointer is over it, and stops once
 * the person scrolls or edits. With reduced motion everything starts only from the button.
 */
export function createAutoScroll(frame, view, button) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let page = !calm.matches;
  let screens = !calm.matches;
  let has = { page: false, screens: false };
  let over = false;
  let last = 0;
  let state = { y: 0, down: true, rest: 1.2 };
  // A page that holds still goes to its laptop or phones once, so their scroll is seen.
  let arriving = 0;

  const moving = () => (has.page && page) || (has.screens && screens);
  function label() {
    button.textContent = moving() ? "Pause scroll" : "Auto scroll";
    button.hidden = !has.page && !has.screens;
    frame.contentDocument?.documentElement?.classList.toggle("playing", screens);
  }
  function step(now) {
    requestAnimationFrame(step);
    const seconds = Math.min(0.1, (now - last) / 1000);
    last = now;
    const inside = frame.contentDocument?.scrollingElement;
    if (!page || !inside?.querySelector("main")) return;
    if (!has.page && has.screens && screens && arriving < 1) {
      state.rest -= seconds;
      if (state.rest > 0) return;
      arriving = Math.min(1, arriving + seconds / 1.8);
      frame.contentWindow.scrollTo({ top: toLead(inside) * ease(arriving), behavior: "instant" });
    }
    if (over || !has.page) return;
    state = advance(state, seconds, inside.scrollHeight - inside.clientHeight, inside.clientWidth > 700 ? 130 : 90);
    frame.contentWindow.scrollTo({ top: state.y, behavior: "instant" });
  }
  requestAnimationFrame(step);

  const stop = () => {
    page = false;
    label();
  };
  frame.addEventListener("load", () => {
    state = { y: 0, down: true, rest: 1.2 };
    arriving = 0;
    label();
    for (const name of ["wheel", "touchstart", "pointerdown", "keydown"]) frame.contentWindow.addEventListener(name, stop, { passive: true });
  });
  // Touching the preview is handled above. A mouse resting on it is enough to hold it still.
  view.addEventListener("pointerenter", ({ pointerType }) => { over = pointerType === "mouse"; });
  view.addEventListener("pointerleave", () => {
    over = false;
    state.y = frame.contentWindow?.scrollY ?? 0;
  });
  button.addEventListener("wheel", stop, { passive: true });
  button.addEventListener("click", () => {
    page = screens = !moving();
    if (page) state = { y: frame.contentWindow?.scrollY ?? 0, down: true, rest: 0 };
    label();
    // The pointer is on the preview's own button, so let it move straight away.
    over = false;
  });

  return {
    stop,
    /** Starts from the top, for a new project. */
    restart() {
      page = screens = !calm.matches;
      state = { y: 0, down: true, rest: 1.2 };
      label();
    },
    /** What can move in the view that is open. */
    show(can) {
      if (can.page && !has.page) state.y = frame.contentWindow?.scrollY ?? 0;
      has = can;
      label();
    },
    get playing() {
      return screens;
    },
  };
}

/**
 * The same movement for the downloaded page. The page's rules allow this script and no other,
 * by its fingerprint, so `pageScriptHash` must be updated whenever the script changes.
 */
export const pageScript = `(() => {
const button = document.querySelector("#scroll"), page = document.scrollingElement, canScroll = "scroll" in document.body.dataset, screens = Boolean(document.querySelector(".moves"));
let on = canScroll, play = screens, go = !canScroll && screens ? 0 : 1, y = 0, down = true, rest = 1.6, last = 0;
const label = () => { button.textContent = on || play ? "Pause scroll" : "Auto scroll"; document.documentElement.classList.toggle("playing", play); };
const stop = (event) => { go = 1; if (on && (event.type === "wheel" || event.target !== button)) { on = false; label(); } };
const step = (now) => {
  requestAnimationFrame(step);
  const seconds = Math.min(0.1, (now - last) / 1000), end = page.scrollHeight - page.clientHeight;
  last = now;
  button.hidden = !screens && end < 40;
  if (go < 1 && (rest -= seconds) <= 0) {
    const box = document.querySelector(".lead .moves")?.getBoundingClientRect();
    go = Math.min(1, go + seconds / 1.8);
    if (box) scrollTo({ top: Math.max(0, scrollY + Math.min(box.top - 24, box.bottom - page.clientHeight + 24)) * (go < 0.5 ? 2 * go * go : 1 - (2 - 2 * go) ** 2 / 2), behavior: "instant" });
  }
  if (!on || end < 40) return;
  if (rest > 0) { rest -= seconds; return; }
  y += (down ? 1 : -6) * (innerWidth > 700 ? 130 : 90) * seconds;
  if (y >= end || y <= 0) { y = y <= 0 ? 0 : end; down = y === 0; rest = 1.6; }
  scrollTo({ top: y, behavior: "instant" });
};
if (matchMedia("(prefers-reduced-motion: reduce)").matches) { on = play = false; go = 1; }
for (const name of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(name, stop, { passive: true });
addEventListener("blur", () => { if (document.activeElement?.tagName === "IFRAME") { on = false; label(); } });
button.addEventListener("click", () => { const start = !(on || play); on = start && canScroll; play = start && screens; go = 1; y = scrollY; down = true; rest = 0; label(); });
label();
requestAnimationFrame(step);
})();`;
export const pageScriptHash = "sha256-m7NKQrxFm6Q+rROQ0wFf7/uqvDdGAsnmrZK35tJoLvU=";
