import "./styles/main.css";
import "./styles/origin.css";
import { PortfolioScene } from "./three/PortfolioScene";
import { BrandCore } from "./three/BrandCore";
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

function updateMotion() {
  const enabled = !reduce.matches && !document.hidden;
  if (enabled && backgroundVisible) scene?.start();
  else scene?.pause();
  if (enabled) brand?.start();
  else brand?.pause();
}

function prepareScenes() {
  if (!reduce.matches && !scene && !brand) {
    try {
      // Three.js requires WebGL 2. Test the actual destination, not a spare context.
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

mountOrigin(document.getElementById("home")!, visible => {
  if (backgroundVisible === visible) return;
  backgroundVisible = visible;
  updateMotion();
});
prepareScenes();
reduce.addEventListener("change", prepareScenes);
document.addEventListener("visibilitychange", updateMotion);
window.addEventListener("pagehide", event => {
  if (event.persisted) return;
  scene?.dispose();
  brand?.dispose();
});
