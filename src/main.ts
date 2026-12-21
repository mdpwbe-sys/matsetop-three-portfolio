import "./styles/main.css";
import "./styles/origin.css";
import type { PortfolioScene } from "./three/PortfolioScene";
import type { BrandCore } from "./three/BrandCore";
import { mountUI } from "./ui/mountUI";
import { mountOrigin } from "./origin/mountOrigin";

const canvas = document.querySelector<HTMLCanvasElement>("#webgl")!;
const app = document.querySelector<HTMLDivElement>("#app");

if (!canvas || !app) {
  throw new Error("Application root not found.");
}

mountUI(app);

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const brandCanvas = document.querySelector<HTMLCanvasElement>("#brand-core")!;
let scene: PortfolioScene | undefined;
let brand: BrandCore | undefined;
let backgroundVisible = false;
let disposed = false;

function updateMotion() {
  const enabled = !reduce.matches && !document.hidden;
  if (enabled && backgroundVisible) scene?.start();
  else scene?.pause();
  if (enabled) brand?.start();
  else brand?.pause();
}

async function prepareScenes() {
  if (!reduce.matches && !scene && !brand) {
    try {
      // Load Three.js alongside the intro, but avoid synchronous capability
      // queries on a second context while ORIGIN is linking its shaders.
      const [{ PortfolioScene }, { BrandCore }] = await Promise.all([
        import("./three/PortfolioScene"),
        import("./three/BrandCore"),
        originReady
      ]);
      if (reduce.matches || scene || disposed) return;
      if (canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "high-performance" })) {
        scene = new PortfolioScene(canvas);
        brand = new BrandCore(brandCanvas);
      }
    } catch (error) {
      console.warn("Portfolio — rendu 3D indisponible", error);
    }
  }
  document.documentElement.classList.toggle("no-webgl", reduce.matches || !scene);
  updateMotion();
}

const originReady = mountOrigin(document.getElementById("home")!, visible => {
  if (backgroundVisible === visible) return;
  backgroundVisible = visible;
  updateMotion();
});
prepareScenes();
reduce.addEventListener("change", prepareScenes);
document.addEventListener("visibilitychange", updateMotion);
window.addEventListener("pagehide", event => {
  if (event.persisted) return;
  disposed = true;
  scene?.dispose();
  brand?.dispose();
});
