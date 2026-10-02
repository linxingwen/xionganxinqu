// 逐帧渲染动画场景卡：node frame_render.js <in.html> <outDir> <durationSec> <fps>
// 场景 HTML 必须暴露 window.__render(t)（纯函数，t=场景内秒）；每帧 evaluate 后截 #cover 区域
const { createRequire } = require('node:module');
const req = createRequire('C:/Users/jinx/Desktop/AI知识图谱+智能体/juya-news-card/package.json');
const { chromium } = req('playwright');
const path = require('node:path');
const fs = require('node:fs');

(async () => {
  const [inHtml, outDir, dur, fps] = process.argv.slice(2);
  if (!inHtml || !outDir || !dur || !fps) { console.error('usage: node frame_render.js <in.html> <outDir> <dur> <fps>'); process.exit(1); }
  const N = Math.round(parseFloat(dur) * parseFloat(fps));
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 2000 }, deviceScaleFactor: 1 });
  await page.goto('file:///' + path.resolve(inHtml).replace(/\\/g, '/'));
  await page.waitForTimeout(500);
  const clip = { x: 60, y: 40, width: 1080, height: 1920 };
  for (let i = 0; i < N; i++) {
    await page.evaluate(t => window.__render(t), i / parseFloat(fps));
    await page.screenshot({ path: path.join(outDir, `f_${String(i).padStart(5, '0')}.png`), clip });
    if (i % 60 === 0) console.log(`  frame ${i}/${N}`);
  }
  await browser.close();
  console.log(`saved ${N} frames -> ${outDir}`);
})();
