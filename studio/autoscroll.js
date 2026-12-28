/** Where the page goes next: down at a steady pace, a rest at each end, then back up faster. */
export function advance({ y, down, rest }, seconds, end, speed) {
  if (end <= 0) return { y: 0, down: true, rest };
  if (rest > 0) return { y: Math.min(y, end), down, rest: rest - seconds };
  const next = down ? y + speed * seconds : y - speed * 6 * seconds;
  if (down && next >= end) return { y: end, down: false, rest: 1.6 };
  if (!down && next <= 0) return { y: 0, down: true, rest: 1.6 };
  return { y: next, down, rest: 0 };
}

/**
 * Scrolls the page inside a frame by itself. It waits while the pointer is over it, and stops
 * once the person scrolls or edits. With reduced motion it only starts from the button.
 */
export function createAutoScroll(frame, view, button) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let on = !calm.matches;
  let over = false;
  let shown = false;
  let last = 0;
  let state = { y: 0, down: true, rest: 1.2 };

  function label() {
    button.textContent = on ? "Pause scroll" : "Auto scroll";
    button.hidden = !shown;
  }
  function set(value) {
    on = value;
    if (on) state = { y: frame.contentWindow?.scrollY ?? 0, down: true, rest: 0 };
    label();
  }
  function step(now) {
    requestAnimationFrame(step);
    const seconds = Math.min(0.1, (now - last) / 1000);
    last = now;
    const page = frame.contentDocument?.scrollingElement;
    if (!on || over || !shown || !page?.querySelector("main")) return;
    state = advance(state, seconds, page.scrollHeight - page.clientHeight, page.clientWidth > 700 ? 130 : 90);
    frame.contentWindow.scrollTo({ top: state.y, behavior: "instant" });
  }
  requestAnimationFrame(step);

  const stop = () => on && set(false);
  frame.addEventListener("load", () => {
    state = { y: 0, down: true, rest: 1.2 };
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
    set(!on);
    // The pointer is on the preview's own button, so let it move straight away.
    over = false;
  });

  return {
    stop,
    /** Starts from the top, for a new project. */
    restart() {
      on = !calm.matches;
      state = { y: 0, down: true, rest: 1.2 };
      label();
    },
    /** Only a whole page scrolls. A cover or section does not. */
    show(value) {
      shown = value;
      label();
    },
  };
}

/**
 * The same movement for the downloaded page. The page's rules allow this script and no other,
 * by its fingerprint, so `pageScriptHash` must be updated whenever the script changes.
 */
export const pageScript = `(() => {
const button = document.querySelector("#scroll"), page = document.scrollingElement;
let on = !matchMedia("(prefers-reduced-motion: reduce)").matches, y = scrollY, down = true, rest = 1.6, last = 0;
const set = (value) => { on = value; y = scrollY; down = true; button.textContent = on ? "Pause scroll" : "Auto scroll"; };
const stop = (event) => { if (on && (event.type === "wheel" || event.target !== button)) set(false); };
const step = (now) => {
  requestAnimationFrame(step);
  const seconds = Math.min(0.1, (now - last) / 1000), end = page.scrollHeight - page.clientHeight;
  last = now;
  button.hidden = end < 40;
  if (!on || end < 40) return;
  if (rest > 0) { rest -= seconds; return; }
  y += (down ? 1 : -6) * (innerWidth > 700 ? 130 : 90) * seconds;
  if (y >= end || y <= 0) { y = y <= 0 ? 0 : end; down = y === 0; rest = 1.6; }
  scrollTo({ top: y, behavior: "instant" });
};
for (const name of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(name, stop, { passive: true });
addEventListener("blur", () => { if (document.activeElement?.tagName === "IFRAME") set(false); });
button.addEventListener("click", () => { rest = 0; set(!on); });
set(on);
requestAnimationFrame(step);
})();`;
export const pageScriptHash = "sha256-dD4tiC3k+9YEjk3ayeEknVvXqGK6O/4UlJNCStTmBng=";
