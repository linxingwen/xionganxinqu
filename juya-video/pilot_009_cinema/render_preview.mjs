import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const BASE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(BASE, '../..');
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(ROOT, 'juya-news-card/node_modules/playwright'));

const OUT_DIR = path.join(BASE, 'out');
fs.mkdirSync(OUT_DIR, { recursive: true });

const timeline = JSON.parse(fs.readFileSync(path.join(BASE, 'timeline.json'), 'utf8'));
const geoData = JSON.parse(fs.readFileSync(path.join(BASE, '../assets/geo/three_counties_official.json'), 'utf8'));
const satDataUrl = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(BASE, '../assets/satellite/newarea_wide.jpg')).toString('base64');

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 1080, height: 1920 },
  deviceScaleFactor: 1,
});

const sceneUrl = 'file:///' + path.join(BASE, 'scene.html').replace(/\\/g, '/');
await page.goto(sceneUrl, { waitUntil: 'load' });
await page.evaluate(
  async ([tl, sat, geo]) => {
    await window.__initCinema(tl, sat, geo);
  },
  [timeline, satDataUrl, geoData]
);

const sents = timeline.sentences;
const sampleTimes = sents.map((s, idx) => {
  if (idx === 0) return 0.25;
  return Number(((s.a + s.b) * 0.5).toFixed(2));
});

for (let i = 0; i < sampleTimes.length; i++) {
  const t = sampleTimes[i];
  const dataUrl = await page.evaluate((sec) => window.renderAt(sec), t);
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const outPath = path.join(OUT_DIR, `preview_act${i}.png`);
  fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
  console.log(`Saved ${outPath} @ t=${t}s`);
}

await browser.close();
