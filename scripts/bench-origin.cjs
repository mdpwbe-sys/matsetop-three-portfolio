// Usage: npm run build && node scripts/bench-origin.cjs /tmp/before
// Repeat with /tmp/after /tmp/before. Use --silent for an intentional removal
// of the sound control. PLAYWRIGHT_MODULE and CHROMIUM_PATH match check-pages.cjs.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { mkdir, readFile, writeFile } = require('node:fs/promises');
const { createHash } = require('node:crypto');
const { resolve, join } = require('node:path');
const assert = require('node:assert/strict');

const [out, reference] = process.argv.slice(2).filter(s => !s.startsWith('--'));
const silent = process.argv.includes('--silent');
const runs = Number(process.env.RUNS || 7);
const digest = value => createHash('sha256').update(value).digest('hex');
const launch = (compare = false) => chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  // Only for the frame comparison, use reproducible software rasterization.
  // Hardware MSAA coverage can change across identical runs of the baseline.
  args: compare ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-compositing']
                : ['--enable-gpu', '--use-angle=gl']
});

// Only observe the startup path here. No mocked clocks, pixel reads or screenshots.
function measureStartup() {
  const result = window.metrics = { shaderWait: 0, longestTask: 0 };
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      result.longestTask = Math.max(result.longestTask, entry.duration);
    }
  }).observe({ type: 'longtask', buffered: true });
  const gl = WebGL2RenderingContext.prototype;
  const getParameter = gl.getProgramParameter;
  gl.getProgramParameter = function (...args) {
    if (this.canvas.id !== 'origin') return getParameter.apply(this, args);
    const begin = performance.now();
    const value = getParameter.apply(this, args);
    result.shaderWait += performance.now() - begin;
    return value;
  };
  for (const key of ['drawArrays', 'drawElements']) {
    const draw = gl[key];
    gl[key] = function (...args) {
      const value = draw.apply(this, args);
      const id = this.canvas.id;
      if ((id === 'origin' || id === 'brand-core') && !result[id]) {
        result[id] = performance.now();
        if (result.origin && result['brand-core']) {
          requestAnimationFrame(() => { result.ready = performance.now(); });
        }
      }
      return value;
    };
  }
}

async function timedRun(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.metrics.ready && performance.getEntriesByName('first-contentful-paint').length);
  return page.evaluate(async () => {
    // Let long-task entries for the initial frame reach the observer.
    await new Promise(resolve => setTimeout(resolve, 120));
    return { ...window.metrics, fcp: performance.getEntriesByName('first-contentful-paint')[0].startTime };
  });
}

// Independent comparison run. Fix the simulation, including Three.js's random
// particle positions. Keep the actual renderer, resolution, page styles and fonts.
function controlAnimation() {
  const nextPaint = window.requestAnimationFrame.bind(window);
  let seed = 9217, now = 1000, token = 0;
  const queue = new Map();
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  performance.now = () => now;
  window.requestAnimationFrame = fn => { queue.set(++token, fn); return token; };
  window.cancelAnimationFrame = id => queue.delete(id);
  window.step = time => {
    now = time + 1000;
    const pending = Array.from(queue.values());
    queue.clear();
    pending.forEach(fn => fn(now));
    return new Promise(resolve => nextPaint(() => nextPaint(resolve)));
  };
}

async function snapshots(browser, url, errors) {
  const hashes = {};
  for (const [width, height, dpr] of [[1440, 900, 1], [390, 844, 2]]) {
    const page = await browser.newPage({
      viewport: { width, height }, deviceScaleFactor: dpr, isMobile: dpr === 2, hasTouch: dpr === 2
    });
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(controlAnimation);
    await page.goto(url);
    await page.waitForFunction(() => document.querySelector('#home[data-mode="webgl"]') &&
      document.querySelector('#brand-core[data-engine]'), null, { polling: 20 });
    const data = await page.evaluate(() => {
      const item = document.getElementById('app').cloneNode(true);
      item.querySelector('.origin-audio')?.remove();
      return {
        html: item.innerHTML.replace(/>\s+</g, '><'),
        audio: !!document.querySelector('.origin-audio'),
        cards: document.querySelectorAll('#projects article').length,
        overflow: document.documentElement.scrollWidth - innerWidth
      };
    });
    assert.equal(data.overflow, 0);
    assert.ok(data.cards > 0);
    if (silent) assert.equal(data.audio, false);
    hashes[width + '-markup'] = digest(data.html);
    for (const [label, ms, ratio] of [
      ['enter', 0, 0], ['assembly', 850, 0], ['lock', 1800, 0], ['home', 2400, 0],
      ['glint', 6200, 0], ['depart', 6350, .1], ['earth', 6800, .36],
      ['handoff', 7100, .6], ['projects', 7400, 1], ['return', 7900, .2], ['back', 8400, 0]
    ]) {
      await page.evaluate(([time, progress]) => {
        scrollTo({ top: document.getElementById('projects').offsetTop * progress, behavior: 'instant' });
        dispatchEvent(new Event('scroll'));
        return window.step(time);
      }, [ms, ratio]);
      const name = width + '-' + label;
      const capture = async key => {
        hashes[key] = digest(await page.screenshot({ path: join(out, key + '.png') }));
      };
      if (data.audio) {
        await capture(name);
        // Produce an independent reference with only the button removed from layout.
        await page.evaluate(() => { document.querySelector('.origin-audio').hidden = true; });
      }
      await capture(name + '-silent');
      if (data.audio) await page.evaluate(() => { document.querySelector('.origin-audio').hidden = false; });
    }
    await page.close();
  }
  return hashes;
}

function medians(rows) {
  return Object.fromEntries(Object.keys(rows[0]).map(key => {
    const sorted = rows.map(r => r[key]).sort((a,b) => a - b);
    return [key, +sorted[Math.floor(sorted.length / 2)].toFixed(2)];
  }));
}

async function main() {
  assert(out && (!reference || resolve(reference) !== resolve(out)), 'Use a distinct output directory');
  assert(Number.isInteger(runs) && runs > 0 && runs % 2, 'Choose an odd number of runs');
  await mkdir(out, { recursive: true });
  const { preview } = await import('vite');
  const server = await preview({
    build: { outDir: resolve(process.env.BUILD_DIR || 'dist') },
    preview: { host: '127.0.0.1', port: 0 }
  });
  const url = server.resolvedUrls.local[0];
  const cold = [], warm = [], errors = [];
  let hashes, version;
  try {
    for (let i = 0; i < runs; i++) {
      const browser = await launch();
      try {
        version = browser.version();
        const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
        page.on('pageerror', e => errors.push(e.message));
        page.setDefaultTimeout(10000);
        await page.addInitScript(measureStartup);
        cold.push(await timedRun(page, url));
        warm.push(await timedRun(page, url));
        await page.close();
      } finally { await browser.close(); }
    }
    const renderer = await launch(true);
    try { hashes = await snapshots(renderer, url, errors); }
    finally { await renderer.close(); }
  } finally { await server.close(); }
  assert.deepEqual(errors, []);
  const medianMs = { cold: medians(cold), warm: medians(warm) };
  const report = { version, runs, medianMs, cold, warm, hashes };
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log({ version, runs, medianMs });
  if (reference) {
    const baseline = JSON.parse(await readFile(join(reference, 'report.json'), 'utf8'));
    assert.equal(baseline.version, version);
    assert.equal(baseline.runs, runs);
    const expected = Object.fromEntries(Object.entries(baseline.hashes)
      .filter(([name]) => !silent || /-(silent|markup)$/.test(name)));
    const mismatches = Object.keys(expected).filter(key => hashes[key] !== expected[key]);
    assert.deepEqual(mismatches, [], 'Changed snapshots: ' + mismatches.join(', '));
    assert.deepEqual(hashes, expected);
    console.log(Object.keys(hashes).length, 'matching hashes (screenshots and markup)');
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
