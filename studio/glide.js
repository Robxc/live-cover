// How a tall picture moves through a screen: it rests on the top, glides down, rests, and starts again.

export const glideTimes = { rest: 1.5, move: 9.5, end: 0.6 };
export const glideLength = glideTimes.rest + glideTimes.move + glideTimes.end;
// Long pages stop after this many more screens, so the movement stays calm.
const farthest = 10 / 3;

/** How many screens further down a picture goes. Shapes are width divided by height. */
export function travel(shape, screen) {
  const further = screen / shape - 1;
  return further < 0.25 ? 0 : Math.min(further, farthest);
}

/** Where the picture is after some seconds, from 0 at the top to 1 at the end. */
export function glide(seconds) {
  const part = Math.min(1, Math.max(0, ((seconds % glideLength) - glideTimes.rest) / glideTimes.move));
  return part < 0.5 ? 2 * part * part : 1 - (2 - 2 * part) ** 2 / 2;
}

const share = (seconds) => `${((seconds / glideLength) * 100).toFixed(2)}%`;
/** The same movement for a page. It waits for "playing" on the page, so it can be paused. */
export const glideStyles = `@keyframes glide{0%,${share(glideTimes.rest)}{transform:none;animation-timing-function:cubic-bezier(.455,.03,.515,.955)}${share(glideTimes.rest + glideTimes.move)},100%{transform:translateY(var(--end))}}
.moves{position:relative;container-type:inline-size;width:100%}.moves .glass{position:absolute;inset:0 auto auto 0;overflow:hidden;background:#fff;transform-origin:0 0}
.moves .glass img{width:100%;max-width:none;animation:glide ${glideLength}s linear infinite paused}.playing .moves .glass img{animation-play-state:running}.moves>img{position:relative;width:100%}`;
