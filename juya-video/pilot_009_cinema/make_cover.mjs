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
const outPng = path.join(BASE, 'out/封面_K1快速路实查_1080x1440.png');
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

  const camMx = mercX(116.165), camMy = mercY(39.035), tilePx = 225, cy = 415;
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

  // 2. 深蓝渐变衬底
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, 'rgba(6, 13, 25, 0.50)');
  grad.addColorStop(0.30, 'rgba(6, 13, 25, 0.22)');
  grad.addColorStop(0.54, 'rgba(6, 13, 25, 0.82)');
  grad.addColorStop(0.74, 'rgba(6, 13, 25, 0.96)');
  grad.addColorStop(1.0, 'rgba(4, 9, 18, 0.99)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 3. 官方 WGS-84 三县边界（聚焦雄县）
  for (const id of ['rongcheng', 'xiongxian', 'anxin']) {
    const c = geo.counties[id];
    ctx.save();
    ctx.fillStyle = c.color;
    ctx.globalAlpha = id === 'xiongxian' ? 0.16 : 0.05;
    for (const poly of c.polygons) for (const ring of poly) {
      ctx.beginPath();
      ring.forEach(([lo, la], i) => {
        const p = projM(mercX(lo), mercY(la));
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = id === 'xiongxian' ? 0.95 : 0.35;
    ctx.strokeStyle = c.color;
    ctx.lineWidth = id === 'xiongxian' ? 4.5 : 2.2;
    ctx.shadowColor = c.color;
    ctx.shadowBlur = id === 'xiongxian' ? 14 : 4;
    for (const poly of c.polygons) for (const ring of poly) {
      ctx.beginPath();
      ring.forEach(([lo, la], i) => {
        const p = projM(mercX(lo), mercY(la));
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
  }

  // 4. 路南中试基地二期示意片区 + 支线 + K1 走廊发光线
  const zonePts = [
    [116.156, 39.040], [116.181, 39.038], [116.183, 39.022], [116.155, 39.024]
  ].map(([lo, la]) => projM(mercX(lo), mercY(la)));
  ctx.save();
  ctx.beginPath();
  zonePts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath();
  ctx.fillStyle = 'rgba(224, 79, 51, 0.28)';
  ctx.fill();
  ctx.strokeStyle = '#FF6B4A';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.restore();

  const branchPts = [
    [116.176, 39.045], [116.184, 39.030], [116.196, 39.024]
  ].map(([lo, la]) => projM(mercX(lo), mercY(la)));
  ctx.save();
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 4;
  ctx.shadowColor = '#38BDF8';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  branchPts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.stroke();
  ctx.restore();

  const k1Pts = [
    [116.055, 39.038], [116.100, 39.046], [116.1275, 39.0508], [116.1532, 39.0500], [116.176, 39.045], [116.228, 39.046]
  ].map(([lo, la]) => projM(mercX(lo), mercY(la)));
  ctx.save();
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 10;
  ctx.globalAlpha = 0.28;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); k1Pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#7DD3FC';
  ctx.lineWidth = 4.5;
  ctx.shadowColor = '#38BDF8'; ctx.shadowBlur = 14;
  ctx.beginPath(); k1Pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.stroke();
  ctx.restore();

  // 5. 核心地标锚点
  const pts = [
    { n: '东河营村', lon: 116.1275, lat: 39.0508, c: '#F59E0B', dx: -14, dy: -34, al: 'right' },
    { n: '雄安站',   lon: 116.1532, lat: 39.0557, c: '#38BDF8', dx: 14,  dy: -34, al: 'left' },
    { n: '孤庄头村', lon: 116.1611, lat: 39.0306, c: '#FF6B4A', dx: -14, dy: 34,  al: 'right' },
    { n: '李林庄村', lon: 116.1740, lat: 39.0320, c: '#FF6B4A', dx: 16,  dy: -24, al: 'left' },
    { n: '昝王庄·袁庄', lon: 116.1920, lat: 39.0260, c: '#38BDF8', dx: 16, dy: 34, al: 'left' },
  ];
  for (const pt of pts) {
    const p = projM(mercX(pt.lon), mercY(pt.lat));
    ctx.save();
    ctx.strokeStyle = pt.c; ctx.lineWidth = 2; ctx.globalAlpha = 0.65;
    ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1; ctx.fillStyle = pt.c;
    ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
    const lx = p.x + pt.dx, ly = p.y + pt.dy;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.font = '800 22px ' + FONT;
    const tw = ctx.measureText(pt.n).width;
    const bw = tw + 22;
    const bx = pt.al === 'left' ? lx : lx - bw;
    ctx.fillStyle = 'rgba(5, 11, 22, 0.90)';
    rr(bx, ly - 17, bw, 34, 8); ctx.fill();
    ctx.strokeStyle = pt.c; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(pt.n, bx + bw * 0.5, ly);
    ctx.restore();
  }

  // 6. 顶部角标
  ctx.save();
  ctx.fillStyle = 'rgba(7, 15, 29, 0.88)';
  rr(64, 54, 412, 48, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(224, 79, 51, 0.75)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#E04F33';
  ctx.beginPath(); ctx.arc(90, 78, 7, 0, Math.PI * 2); ctx.fill();
  ctx.font = '800 24px ' + FONT; ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('雄县官网 6 份原始档案实查', 110, 78);
  ctx.restore();

  // 7. 下半区高对比主标题与核心数据胶囊
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#E04F33';
  rr(64, 822, 72, 6, 3); ctx.fill();

  ctx.font = '800 32px ' + FONT;
  ctx.fillStyle = '#7DD3FC';
  ctx.fillText('评论区实查 · 雄县昝岗—大营一线', 64, 878);

  ctx.font = '900 106px ' + FONT;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('K1 快速路', 60, 998);

  ctx.font = '900 94px ' + FONT;
  ctx.fillStyle = '#FF5A36';
  ctx.fillText('还拆不拆？', 60, 1118);

  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  rr(64, 1200, 952, 76, 10); ctx.fill();
  ctx.font = '800 28px ' + FONT;
  ctx.fillStyle = '#FCA5A5'; ctx.fillText('主线 0 新增', 94, 1246);
  ctx.fillStyle = '#7DD3FC'; ctx.fillText('｜  支线 12.43 公顷', 284, 1246);
  ctx.fillStyle = '#FBBF24'; ctx.fillText('｜  路南园区 39.06 公顷', 600, 1246);

  ctx.font = '700 24px ' + FONT;
  ctx.fillStyle = 'rgba(148, 163, 184, 0.88)';
  ctx.fillText('淀边儿生活 · 空间纪录片 #03 · 卫星影像 Copernicus Sentinel-2 (EOX)', 64, 1365);
  ctx.restore();
};
</script></body></html>`);

await page.evaluate(async ([sat, geo]) => await window.drawCover(sat, geo), [satDataUrl, geoData]);
await page.locator('#c').screenshot({ path: outPng });
await browser.close();
console.log('COVER_SAVED:', outPng);
