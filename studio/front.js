// Lets the screens on the front page scroll through their projects. The pictures that are already there stay
// until everything is ready, and for anyone who asks for less motion or less data.
import { glideStyles } from "./glide.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
// The screens are tilted in 3D. A browser that cannot do that would show them out of place.
const deep = matchMedia("(-webkit-transform-3d)");

/** Puts the moving screens behind a copy of the picture whose screens are clear. */
async function wake(picture, { over, screens }) {
  const load = async (file) => {
    const image = new Image();
    image.alt = "";
    image.src = `samples/${file}`;
    await image.decode();
    return image;
  };
  const [front, ...strips] = await Promise.all([over, ...screens.map(({ strip }) => strip)].map(load));
  const box = document.createElement("span");
  box.className = "moves";
  strips.forEach((strip, index) => {
    const glass = document.createElement("span");
    glass.className = "glass";
    glass.style.cssText = `${screens[index].style};--end:-${screens[index].end}%`;
    glass.append(strip);
    box.append(glass);
  });
  front.alt = picture.alt;
  front.width = picture.width;
  front.height = picture.height;
  box.append(front);
  picture.replaceWith(box);
}

export function wakeFront(start, button) {
  const pictures = [...start.querySelectorAll("img[data-moves]")];
  if (calm.matches || !deep.matches || navigator.connection?.saveData || !pictures.length) return;
  document.head.append(Object.assign(document.createElement("style"), { textContent: glideStyles }));
  let list = null;
  let playing = true;
  const label = () => {
    start.classList.toggle("playing", playing);
    button.textContent = playing ? "Pause scroll" : "Auto scroll";
  };
  button.addEventListener("click", () => { playing = !playing; label(); });
  const near = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      near.unobserve(target);
      list ??= fetch("samples/moving.json").then((response) => response.json());
      // If something cannot be loaded, the still picture simply stays.
      list.then((all) => wake(target, all[target.dataset.moves])).then(() => { button.hidden = false; label(); }, () => {});
    }
  }, { root: start, rootMargin: "200px" });
  // The page itself comes first.
  const begin = () => pictures.forEach((picture) => near.observe(picture));
  if (document.readyState === "complete") begin();
  else addEventListener("load", begin, { once: true });
}
