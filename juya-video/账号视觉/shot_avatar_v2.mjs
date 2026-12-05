import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(path.resolve('../../juya-news-card/node_modules/playwright'));

const BASE = path.resolve('.');
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 1600, height: 1400 },
  deviceScaleFactor: 1,
});

await page.goto('file:///' + path.join(BASE, '抖音头像_v2.html').replace(/\\/g, '/'), { waitUntil: 'load' });
await page.waitForTimeout(300);

const targets = [
  ['#av-a', '头像_v2_A_雷达淀字.png'],
  ['#av-b', '头像_v2_B_流光徽标.png'],
  ['#av-c', '头像_v2_C_暖白红点.png'],
  ['#preview-v2', '预览对比图_v2.png'],
];

for (const [sel, fn] of targets) {
  const outPath = path.join(BASE, fn);
  await page.locator(sel).first().screenshot({ path: outPath });
  console.log('saved:', outPath);
}

await browser.close();
