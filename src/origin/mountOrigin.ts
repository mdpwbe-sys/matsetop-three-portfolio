import { clamp, smooth } from "./layers.js";
import { createScene } from "./scene.js";

// Keep the projection in sync with the real grid, including text zoom, narrow
// phones and landscape. The page itself scrolls freely, even during assembly.
export function mountOrigin(hero: HTMLElement, onBackground: (visible: boolean) => void) {
  const sky = hero.querySelector<HTMLElement>(".origin-sky")!;
  const slot = hero.querySelector<HTMLElement>(".origin-mark")!;
  const copy = hero.querySelector<HTMLElement>(".hero__content")!;
  const source = slot.querySelector("img")!;
  const stars = slot.querySelector<HTMLImageElement>(".origin-stars")!;
  const canvas = hero.querySelector<HTMLCanvasElement>("#origin")!;
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const target = [0, 0];
  const drift = [0, 0];
  let scene: Awaited<ReturnType<typeof createScene>> | undefined;
  let generation = 0;
  let frame = 0;
  let epoch: number | undefined;
  let lastTime = 0;
  let intro = 0;
  let progress = -1;
  let interrupted: { pose: number; peak: number } | undefined;
  let end = 1;
  let layout = { w: 0, h: 0, centerX: 0, centerY: 0, scale: 1, horizon: 0, stacked: false, copyEdge: 0 };
  let quality = 1;
  let samples = 0;
  let slow = 0;

  function measure() {
    const rect = slot.getBoundingClientRect();
    const text = copy.getBoundingClientRect();
    const stacked = text.top >= rect.bottom - 1;
    end = hero.offsetHeight;
    const clearance = end < 600 ? 24 : 36;
    const horizon = Math.max(end * .822, Math.max(rect.bottom, text.bottom) + window.scrollY + clearance);
    const width = document.documentElement.clientWidth;
    sky.style.setProperty("--sky-height", end + "px");
    sky.style.setProperty("--horizon", horizon + "px");
    layout = {
      w: width, h: end, horizon, stacked,
      copyEdge: stacked ? text.top + window.scrollY : text.right,
      centerX: rect.left + rect.width / 2,
      centerY: rect.top + window.scrollY + rect.height / 2,
      scale: rect.width / 1000
    };
    requestDraw();
  }

  function requestDraw() {
    if (!frame && scene && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function draw(now: number) {
    frame = 0;
    if (!scene) return;
    epoch ??= now;
    const dt = lastTime ? now - lastTime : 0;
    lastTime = now;
    const y = clamp(window.scrollY / end);
    // Raise the horizon just ahead of the first project heading.
    const scroll = clamp(y * 1.22);

    // An early scroll takes ownership of the current pose. Reversing the
    // gesture completes the missing assembly without restarting the clock.
    if (intro < 1) {
      if (scroll > 0) interrupted ??= { pose: intro, peak: scroll };
      if (!interrupted) intro = clamp((now - epoch) / 2400);
      else if (scroll >= .54 || scroll === 0) intro = 1;
      else if (scroll >= interrupted.peak) interrupted = { pose: intro, peak: scroll };
      else intro = Math.max(intro, 1 - (1 - interrupted.pose) * smooth(0, interrupted.peak, scroll));
    }

    if (y !== progress) {
      progress = y;
      const opacity = 1 - smooth(.43, .9, y);
      sky.style.opacity = String(opacity);
      onBackground(y > .39);
    }
    if (y >= .9) {
      lastTime = 0;
      return;
    }

    const follow = 1 - Math.exp(-Math.min(100, dt) / 180);
    for (let i = 0; i < 2; i++) drift[i] += (target[i] - drift[i]) * follow;
    if (quality > .68 && dt > 0 && dt < 125) {
      if (dt > 31) slow++;
      if (++samples === 32) {
        if (slow > 14) quality = Math.max(.68, quality * .82);
        slow = samples = 0;
      }
    }
    const budget = Math.sqrt(3500000 / Math.max(1, layout.w * layout.h));
    const dpr = Math.min(devicePixelRatio, 2, budget) * quality;
    scene.draw({ ...layout, offset: y * end, dpr, intro, scroll, elapsed: (now - epoch) / 1000, drift });
    requestDraw();
  }

  function fallback() {
    generation++;
    cancelAnimationFrame(frame);
    frame = 0;
    scene?.dispose();
    scene = undefined;
    intro = 1;
    progress = -1;
    hero.dataset.mode = "static";
    sky.style.removeProperty("opacity");
    onBackground(true);
  }

  async function boot() {
    if (reduce.matches) return fallback();
    const request = ++generation;
    try {
      await Promise.all([source.decode(), stars.decode()]);
      if (signal.aborted || request !== generation || scene) return;
      const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
      if (!gl || gl.isContextLost()) return fallback();
      const prepared = await createScene(gl, source, stars);
      if (signal.aborted || request !== generation) {
        prepared.dispose();
        return;
      }
      scene = prepared;
      if (window.scrollY > 0 || (location.hash && location.hash !== "#home")) intro = 1;
      hero.dataset.mode = "webgl";
      measure();
    } catch (error) {
      if (signal.aborted || request !== generation) return;
      console.warn("ORIGIN — affichage statique", error);
      fallback();
    }
  }

  measure();
  const observer = new ResizeObserver(measure);
  for (const element of [hero, slot, copy, sky]) observer.observe(element);
  window.addEventListener("scroll", () => {
    if (progress < .9 || window.scrollY < end * .9) requestDraw();
  }, { passive: true, signal });
  window.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse" || progress >= .9) return;
    target[0] = e.clientX / innerWidth - .5;
    target[1] = e.clientY / innerHeight - .5;
  }, { passive: true, signal });
  document.documentElement.addEventListener("pointerleave", () => target.fill(0), { signal });
  window.addEventListener("blur", () => target.fill(0), { signal });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = lastTime = 0;
    } else requestDraw();
  }, { signal });
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    fallback();
  }, { signal });
  canvas.addEventListener("webglcontextrestored", boot, { signal });
  reduce.addEventListener("change", () => reduce.matches ? fallback() : boot(), { signal });
  window.addEventListener("pagehide", event => {
    if (event.persisted) return;
    lifetime.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    scene?.dispose();
  }, { signal });
  return boot();
}
