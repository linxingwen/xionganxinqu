import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const BASE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(BASE, '../..');
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(ROOT, 'juya-news-card/node_modules/playwright'));

const geoData = JSON.parse(fs.readFileSync(path.join(BASE, '../assets/geo/three_counties_official.json'), 'utf8'));
const k1Axis = JSON.parse(fs.readFileSync(path.join(BASE, 'k1_true_axis.json'), 'utf8'));
const k1East = JSON.parse(fs.readFileSync(path.join(BASE, 'k1_east_ext.json'), 'utf8'));
const satDataUrl = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(BASE, '../assets/satellite/newarea_wide.jpg')).toString('base64');

const outVert = path.join(BASE, 'out/封面_K1快速路实查_v2_1080x1440.png');
const outHoriz = path.join(BASE, 'out/封面_K1快速路实查_v2_1440x1080.png');
fs.mkdirSync(path.dirname(outVert), { recursive: true });

const browser = await chromium.launch({ headless: true });

async function renderCover({ width, height, mode, outPath }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(`<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><style>*{margin:0;padding:0;}</style></head>
<body style="background:#050B14;">
<canvas id="c" width="${width}" height="${height}"></canvas>
<script>
window.drawCover = async (satUrl, geo, axis, east, mode) => {
  const W = ${width}, H = ${height};
  const ctx = document.getElementById('c').getContext('2d');
  const FONT = "'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif";

  const Z12_N = 4096, SAT_X0 = 3361, SAT_Y0 = 1560, SAT_TW = 13, SAT_TH = 16;
  const mercX = (lon) => ((lon + 180) / 360) * Z12_N;
  const mercY = (lat) => ((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2) * Z12_N;

  const isH = mode === 'horiz';
  const camMx = mercX(isH ? 116.122 : 116.148);
  const camMy = mercY(isH ? 39.044 : 39.042);
  const tilePx = isH ? 360 : 340;
  const camCx = isH ? W * 0.65 : W * 0.50;
  const camCy = isH ? H * 0.45 : H * 0.30;
  const projM = (mx, my) => ({ x: camCx + (mx - camMx) * tilePx, y: camCy + (my - camMy) * tilePx });
  const projLL = (lo, la) => projM(mercX(lo), mercY(la));

  const rr = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x+r, y); ctx.lineTo(x+w-r, y); ctx.quadraticCurveTo(x+w, y, x+w, y+r);
    ctx.lineTo(x+w, y+h-r); ctx.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
    ctx.lineTo(x+r, y+h); ctx.quadraticCurveTo(x, y+h, x, y+h-r);
    ctx.lineTo(x, y+r); ctx.quadraticCurveTo(x, y, x+r, y);
    ctx.closePath();
  };

  // 1. 卫星底图
  const img = new Image(); img.src = satUrl; await img.decode();
  const pTL = projM(SAT_X0, SAT_Y0);
  ctx.drawImage(img, pTL.x, pTL.y, SAT_TW * tilePx, SAT_TH * tilePx);

  // 2. 梯度衬底（竖版下压暗，横版左压暗）
  if (isH) {
    const gL = ctx.createLinearGradient(0, 0, W, 0);
    gL.addColorStop(0.0, 'rgba(5, 11, 22, 0.96)');
    gL.addColorStop(0.42, 'rgba(5, 11, 22, 0.88)');
    gL.addColorStop(0.62, 'rgba(5, 11, 22, 0.28)');
    gL.addColorStop(1.0, 'rgba(5, 11, 22, 0.36)');
    ctx.fillStyle = gL;
    ctx.fillRect(0, 0, W, H);
    const gB = ctx.createLinearGradient(0, H * 0.65, 0, H);
    gB.addColorStop(0.0, 'rgba(5, 11, 22, 0.0)');
    gB.addColorStop(1.0, 'rgba(4, 9, 18, 0.92)');
    ctx.fillStyle = gB;
    ctx.fillRect(0, H * 0.65, W, H * 0.35);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0.0, 'rgba(6, 13, 25, 0.48)');
    grad.addColorStop(0.28, 'rgba(6, 13, 25, 0.18)');
    grad.addColorStop(0.54, 'rgba(6, 13, 25, 0.84)');
    grad.addColorStop(0.74, 'rgba(6, 13, 25, 0.96)');
    grad.addColorStop(1.0, 'rgba(4, 9, 18, 0.99)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  // 3. 官方 WGS-84 三县边界（聚焦雄县）
  for (const id of ['rongcheng', 'xiongxian', 'anxin']) {
    const c = geo.counties[id];
    ctx.save();
    ctx.fillStyle = c.color;
    ctx.globalAlpha = id === 'xiongxian' ? 0.14 : 0.04;
    for (const poly of c.polygons) for (const ring of poly) {
      ctx.beginPath();
      ring.forEach(([lo, la], i) => {
        const p = projLL(lo, la);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = id === 'xiongxian' ? 0.92 : 0.35;
    ctx.strokeStyle = c.color;
    ctx.lineWidth = id === 'xiongxian' ? 4.2 : 2.0;
    ctx.shadowColor = c.color;
    ctx.shadowBlur = id === 'xiongxian' ? 12 : 4;
    for (const poly of c.polygons) for (const ring of poly) {
      ctx.beginPath();
      ring.forEach(([lo, la], i) => {
        const p = projLL(lo, la);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
  }

  // 4. 高德实测 K1 / 涞河谷快速路斜线 + 东延支线 + 路南中试基地二期
  const zonePts = [
    [116.1560, 39.0392], [116.1755, 39.0385], [116.1750, 39.0308], [116.1558, 39.0312]
  ].map(([lo, la]) => projLL(lo, la));
  ctx.save();
  ctx.beginPath();
  zonePts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath();
  ctx.fillStyle = 'rgba(224, 79, 51, 0.30)'; ctx.fill();
  ctx.strokeStyle = '#FF6B4A'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 5]); ctx.stroke();
  ctx.restore();

  const eastPts = east.polylineWgs84.map(([lo, la]) => projLL(lo, la));
  ctx.save();
  ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 4.2;
  ctx.shadowColor = '#38BDF8'; ctx.shadowBlur = 10;
  ctx.beginPath(); eastPts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.stroke();
  ctx.restore();

  const k1Pts = axis.polylineWgs84.map(([lo, la]) => projLL(lo, la));
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.32)'; ctx.lineWidth = 14;
  ctx.beginPath(); k1Pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.stroke();
  ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 5.5;
  ctx.shadowColor = '#FACC15'; ctx.shadowBlur = 12;
  ctx.beginPath(); k1Pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.stroke();
  ctx.restore();

  // 5. 高德实测 WGS-84 精准点位
  const pts = [
    { n: '皮家营互通', lon: 116.100175, lat: 39.062407, c: '#FACC15', dx: -14, dy: -36, al: 'right' },
    { n: '东河营村',   lon: 116.123028, lat: 39.050085, c: '#F59E0B', dx: -14, dy: 38,  al: 'right' },
    { n: '雄安站',     lon: 116.153656, lat: 39.055739, c: '#38BDF8', dx: 14,  dy: -34, al: 'left' },
    { n: '孤庄头(西)', lon: 116.159042, lat: 39.031846, c: '#FF6B4A', dx: -18, dy: 38,  al: 'right' },
    { n: '李林庄(东)', lon: 116.170428, lat: 39.032699, c: '#FF6B4A', dx: 6,   dy: 50,  al: 'left' },
    { n: '昝王庄·袁庄',lon: 116.192262, lat: 39.027512, c: '#38BDF8', dx: 20,  dy: -26, al: 'left' },
  ];
  for (const pt of pts) {
    const p = projLL(pt.lon, pt.lat);
    ctx.save();
    ctx.strokeStyle = pt.c; ctx.lineWidth = 2; ctx.globalAlpha = 0.65;
    ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1; ctx.fillStyle = pt.c;
    ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
    const lx = p.x + pt.dx, ly = p.y + pt.dy;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.font = '800 20px ' + FONT;
    const tw = ctx.measureText(pt.n).width;
    const bw = tw + 20;
    const bx = pt.al === 'left' ? lx : lx - bw;
    ctx.fillStyle = 'rgba(5, 11, 22, 0.92)';
    rr(bx, ly - 16, bw, 32, 8); ctx.fill();
    ctx.strokeStyle = pt.c; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(pt.n, bx + bw * 0.5, ly);
    ctx.restore();
  }

  // 6. 角标与主标题构图
  if (isH) {
    // 4:3 横版构图：左侧文字核心区，右侧地图实景完整展开
    ctx.save();
    ctx.fillStyle = 'rgba(7, 15, 29, 0.92)';
    rr(56, 62, 430, 48, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath(); ctx.arc(82, 86, 7, 0, Math.PI * 2); ctx.fill();
    ctx.font = '800 22px ' + FONT; ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('雄县 6 份官网原文 · 高德实测坐标', 100, 86);

    ctx.textBaseline = 'top';
    ctx.fillStyle = '#E04F33';
    rr(56, 220, 76, 7, 3); ctx.fill();

    ctx.font = '800 28px ' + FONT; ctx.fillStyle = '#7DD3FC';
    ctx.fillText('雄县大营—昝岗一线实查', 56, 250);

    ctx.font = '900 94px ' + FONT; ctx.fillStyle = '#FFFFFF';
    ctx.fillText('K1 快速路', 52, 306);

    ctx.font = '900 84px ' + FONT; ctx.fillStyle = '#FF5A36';
    ctx.fillText('还拆不拆？', 52, 418);

    // 竖列核心数据胶囊
    const badges = [
      { k: 'K1 主线近四年新增', v: '0 条', c: '#FCA5A5' },
      { k: '接 K1 支线（5 村）', v: '12.43 公顷', c: '#7DD3FC' },
      { k: '路南中试基地二期', v: '39.06 公顷', c: '#FBBF24' },
    ];
    badges.forEach((b, i) => {
      const y = 556 + i * 96;
      ctx.fillStyle = 'rgba(10, 19, 36, 0.88)';
      rr(56, y, 540, 78, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.font = '700 23px ' + FONT; ctx.fillStyle = '#CBD5E1';
      ctx.fillText(b.k, 80, y + 26);
      ctx.textAlign = 'right';
      ctx.font = '900 34px ' + FONT; ctx.fillStyle = b.c;
      ctx.fillText(b.v, 572, y + 22);
      ctx.textAlign = 'left';
    });

    // 右上角斜线图例
    ctx.fillStyle = 'rgba(5, 11, 22, 0.90)';
    rr(880, 62, 504, 46, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(902, 85); ctx.lineTo(942, 85); ctx.stroke();
    ctx.font = '800 20px ' + FONT; ctx.fillStyle = '#FEF08A';
    ctx.textBaseline = 'middle';
    ctx.fillText('K1 实景：涞河谷快速路（皮家营→雄安站南）', 954, 85);
    ctx.textBaseline = 'top';

    ctx.font = '700 22px ' + FONT; ctx.fillStyle = 'rgba(203, 213, 225, 0.86)';
    ctx.fillText('淀边儿生活 · 空间纪录片 #03 · 卫星影像：Copernicus Sentinel-2 · 2025（EOX 制作）', 56, 1004);
    ctx.restore();
  } else {
    // 3:4 竖版构图
    ctx.save();
    ctx.fillStyle = 'rgba(7, 15, 29, 0.90)';
    rr(64, 54, 468, 48, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath(); ctx.arc(90, 78, 7, 0, Math.PI * 2); ctx.fill();
    ctx.font = '800 22px ' + FONT; ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('雄县 6 份原文 · 高德实测坐标对齐', 110, 78);

    ctx.fillStyle = 'rgba(5, 11, 22, 0.88)';
    rr(558, 54, 458, 48, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(576, 78); ctx.lineTo(612, 78); ctx.stroke();
    ctx.font = '800 19px ' + FONT; ctx.fillStyle = '#FEF08A';
    ctx.fillText('K1 实景：涞河谷快速路（西北→东南）', 622, 78);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#E04F33';
    rr(64, 822, 72, 6, 3); ctx.fill();

    ctx.font = '800 32px ' + FONT; ctx.fillStyle = '#7DD3FC';
    ctx.fillText('实测坐标复核 · 雄县大营—昝岗一线', 64, 878);

    ctx.font = '900 106px ' + FONT; ctx.fillStyle = '#FFFFFF';
    ctx.fillText('K1 快速路', 60, 998);

    ctx.font = '900 94px ' + FONT; ctx.fillStyle = '#FF5A36';
    ctx.fillText('还拆不拆？', 60, 1118);

    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    rr(64, 1200, 952, 76, 10); ctx.fill();
    ctx.font = '800 28px ' + FONT;
    ctx.fillStyle = '#FCA5A5'; ctx.fillText('主线 0 新增', 94, 1246);
    ctx.fillStyle = '#7DD3FC'; ctx.fillText('｜  支线 12.43 公顷', 284, 1246);
    ctx.fillStyle = '#FBBF24'; ctx.fillText('｜  路南园区 39.06 公顷', 600, 1246);

    ctx.font = '700 23px ' + FONT; ctx.fillStyle = 'rgba(148, 163, 184, 0.88)';
    ctx.fillText('淀边儿生活 · 空间纪录片 #03 · 卫星影像：Copernicus Sentinel-2 · 2025（EOX 制作）', 64, 1365);
    ctx.restore();
  }
};
</script></body></html>`);

  await page.evaluate(
    async ([sat, geo, axis, east, m]) => await window.drawCover(sat, geo, axis, east, m),
    [satDataUrl, geoData, k1Axis, k1East, mode]
  );
  await page.locator('#c').screenshot({ path: outPath });
  await page.close();
  console.log('COVER_SAVED:', outPath);
}

await renderCover({ width: 1080, height: 1440, mode: 'vert', outPath: outVert });
await renderCover({ width: 1440, height: 1080, mode: 'horiz', outPath: outHoriz });
await browser.close();
