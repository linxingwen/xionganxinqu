import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const BASE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(BASE, '../..');
const OUT_DIR = path.join(BASE, 'out');
fs.mkdirSync(OUT_DIR, { recursive: true });

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(ROOT, 'juya-news-card/node_modules/playwright'));

const geoData = JSON.parse(fs.readFileSync(path.join(ROOT, 'juya-video/assets/geo/three_counties_official.json'), 'utf8'));
const satUrl = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, 'juya-video/assets/satellite/newarea_wide.jpg')).toString('base64');

const FONT_CSS = `
@font-face { font-family: 'NotoSerifVF'; src: url('file:///C:/Windows/Fonts/NotoSerifSC-VF.ttf') format('truetype'); font-weight: 100 900; }
@font-face { font-family: 'NotoSansVF'; src: url('file:///C:/Windows/Fonts/NotoSansSC-VF.ttf') format('truetype'); font-weight: 100 900; }
@font-face { font-family: 'Bahn'; src: url('file:///C:/Windows/Fonts/bahnschrift.ttf') format('truetype'); font-weight: 100 900; }
@font-face { font-family: 'Cascadia'; src: url('file:///C:/Windows/Fonts/CascadiaMono.ttf') format('truetype'); font-weight: 200 800; }
`;

const LM_JS = `
const LM = {
  starnet:  { name: '中国星网总部', sub: '容城界内 · 边界北 438m', lon: 115.944037, lat: 39.028415 },
  huaneng:  { name: '中国华能总部', sub: '原安新界内 · 2025.10 迁驻', lon: 115.936472, lat: 39.010221 },
  sinochem: { name: '中国中化大厦', sub: '原安新界内 · 金芦苇地标', lon: 115.941024, lat: 39.009935 },
  minmetals:{ name: '中国矿产总部', sub: '原安新界内 · 大王镇渥城路', lon: 115.943467, lat: 39.010931 },
  guomao:   { name: '雄安国贸中心', sub: '原安新界内 · 综合门户', lon: 115.939296, lat: 39.010349 },
  jrd:      { name: '金融岛',       sub: '原安新界内 · 金融核心', lon: 115.956277, lat: 39.004829 },
};
const Z12_N = 4096, SAT_X0 = 3361, SAT_Y0 = 1560, SAT_TW = 13, SAT_TH = 16;
const mercX = (lon) => ((lon + 180) / 360) * Z12_N;
const mercY = (lat) => ((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2) * Z12_N;
const loadImg = (u) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
function traceCounty(ctx, c, projLL) {
  for (const poly of c.polygons) {
    for (const ring of poly) {
      ring.forEach(([lo, la], i) => {
        const p = projLL(lo, la);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
    }
  }
}
function drawCallout(ctx, projLL, lm, ox, oy, align, col) {
  const p = projLL(lm.lon, lm.lat);
  const ex = p.x + ox, ey = p.y + oy;
  ctx.save();
  ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fillStyle = col === '#E8C67D' ? 'rgba(232,198,125,0.26)' : 'rgba(125,211,252,0.22)'; ctx.fill();
  ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
  ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#05080F'; ctx.stroke();

  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + ox * 0.35, ey); ctx.lineTo(ex, ey);
  ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();

  const tx = align === 'right' ? ex - 8 : ex + 8;
  ctx.textAlign = align;
  ctx.shadowColor = 'rgba(0,0,0,0.96)'; ctx.shadowBlur = 12;
  ctx.textBaseline = 'bottom';
  ctx.font = '700 22px NotoSansVF, sans-serif'; ctx.fillStyle = '#FFFFFF';
  ctx.fillText(lm.name, tx, ey - 2);
  ctx.textBaseline = 'top';
  ctx.font = '600 16px Cascadia, NotoSansVF, sans-serif'; ctx.fillStyle = col;
  ctx.fillText(lm.sub, tx, ey + 3);
  ctx.restore();
}
`;

function htmlCoverPortrait() {
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><style>
${FONT_CSS}
*{margin:0;padding:0;box-sizing:border-box;}
body{width:1080px;height:1440px;background:#05080F;overflow:hidden;position:relative;color:#F8F7F3;font-family:'NotoSansVF',sans-serif;}
canvas{position:absolute;inset:0;width:1080px;height:1440px;}
.layer{position:absolute;inset:0;pointer-events:none;}
.mast{position:absolute;left:64px;right:64px;top:52px;}
.kicker{font-family:'Cascadia',monospace;font-size:16px;letter-spacing:2.2px;color:#E8C67D;display:flex;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.22);padding-bottom:12px;}
.h1{font-family:'NotoSerifVF',serif;font-weight:900;font-size:74px;line-height:1.12;margin-top:22px;text-shadow:0 6px 32px rgba(0,0,0,0.75);}
.h1 .gold{color:#E8C67D;}
.deck{font-size:24px;line-height:1.45;color:rgba(248,247,243,0.86);margin-top:14px;text-shadow:0 2px 16px rgba(0,0,0,0.9);}
.metrics{position:absolute;left:64px;right:64px;bottom:84px;display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid rgba(255,255,255,0.28);border-bottom:1px solid rgba(255,255,255,0.18);padding:20px 0;}
.mcol{padding-right:18px;}
.mcol:not(:first-child){padding-left:22px;border-left:1px solid rgba(255,255,255,0.18);}
.mnum{font-family:'Bahn',sans-serif;font-weight:700;font-size:52px;line-height:1;}
.mnum.gold{color:#E8C67D;} .mnum.blue{color:#7DD3FC;} .mnum.teal{color:#5EEAD4;}
.mnum span{font-size:24px;font-weight:500;color:rgba(248,247,243,0.78);margin-left:5px;}
.mlab{font-size:20px;font-weight:700;color:#F8F7F3;margin-top:8px;}
.msub{font-size:16px;color:rgba(248,247,243,0.62);margin-top:4px;}
.foot{position:absolute;left:64px;right:64px;bottom:34px;display:flex;justify-content:space-between;font-family:'Cascadia','NotoSansVF',sans-serif;font-size:14px;color:rgba(248,247,243,0.48);}
</style></head>
<body>
<canvas id="c" width="1080" height="1440"></canvas>
<div class="layer">
  <div class="mast">
    <div class="kicker"><span>VISUAL INVESTIGATION · EP.05</span><span>原三县公开行政底图实查</span></div>
    <div class="h1">“安新就在旁边站”？<br>叠上官方县界<span class="gold">看真相</span></div>
    <div class="deck">把卫星图放进原三县边界：星网与四高校在容城，华能、中化、矿产、国贸、金融岛全在安新，东翼雄县扛起雄安站与高新区。</div>
  </div>
  <div class="metrics">
    <div class="mcol"><div class="mnum gold">3<span>/ 4 家</span></div><div class="mlab">央企落入原安新</div><div class="msub">华能 · 中化 · 矿产 + 金融岛</div></div>
    <div class="mcol"><div class="mnum blue">4<span>所高校</span></div><div class="mlab">连同星网在原容城</div><div class="msub">管委会 · 容东 · 宣武医院</div></div>
    <div class="mcol"><div class="mnum teal">2<span>大枢纽</span></div><div class="mlab">雄安站+高新区在雄县</div><div class="msub">现启动区已归新区统管</div></div>
  </div>
  <div class="foot"><span>淀边儿生活 · 空间纪录片</span><span>卫星影像：Copernicus Sentinel-2 · 2025（EOX 制作）</span></div>
</div>
<script>
${LM_JS}
window.renderCover = async (satUrl, geo) => {
  await document.fonts.ready;
  const W = 1080, H = 1440;
  const ctx = document.getElementById('c').getContext('2d');
  const img = await loadImg(satUrl);
  const camMx = mercX(115.946), camMy = mercY(39.015), tilePx = 420, camCx = 540, camCy = 760;
  const projM = (mx, my) => ({ x: camCx + (mx - camMx) * tilePx, y: camCy + (my - camMy) * tilePx });
  const projLL = (lo, la) => projM(mercX(lo), mercY(la));

  const pTL = projM(SAT_X0, SAT_Y0);
  ctx.save(); ctx.filter = 'contrast(1.12) saturate(1.08) brightness(0.95)';
  ctx.drawImage(img, pTL.x, pTL.y, SAT_TW * tilePx, SAT_TH * tilePx); ctx.restore();

  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); traceCounty(ctx, geo.counties.anxin, projLL);
  ctx.fillStyle = 'rgba(5, 9, 17, 0.78)'; ctx.fill('evenodd'); ctx.restore();

  ctx.save(); ctx.beginPath(); traceCounty(ctx, geo.counties.rongcheng, projLL);
  ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(125,211,252,0.48)'; ctx.lineWidth = 1.8; ctx.stroke(); ctx.restore();

  ctx.save(); ctx.beginPath(); traceCounty(ctx, geo.counties.anxin, projLL);
  ctx.strokeStyle = '#E8C67D'; ctx.lineWidth = 3; ctx.shadowColor = '#E8C67D'; ctx.shadowBlur = 18; ctx.stroke(); ctx.restore();

  const gTop = ctx.createLinearGradient(0, 0, 0, 440);
  gTop.addColorStop(0.0, 'rgba(5,8,15,0.97)'); gTop.addColorStop(0.65, 'rgba(5,8,15,0.78)'); gTop.addColorStop(1.0, 'rgba(5,8,15,0)');
  ctx.fillStyle = gTop; ctx.fillRect(0, 0, W, 440);

  const gBot = ctx.createLinearGradient(0, 1020, 0, H);
  gBot.addColorStop(0.0, 'rgba(5,8,15,0)'); gBot.addColorStop(0.32, 'rgba(5,8,15,0.94)'); gBot.addColorStop(0.55, 'rgba(5,8,15,0.99)'); gBot.addColorStop(1.0, 'rgba(5,8,15,1)');
  ctx.fillStyle = gBot; ctx.fillRect(0, 1020, W, H - 1020);

  drawCallout(ctx, projLL, LM.starnet,   105, -42, 'left',  '#7DD3FC');
  drawCallout(ctx, projLL, LM.huaneng,  -100, -90, 'right', '#E8C67D');
  drawCallout(ctx, projLL, LM.sinochem,  -66, 128, 'right', '#E8C67D');
  drawCallout(ctx, projLL, LM.minmetals,  98, -28, 'left',  '#E8C67D');
  drawCallout(ctx, projLL, LM.jrd,        55, 118, 'left',  '#E8C67D');

  ctx.save(); ctx.font = '700 18px Cascadia, NotoSansVF'; ctx.shadowColor = '#000'; ctx.shadowBlur = 10;
  ctx.fillStyle = 'rgba(125,211,252,0.72)'; ctx.fillText('RONGCHENG · 原容城界（对比暗区）', 76, 470);
  ctx.fillStyle = '#E8C67D'; ctx.fillText('ANXIN DAWANG · 原安新大王镇聚光区', 76, 1030);
  ctx.restore();
};
</script></body></html>`;
}

function htmlCoverLandscape() {
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><style>
${FONT_CSS}
*{margin:0;padding:0;box-sizing:border-box;}
body{width:1440px;height:1080px;background:#05080F;overflow:hidden;position:relative;color:#F8F7F3;font-family:'NotoSansVF',sans-serif;}
canvas{position:absolute;inset:0;width:1440px;height:1080px;}
.left{position:absolute;left:64px;top:64px;bottom:60px;width:560px;display:flex;flex-direction:column;justify-content:space-between;pointer-events:none;}
.kicker{font-family:'Cascadia',monospace;font-size:16px;letter-spacing:2px;color:#E8C67D;border-bottom:1px solid rgba(255,255,255,0.22);padding-bottom:12px;}
.h1{font-family:'NotoSerifVF',serif;font-weight:900;font-size:56px;line-height:1.18;margin-top:26px;}
.h1 .gold{color:#E8C67D;}
.deck{font-size:22px;line-height:1.52;color:rgba(248,247,243,0.84);margin-top:22px;}
.list{border-top:1px solid rgba(255,255,255,0.24);margin-top:28px;}
.row{display:flex;align-items:baseline;gap:18px;padding:18px 0;border-bottom:1px solid rgba(255,255,255,0.14);}
.rnum{font-family:'Bahn',sans-serif;font-weight:700;font-size:44px;min-width:110px;line-height:1;}
.rnum.gold{color:#E8C67D;} .rnum.blue{color:#7DD3FC;} .rnum.teal{color:#5EEAD4;}
.rtxt b{display:block;font-size:21px;color:#F8F7F3;}
.rtxt span{display:block;font-size:15px;color:rgba(248,247,243,0.62);margin-top:4px;}
.foot{font-family:'Cascadia','NotoSansVF',sans-serif;font-size:14px;color:rgba(248,247,243,0.48);line-height:1.5;}
</style></head>
<body>
<canvas id="c" width="1440" height="1080"></canvas>
<div class="left">
  <div>
    <div class="kicker">VISUAL INVESTIGATION · EP.05</div>
    <div class="h1">“安新就在旁边站”？<br>叠上县界<span class="gold">看真相</span></div>
    <div class="deck">把原三县官方边界叠上卫星图：北翼容城承接星网与高校，南侧安新压着三家央企与金融岛，东翼雄县扛起高铁与高新区。</div>
    <div class="list">
      <div class="row"><div class="rnum gold">3/4</div><div class="rtxt"><b>首批央企落入原安新界内</b><span>华能 · 中化 · 矿产 + 国贸 + 金融岛</span></div></div>
      <div class="row"><div class="rnum blue">4 所</div><div class="rtxt"><b>疏解高校与星网在原容城</b><span>管委会 · 容东安置区 · 宣武医院</span></div></div>
      <div class="row"><div class="rnum teal">2 翼</div><div class="rtxt"><b>雄县东翼雄安站与高新区</b><span>现启动区早已破界归雄安新区统管</span></div></div>
    </div>
  </div>
  <div class="foot">淀边儿生活 · 口径：原三县公开行政底图叠加<br>卫星影像：Copernicus Sentinel-2 · 2025（EOX 制作）</div>
</div>
<script>
${LM_JS}
window.renderCover = async (satUrl, geo) => {
  await document.fonts.ready;
  const W = 1440, H = 1080;
  const ctx = document.getElementById('c').getContext('2d');
  const img = await loadImg(satUrl);
  const camMx = mercX(115.946), camMy = mercY(39.015), tilePx = 410, camCx = 1015, camCy = 545;
  const projM = (mx, my) => ({ x: camCx + (mx - camMx) * tilePx, y: camCy + (my - camMy) * tilePx });
  const projLL = (lo, la) => projM(mercX(lo), mercY(la));

  const pTL = projM(SAT_X0, SAT_Y0);
  ctx.save(); ctx.filter = 'contrast(1.12) saturate(1.08) brightness(0.95)';
  ctx.drawImage(img, pTL.x, pTL.y, SAT_TW * tilePx, SAT_TH * tilePx); ctx.restore();

  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); traceCounty(ctx, geo.counties.anxin, projLL);
  ctx.fillStyle = 'rgba(5, 9, 17, 0.78)'; ctx.fill('evenodd'); ctx.restore();

  ctx.save(); ctx.beginPath(); traceCounty(ctx, geo.counties.rongcheng, projLL);
  ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(125,211,252,0.50)'; ctx.lineWidth = 1.8; ctx.stroke(); ctx.restore();

  ctx.save(); ctx.beginPath(); traceCounty(ctx, geo.counties.anxin, projLL);
  ctx.strokeStyle = '#E8C67D'; ctx.lineWidth = 3; ctx.shadowColor = '#E8C67D'; ctx.shadowBlur = 18; ctx.stroke(); ctx.restore();

  const gLeft = ctx.createLinearGradient(420, 0, 740, 0);
  gLeft.addColorStop(0.0, 'rgba(5,8,15,1)'); gLeft.addColorStop(0.45, 'rgba(5,8,15,0.88)'); gLeft.addColorStop(1.0, 'rgba(5,8,15,0)');
  ctx.fillStyle = gLeft; ctx.fillRect(420, 0, 320, H);
  ctx.fillStyle = '#05080F'; ctx.fillRect(0, 0, 425, H);

  drawCallout(ctx, projLL, LM.starnet,    92, -46, 'left',  '#7DD3FC');
  drawCallout(ctx, projLL, LM.huaneng,   -84, -84, 'right', '#E8C67D');
  drawCallout(ctx, projLL, LM.sinochem,  -64, 125, 'right', '#E8C67D');
  drawCallout(ctx, projLL, LM.minmetals,  96, -24, 'left',  '#E8C67D');
  drawCallout(ctx, projLL, LM.jrd,        54, 118, 'left',  '#E8C67D');

  ctx.save(); ctx.font = '700 17px Cascadia, NotoSansVF'; ctx.shadowColor = '#000'; ctx.shadowBlur = 10;
  ctx.fillStyle = 'rgba(125,211,252,0.72)'; ctx.fillText('RONGCHENG · 原容城', 680, 72);
  ctx.fillStyle = '#E8C67D'; ctx.fillText('ANXIN DAWANG · 原安新聚光区', 680, 1020);
  ctx.restore();
};
</script></body></html>`;
}

const SCRATCH = path.join(os.tmpdir(), 'juya_cover_scratch');
fs.mkdirSync(SCRATCH, { recursive: true });

const browser = await chromium.launch({ headless: true });

async function renderOne(name, html, w, h, outFile) {
  const hp = path.join(SCRATCH, `${name}.html`);
  fs.writeFileSync(hp, html, 'utf8');
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.goto('file:///' + hp.replace(/\\/g, '/'), { waitUntil: 'load' });
  await page.evaluate(([s, g]) => window.renderCover(s, g), [satUrl, geoData]);
  await page.waitForTimeout(200);
  const outPath = path.join(OUT_DIR, outFile);
  await page.screenshot({ path: outPath });
  await page.close();
  console.log('Saved cover:', outPath);
}

await renderOne('ep5_cover_3x4', htmlCoverPortrait(), 1080, 1440, '封面_三县县界实查_1080x1440.png');
await renderOne('ep5_cover_4x3', htmlCoverLandscape(), 1440, 1080, '封面_三县县界实查_1440x1080.png');
await browser.close();
