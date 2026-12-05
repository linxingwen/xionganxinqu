import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const BASE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(BASE, '../..');
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(ROOT, 'juya-news-card/node_modules/playwright'));

const geoData = JSON.parse(fs.readFileSync(path.join(BASE, '../assets/geo/three_counties_official.json'), 'utf8'));
const satDataUrl = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(BASE, '../assets/satellite/newarea_wide.jpg')).toString('base64');
const outPng = path.join(BASE, 'out/封面_雄安三县征地_1080x1440.png');
fs.mkdirSync(path.dirname(outPng), { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1080, height: 1440 }, deviceScaleFactor: 1 });

await page.setContent(`<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><style>*{margin:0;padding:0;}</style></head>
<body style="background:#050B14;">
<canvas id="c" width="1080" height="1440"></canvas>
<script>
window.drawCover = async (satUrl, geo) => {
  const W = 1080, H = 1440;
  const ctx = document.getElementById('c').getContext('2d');
  const FONT = "'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif";

  const Z12_N = 4096, SAT_X0 = 3361, SAT_Y0 = 1560, SAT_TW = 13, SAT_TH = 16;
  const mercX = (lon) => ((lon + 180) / 360) * Z12_N;
  const mercY = (lat) => ((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2) * Z12_N;

  const camMx = mercX(115.98), camMy = mercY(38.94), tilePx = 110, cy = 445;
  const projM = (mx, my) => ({ x: W * 0.5 + (mx - camMx) * tilePx, y: cy + (my - camMy) * tilePx });

  const rr = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x+r, y); ctx.lineTo(x+w-r, y); ctx.quadraticCurveTo(x+w, y, x+w, y+r);
    ctx.lineTo(x+w, y+h-r); ctx.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
    ctx.lineTo(x+r, y+h); ctx.quadraticCurveTo(x, y+h, x, y+h-r);
    ctx.lineTo(x, y+r); ctx.quadraticCurveTo(x, y, x+r, y);
    ctx.closePath();
  };

  // 1. Sentinel-2 卫星底图
  const img = new Image(); img.src = satUrl; await img.decode();
  const pTL = projM(SAT_X0, SAT_Y0);
  ctx.drawImage(img, pTL.x, pTL.y, SAT_TW * tilePx, SAT_TH * tilePx);

  // 2. 下半区电影深蓝渐变衬底（保住上方三县全景透亮，下方文字极致高对比）
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, 'rgba(6, 13, 25, 0.55)');
  grad.addColorStop(0.32, 'rgba(6, 13, 25, 0.28)');
  grad.addColorStop(0.56, 'rgba(6, 13, 25, 0.78)');
  grad.addColorStop(0.76, 'rgba(6, 13, 25, 0.96)');
  grad.addColorStop(1.0, 'rgba(4, 9, 18, 0.99)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 3. 官方 WGS-84 三县境界发光叠加
  for (const id of ['rongcheng', 'xiongxian', 'anxin']) {
    const c = geo.counties[id];
    ctx.save();
    ctx.fillStyle = c.color;
    ctx.globalAlpha = id === 'rongcheng' ? 0.20 : 0.11;
    for (const poly of c.polygons) for (const ring of poly) {
      ctx.beginPath();
      ring.forEach(([lo, la], i) => {
        const p = projM(mercX(lo), mercY(la));
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 0.98;
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 4.5;
    ctx.shadowColor = c.color;
    ctx.shadowBlur = 14;
    for (const poly of c.polygons) for (const ring of poly) {
      ctx.beginPath();
      ring.forEach(([lo, la], i) => {
        const p = projM(mercX(lo), mercY(la));
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath(); ctx.stroke();
    }
    ctx.restore();

    const cp = projM(mercX(c.centroid[0]), mercY(c.centroid[1]));
    ctx.save();
    ctx.font = '800 24px ' + FONT;
    const lbl = c.name;
    const tw = ctx.measureText(lbl).width;
    ctx.fillStyle = 'rgba(5,11,22,0.88)';
    rr(cp.x - tw * 0.5 - 14, cp.y - 18, tw + 28, 36, 8); ctx.fill();
    ctx.strokeStyle = c.color; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(lbl, cp.x, cp.y);
    ctx.restore();
  }

  // 4. 顶部角标
  ctx.save();
  ctx.fillStyle = 'rgba(7, 15, 29, 0.85)';
  rr(64, 56, 360, 48, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(224, 79, 51, 0.65)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#E04F33';
  ctx.beginPath(); ctx.arc(90, 80, 7, 0, Math.PI * 2); ctx.fill();
  ctx.font = '800 24px ' + FONT; ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('三县官网 673 份公告实测', 110, 80);
  ctx.restore();

  // 5. 下半区巨型高反差标题（手机小图一目了然）
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#E04F33';
  rr(64, 830, 68, 6, 3); ctx.fill();

  ctx.font = '800 32px ' + FONT;
  ctx.fillStyle = '#7DD3FC';
  ctx.fillText('同样叫雄安征地，面积相差 37,250 倍', 64, 886);

  // 主视觉巨字：0.2 亩 vs 7,450 亩
  ctx.font = '900 108px ' + FONT;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('0.2亩', 60, 1008);
  const w1 = ctx.measureText('0.2亩').width;
  ctx.font = '800 54px ' + FONT;
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('VS', 60 + w1 + 18, 1002);
  const w2 = ctx.measureText('VS').width;
  ctx.font = '900 108px ' + FONT;
  ctx.fillStyle = '#FF5A36';
  ctx.fillText('7,450亩', 60 + w1 + w2 + 36, 1008);

  // 副主标：三个完全不同的雄安
  ctx.font = '900 84px ' + FONT;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('看懂三个不同的雄安', 60, 1138);

  // 三县一句话概括条
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  rr(64, 1212, 952, 74, 10); ctx.fill();
  ctx.font = '700 29px ' + FONT;
  ctx.fillStyle = '#FCA5A5'; ctx.fillText('容城 93.4%征收', 90, 1258);
  ctx.fillStyle = '#7DD3FC'; ctx.fillText('·  雄县 22次切片', 356, 1258);
  ctx.fillStyle = '#5EEAD4'; ctx.fillText('·  安新 92.3%治水', 640, 1258);

  // 底部品牌
  ctx.font = '700 24px ' + FONT;
  ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
  ctx.fillText('淀边儿生活 · 官方县界 × 卫星图实景解码', 64, 1365);
  ctx.restore();
};
</script></body></html>`);

await page.evaluate(async ([sat, geo]) => await window.drawCover(sat, geo), [satDataUrl, geoData]);
await page.locator('#c').screenshot({ path: outPng });
await browser.close();
console.log('COVER_SAVED:', outPng);
