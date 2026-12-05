import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const BASE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(BASE, '../..');
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(ROOT, 'juya-news-card/node_modules/playwright'));

const OUT_DIR = path.join(BASE, 'out');
fs.mkdirSync(OUT_DIR, { recursive: true });

const TIMELINE_PATH = path.join(BASE, 'timeline_cinema.json');
const GEO_PATH = path.join(BASE, '../assets/geo/three_counties_official.json');
const AUDIO_PATH = path.join(BASE, 'mixed_audio.wav');
const OUT_MP4 = path.join(OUT_DIR, 'xiongan_nine_years_timelapse.mp4');

const timeline = JSON.parse(fs.readFileSync(TIMELINE_PATH, 'utf8'));
const geoData = JSON.parse(fs.readFileSync(GEO_PATH, 'utf8'));

const keys = ['wide_2017','wide_2019','wide_2020','wide_2022','wide_2023','wide_2025','wide_2026','zoom_2017','zoom_2026'];
const imgMap = {};
for (const k of keys) {
  imgMap[k] = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(BASE, `../assets/satellite/wayback/${k}.jpg`)).toString('base64');
}

const FPS = 60;
const TOTAL_SEC = timeline.duration;
const TOTAL_FRAMES = Math.ceil(TOTAL_SEC * FPS);

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 1080, height: 1920 },
  deviceScaleFactor: 1,
});

const sceneUrl = 'file:///' + path.join(BASE, 'scene.html').replace(/\\/g, '/');
await page.goto(sceneUrl, { waitUntil: 'load' });
await page.evaluate(
  async ([tl, imgs, geo]) => {
    await window.__initCinema(tl, imgs, geo);
  },
  [timeline, imgMap, geoData]
);

const ff = spawn(
  'ffmpeg',
  [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-framerate', String(FPS),
    '-i', 'pipe:0',
    '-i', AUDIO_PATH,
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-r', String(FPS),
    '-fps_mode', 'cfr',
    '-crf', '24',
    '-preset', 'medium',
    '-movflags', '+faststart',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-shortest',
    OUT_MP4,
  ],
  { stdio: ['pipe', 'inherit', 'inherit'] }
);

const ffDone = new Promise((resolve, reject) => {
  ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg exit ' + code))));
  ff.on('error', reject);
});

const t0 = Date.now();
for (let f = 0; f < TOTAL_FRAMES; f++) {
  const dataUrl = await page.evaluate((t) => window.renderAt(t), f / FPS);
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const buf = Buffer.from(b64, 'base64');
  if (!ff.stdin.write(buf)) {
    await new Promise((r) => ff.stdin.once('drain', r));
  }
  if (f % 400 === 0 || f === TOTAL_FRAMES - 1) {
    const pct = (((f + 1) / TOTAL_FRAMES) * 100).toFixed(0);
    console.log(`frame ${f + 1}/${TOTAL_FRAMES} (${pct}%) elapsed=${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
}
ff.stdin.end();
await ffDone;
await browser.close();

const st = fs.statSync(OUT_MP4);
console.log(`Rendered ${OUT_MP4} (${(st.size / 1048576).toFixed(2)} MB, ${TOTAL_SEC.toFixed(2)}s)`);
