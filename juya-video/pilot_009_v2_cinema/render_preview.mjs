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
const k1Axis = JSON.parse(fs.readFileSync(path.join(BASE, 'k1_true_axis.json'), 'utf8'));
const k1East = JSON.parse(fs.readFileSync(path.join(BASE, 'k1_east_ext.json'), 'utf8'));
const satDataUrl = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(BASE, '../assets/satellite/newarea_wide.jpg')).toString('base64');

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 1080, height: 1920 },
  deviceScaleFactor: 1,
});

const sceneUrl = 'file:///' + path.join(BASE, 'scene.html').replace(/\\/g, '/');
await page.goto(sceneUrl, { waitUntil: 'load' });
await page.evaluate(
  async ([tl, sat, geo, axis, east]) => {
    await window.__initCinema(tl, sat, geo, axis, east);
  },
  [timeline, satDataUrl, geoData, k1Axis, k1East]
);

const sents = timeline.sentences;
const samples = [
  { name: 'preview_act0.png', t: 0.25 },
  { name: 'preview_act1.png', t: Number(((sents[1].a + sents[1].b) * 0.5).toFixed(2)) },
  { name: 'preview_act2.png', t: Number(((sents[2].a + sents[2].b) * 0.5).toFixed(2)) },
  { name: 'preview_act3a.png', t: Number((sents[3].a + (sents[3].b - sents[3].a) * 0.28).toFixed(2)) },
  { name: 'preview_act3b.png', t: Number((sents[3].a + (sents[3].b - sents[3].a) * 0.78).toFixed(2)) },
  { name: 'preview_act4.png', t: Number(((sents[4].a + sents[4].b) * 0.5).toFixed(2)) },
  { name: 'preview_act5.png', t: Number(((sents[5].a + sents[5].b) * 0.5).toFixed(2)) },
];

for (const item of samples) {
  const dataUrl = await page.evaluate((sec) => window.renderAt(sec), item.t);
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const outPath = path.join(OUT_DIR, item.name);
  fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
  console.log(`Saved ${outPath} @ t=${item.t}s`);
}

await browser.close();
