// Run from the project root with the same Playwright setup as check-pages.cjs.
// The resulting PNG is checked in so production builds never need a browser.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { readFile } = require('node:fs/promises');

async function render() {
  const logo = await readFile('public/mdpdw_logo.webp', 'base64');
  const inlay = await readFile('public/mdpdw-stars.svg', 'base64');
  const name = await readFile('src/origin/wordmark.svg', 'utf8');
  // Fixed positions keep the sky identical between renders.
  let seed = 317831;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const stars = [];
  for (let i = 0; i < 460; i++) {
    const x = Math.floor(random() * 1200);
    const y = Math.floor(random() * 510);
    if (y > 340 && Math.abs(600 - x) < 300) continue;
    stars.push(`${x}px ${y}px ${random() * 2}px rgba(180,222,255,${random() * .8})`);
  }
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.setContent(`<!doctype html>
      <html lang="fr"><meta charset="utf-8">
      <style>
        html { background: #01040b; }
        body {
          margin: 0; height: 100vh; overflow: hidden; isolation: isolate;
          background: radial-gradient(ellipse at 50% 46%, #04182b, #020d1b 55%, #01040b);
          text-align: center;
        }
        .stars {
          position: absolute; width: 1px; height: 1px;
          box-shadow: ${stars.join(',')};
        }
        /* Frame two regions of the untouched ORIGIN master at their native aspect ratio. */
        .crest, .earth { position: absolute; left: 50%; transform: translateX(-50%); mix-blend-mode: screen; }
        .crest {
          width: 724px; top: 17px; filter: contrast(1.17) brightness(.95);
          mask-image: radial-gradient(ellipse 42% 70% at 50% 41%, black 57%, transparent 100%),
                      linear-gradient(transparent, black 4.5% 67.5%, transparent 69.5%);
          mask-composite: intersect;
        }
        .crest img { display: block; width: 100%; }
        .crest img + img { position: absolute; inset: 0; }
        #matsetop { position: absolute; width: 560px; top: 365px; left: 320px; }
        body::before, body::after {
          content: ""; position: absolute; top: 396px; width: 96px; height: 2px;
          background: linear-gradient(90deg, transparent, #4ee5ff 75%, transparent);
        }
        body::before { right: 75%; }
        body::after { left: 75%; transform: scaleX(-1); }
        p { margin: 0; position: absolute; top: 444px; width: 100%; color: #e2f5ff;
            font: 500 36px/1.2 system-ui, sans-serif; letter-spacing: .5px; }
        span { color: #84e8ff; }
        .earth {
          width: 1240px; top: -192px;
          mask-image: linear-gradient(transparent 83.3%, black 85.7%);
        }
      </style>
      <div class="stars"></div>
      <div class="crest">
        <img src="data:image/webp;base64,${logo}" alt="">
        <img src="data:image/svg+xml;base64,${inlay}" alt="">
      </div>
      ${name}
      <p>Support IT <span>·</span> Systèmes &amp; réseaux</p>
      <img class="earth" src="data:image/webp;base64,${logo}" alt="">
      </html>`);
    await page.evaluate(() => Promise.all(Array.from(document.images, image => image.decode())));
    await page.screenshot({ path: process.argv[2] || 'public/matsetop-social.png' });
  } finally {
    await browser.close();
  }
}

render().catch(error => { console.error(error); process.exitCode = 1; });
