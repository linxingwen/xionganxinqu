// 竖屏场景卡截图：node video_shot.js <in.html> <out.png>
// 复用 juya-news-card 的 playwright；viewport 1200×2000 规避 cover_shot.js 的 1000×1000 限制
const { createRequire } = require('node:module');
const req = createRequire('C:/Users/jinx/Desktop/AI知识图谱+智能体/juya-news-card/package.json');
const { chromium } = req('playwright');
const path = require('node:path');

(async () => {
  const [inHtml, outPng] = process.argv.slice(2);
  if (!inHtml || !outPng) { console.error('usage: node video_shot.js <in.html> <out.png>'); process.exit(1); }
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 2000 }, deviceScaleFactor: 1 });
  await page.goto('file:///' + path.resolve(inHtml).replace(/\\/g, '/'));
  await page.waitForTimeout(600);
  await page.locator('#cover').screenshot({ path: outPng });
  await browser.close();
  console.log('saved: ' + outPng);
})();
