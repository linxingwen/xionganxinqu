// 抖音头像出图：HTML 三方案 → 1080×1080 PNG + 圆形裁剪多尺寸对比图
// 依赖 juya-news-card 的 playwright（封面线现成浏览器）
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const require = createRequire('C:/Users/jinx/Desktop/proj/xionganxinqu/juya-news-card/package.json');
const {chromium} = require('playwright');

const dir = path.dirname(fileURLToPath(import.meta.url));
const out = (n) => path.join(dir, n);
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1320, height: 1200}, deviceScaleFactor: 1});
await page.goto(pathToFileURL(out('抖音头像.html')).href);
await page.waitForTimeout(700); // 字体/脚本就绪

for (const [id, name] of [['a', '头像A_淀字芦苇'], ['b', '头像B_淀边儿'], ['c', '头像C_芦苇落日'], ['sheet', '预览对比图']]) {
  await page.locator('#' + id).screenshot({path: out(name + '.png')});
  console.log('OK', name);
}
await browser.close();
