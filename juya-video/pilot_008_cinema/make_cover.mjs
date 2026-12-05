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
const outPng = path.join(BASE, 'out/封面_容城新区真相_1080x1440.png');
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

  const camMx = mercX(115.99), camMy = mercY(38.94), tilePx = 112, cy = 435;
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

  // 2. 电影深蓝渐变衬底
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, 'rgba(6, 13, 25, 0.52)');
  grad.addColorStop(0.32, 'rgba(6, 13, 25, 0.25)');
  grad.addColorStop(0.56, 'rgba(6, 13, 25, 0.80)');
  grad.addColorStop(0.76, 'rgba(6, 13, 25, 0.96)');
  grad.addColorStop(1.0, 'rgba(4, 9, 18, 0.99)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 3. 官方 WGS-84 三县境界发光叠加
  for (const id of ['rongcheng', 'xiongxian', 'anxin']) {
    const c = geo.counties[id];
    ctx.save();
    ctx.fillStyle = c.color;
    ctx.globalAlpha = id === 'rongcheng' ? 0.22 : 0.12;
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

  // 4. 在地图上标出 7 个评论区点名地标脉冲点
  const pts = [
    { n: '沙河村', lon: 115.870, lat: 39.030, c: '#FF6B4A' },
    { n: '龙湾镇', lon: 116.163, lat: 38.956, c: '#38BDF8' },
    { n: '鄚州',   lon: 116.044, lat: 38.860, c: '#38BDF8' },
    { n: '苟各庄', lon: 116.187, lat: 38.889, c: '#38BDF8' },
    { n: '七间房', lon: 116.065, lat: 38.810, c: '#38BDF8' },
    { n: '郭里口', lon: 116.012, lat: 38.932, c: '#2DD4BF' },
    { n: '王家寨', lon: 115.998, lat: 38.913, c: '#2DD4BF' },
  ];
  for (const pt of pts) {
    const p = projM(mercX(pt.lon), mercY(pt.lat));
    ctx.save();
    ctx.strokeStyle = pt.c; ctx.lineWidth = 2; ctx.globalAlpha = 0.65;
    ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1; ctx.fillStyle = pt.c;
    ctx.beginPath(); ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 5. 顶部角标
  ctx.save();
  ctx.fillStyle = 'rgba(7, 15, 29, 0.88)';
  rr(64, 54, 410, 48, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(224, 79, 51, 0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#E04F33';
  ctx.beginPath(); ctx.arc(90, 78, 7, 0, Math.PI * 2); ctx.fill();
  ctx.font = '800 24px ' + FONT; ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('2,259 份官网原文实测拆解', 110, 78);
  ctx.restore();

  // 6. 下半区高对比大字标题
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#E04F33';
  rr(64, 830, 72, 6, 3); ctx.fill();

  ctx.font = '800 32px ' + FONT;
  ctx.fillStyle = '#7DD3FC';
  ctx.fillText('全网刷屏调侃 · 评论区点名实查', 64, 886);

  ctx.font = '900 102px ' + FONT;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('真叫', 60, 1004);
  const w1 = ctx.measureText('真叫').width;
  ctx.fillStyle = '#FF5A36';
  ctx.fillText('“容城新区”？', 60 + w1, 1004);

  ctx.font = '900 72px ' + FONT;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText('3个反常识官方真相', 60, 1126);

  // 底部三标签条
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  rr(64, 1206, 952, 74, 10); ctx.fill();
  ctx.font = '800 28px ' + FONT;
  ctx.fillStyle = '#FCA5A5'; ctx.fillText('沙河村 0 份', 92, 1252);
  ctx.fillStyle = '#7DD3FC'; ctx.fillText('｜  任丘三镇 33 份', 310, 1252);
  ctx.fillStyle = '#5EEAD4'; ctx.fillText('｜  水区微改造', 646, 1252);

  ctx.font = '700 24px ' + FONT;
  ctx.fillStyle = 'rgba(148, 163, 184, 0.88)';
  ctx.fillText('淀边儿生活 · 评论区点名查原文 第02期', 64, 1365);
  ctx.restore();
};
</script></body></html>`);

await page.evaluate(async ([sat, geo]) => await window.drawCover(sat, geo), [satDataUrl, geoData]);
await page.locator('#c').screenshot({ path: outPng });
await browser.close();
console.log('COVER_SAVED:', outPng);
