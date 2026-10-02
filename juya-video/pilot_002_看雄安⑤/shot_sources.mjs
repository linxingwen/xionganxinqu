// 截图 v3：满幅固定浮层（fixed/1180宽/白底）承载 标题(居中)+日期(居中)+首段(限3行) —— 构造上保证居中
import {createRequire} from 'node:module';
import path from 'node:path';

const require = createRequire('C:/Users/jinx/Desktop/proj/xionganxinqu/juya-news-card/package.json');
const {chromium} = require('playwright');

const OUT = 'C:/Users/jinx/Desktop/proj/xionganxinqu/juya-video/pilot_002_看雄安⑤/remotion/public';
const PAGES = [
  ['src_gaotie.png', 'http://www.rmxiongan.com/n2/2026/0928/c383557-41709787.html'],
  ['src_youxian.png', 'http://www.rmxiongan.com/n2/2026/0930/c383557-41712660.html'],
  ['src_changhuxian.png', 'http://www.rmxiongan.com/n2/2026/0930/c383557-41711651.html'],
];

const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1180, height: 1200}, deviceScaleFactor: 1});
for (const [name, url] of PAGES) {
  try {
    await page.goto(url, {waitUntil: 'domcontentloaded', timeout: 45000});
    await page.waitForTimeout(2500);
    const h = await page.evaluate(() => {
      const h1s = Array.from(document.querySelectorAll('h1, .title, [class*="title"]'));
      const el = h1s.find(e => (e.textContent || '').trim().length > 8);
      if (!el) return null;
      const title = (el.textContent || '').trim().replace(/\s+/g, ' ');
      // 日期/来源：标题近邻含年份的短行
      let dateTxt = '';
      let node = el.nextElementSibling;
      for (let i = 0; i < 6 && node; i++, node = node.nextElementSibling) {
        const tx = (node.textContent || '').trim().replace(/\s+/g, ' ');
        if (/\d{4}年/.test(tx) && tx.length < 120) { dateTxt = tx.split('订阅')[0].split('收藏')[0].split('小字号')[0].replace(/[|｜]?\s*$/, '').trim(); break; }
      }
      // 正文首段（>40字的第一个 <p>）
      let lead = '';
      for (const p of document.querySelectorAll('p')) {
        const tx = (p.textContent || '').trim().replace(/\s+/g, ' ');
        if (tx.length > 40) { lead = tx; break; }
      }
      const overlay = document.createElement('div');
      overlay.style.cssText = 'box-sizing:border-box;position:fixed;top:0;left:0;width:1180px;background:#fff;z-index:2147483647;padding:70px 84px 46px;';
      const t = document.createElement('div');
      t.textContent = title;
      t.style.cssText = 'text-align:center;font-size:52px;font-weight:700;line-height:1.55;color:#1a1a1a;font-family:"Microsoft YaHei","PingFang SC",sans-serif;';
      overlay.appendChild(t);
      if (dateTxt) {
        const d = document.createElement('div');
        d.textContent = dateTxt;
        d.style.cssText = 'text-align:center;font-size:26px;color:#777;margin-top:30px;font-family:"Microsoft YaHei",sans-serif;';
        overlay.appendChild(d);
      }
      if (lead) {
        const b = document.createElement('div');
        b.textContent = lead;
        b.style.cssText = 'font-size:28px;line-height:1.8;color:#333;margin-top:44px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;text-align:justify;font-family:"Microsoft YaHei",sans-serif;';
        overlay.appendChild(b);
      }
      document.body.appendChild(overlay);
      // 绝杀原生浮动元素（右侧分享栏/回顶/吸顶条等一切 fixed/sticky，浮层自身除外）
      for (const e of document.querySelectorAll('*')) {
        if (e === overlay || overlay.contains(e)) continue;
        const cs = getComputedStyle(e);
        if (cs.position === 'fixed' || cs.position === 'sticky') e.style.display = 'none';
      }
      return overlay.getBoundingClientRect().height;
    });
    if (!h) { console.log('FAIL no-title', name); continue; }
    await page.screenshot({path: path.join(OUT, name), clip: {x: 0, y: 0, width: 1180, height: Math.ceil(h)}});
    console.log('OK', name, 'overlay h=', Math.round(h));
  } catch (e) {
    console.log('FAIL', name, String(e).slice(0, 120));
  }
}
await browser.close();
