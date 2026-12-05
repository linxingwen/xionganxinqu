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

const TIMELINE_PATH = path.join(BASE, 'timeline.json');
const WORD_TS_PATH = path.join(BASE, 'word_timestamps.json');
const RAIL_PATH = path.join(BASE, 'rail_corridor_clean.json');
const SAT_PATH = path.join(BASE, '../assets/satellite/newarea_wide.jpg');
const GEO_PATH = path.join(BASE, '../assets/geo/three_counties_official.json');
const AUDIO_PATH = path.join(BASE, 'mixed_audio.wav');
const VO_PATH = path.join(BASE, 'vo.wav');

const OUT_FINAL = path.join(OUT_DIR, 'pilot_013_final.mp4');

const args = new Set(process.argv.slice(2));
const previewOnly = args.has('--preview');

const timeline = JSON.parse(fs.readFileSync(TIMELINE_PATH, 'utf8'));
const wordTs = fs.existsSync(WORD_TS_PATH) ? JSON.parse(fs.readFileSync(WORD_TS_PATH, 'utf8')) : null;
const railData = JSON.parse(fs.readFileSync(RAIL_PATH, 'utf8'));
const geoData = JSON.parse(fs.readFileSync(GEO_PATH, 'utf8'));
const satUrl = 'data:image/jpeg;base64,' + fs.readFileSync(SAT_PATH).toString('base64');

const FPS = 60;
const TOTAL_SEC = timeline.duration + 0.35;
const TOTAL_FRAMES = Math.ceil(TOTAL_SEC * FPS);

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 1080, height: 1920 },
  deviceScaleFactor: 1,
});

const sceneUrl = 'file:///' + path.join(BASE, 'scene.html').replace(/\\/g, '/');
await page.goto(sceneUrl, { waitUntil: 'load' });
await page.evaluate(
  async ([tl, wts, sat, rail, geo]) => {
    await window.__initCinema(tl, wts, sat, rail, geo);
  },
  [timeline, wordTs, satUrl, railData, geoData]
);

if (previewOnly) {
  const previewDir = path.join(BASE, 'out', 'previews');
  fs.mkdirSync(previewDir, { recursive: true });
  const sents = timeline.sentences || [];
  const sampleTimes = [0.05];
  for (const s of sents) {
    sampleTimes.push(Number(((s.a + s.b) * 0.5).toFixed(2)));
  }
  for (let i = 0; i < sampleTimes.length; i++) {
    const t = Math.min(sampleTimes[i], TOTAL_SEC - 0.05);
    await page.evaluate((sec) => window.renderAt(sec), t);
    const outPng = path.join(previewDir, `preview_${i}_t${t.toFixed(2)}.png`);
    await page.locator('#stage').screenshot({ path: outPng });
    console.log('Saved preview:', outPng);
  }
} else {
  const useAudio = fs.existsSync(AUDIO_PATH) ? AUDIO_PATH : VO_PATH;
  const ff = spawn(
    'ffmpeg',
    [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(FPS),
      '-i', 'pipe:0',
      '-i', useAudio,
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-r', String(FPS),
      '-fps_mode', 'cfr',
      '-crf', '21',
      '-preset', 'medium',
      '-movflags', '+faststart',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-shortest',
      OUT_FINAL,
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
    if (f % 300 === 0 || f === TOTAL_FRAMES - 1) {
      const pct = (((f + 1) / TOTAL_FRAMES) * 100).toFixed(0);
      console.log(
        `[pilot_013_final.mp4] frame ${f + 1}/${TOTAL_FRAMES} (${pct}%) elapsed=${((Date.now() - t0) / 1000).toFixed(1)}s`
      );
    }
  }
  ff.stdin.end();
  await ffDone;
  const st = fs.statSync(OUT_FINAL);
  console.log(`Rendered ${OUT_FINAL} (${(st.size / 1048576).toFixed(2)} MB, ${TOTAL_SEC.toFixed(2)}s)`);
}

await browser.close();
