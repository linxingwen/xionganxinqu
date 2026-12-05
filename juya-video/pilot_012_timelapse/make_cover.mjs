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

const zoom2017 = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(BASE, '../assets/satellite/wayback/zoom_2017.jpg')).toString('base64');
const zoom2026 = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(BASE, '../assets/satellite/wayback/zoom_2026.jpg')).toString('base64');

const FONT_CSS = `
@font-face { font-family: 'NotoSerifVF'; src: url('file:///C:/Windows/Fonts/NotoSerifSC-VF.ttf') format('truetype'); font-weight: 100 900; }
@font-face { font-family: 'NotoSansVF'; src: url('file:///C:/Windows/Fonts/NotoSansSC-VF.ttf') format('truetype'); font-weight: 100 900; }
@font-face { font-family: 'Bahn'; src: url('file:///C:/Windows/Fonts/bahnschrift.ttf') format('truetype'); font-weight: 100 900; }
@font-face { font-family: 'Cascadia'; src: url('file:///C:/Windows/Fonts/CascadiaMono.ttf') format('truetype'); font-weight: 200 800; }
`;

const COMMON_JS = `
const ZOOM_SPEC = { z: 15, x0: 26934, y0: 12516, tw: 7, th: 8 };
const mercX = (lon) => ((lon + 180) / 360) * Math.pow(2, 15);
const mercY = (lat) => ((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2) * Math.pow(2, 15);
const loadImg = (u) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });

const LM = {
  xiaowangying: { name: '原小王营村', sub: '2017.03 · 原大王镇麦田', lon: 115.924774, lat: 39.007814 },
  huaneng:      { name: '中国华能总部', sub: '2026.03 · 央企迁驻', lon: 115.936472, lat: 39.010221 },
  sinochem:     { name: '中国中化大厦', sub: '2026.03 · 金芦苇地标', lon: 115.941024, lat: 39.009935 },
  minmetals:    { name: '中国矿产总部', sub: '2026.03 · 总部集群', lon: 115.943467, lat: 39.010931 },
  jrd:          { name: '金融岛', sub: '2026.03 · CBD核心', lon: 115.956277, lat: 39.004829 },
};

function drawCallout(ctx, projLL, lm, ox, oy, align, col, dashed = false) {
  const p = projLL(lm.lon, lm.lat);
  const ex = p.x + ox, ey = p.y + oy;
  ctx.save();
  ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fillStyle = col === '#E8C67D' ? 'rgba(232,198,125,0.26)' : 'rgba(125,211,252,0.24)'; ctx.fill();
  ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
  ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#05080F'; ctx.stroke();

  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + ox * 0.35, ey); ctx.lineTo(ex, ey);
  if (dashed) ctx.setLineDash([4, 4]);
  ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]);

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
.kicker{font-family:'Cascadia',monospace;font-size:16px;letter-spacing:2px;color:#E8C67D;display:flex;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.22);padding-bottom:12px;}
.h1{font-family:'NotoSerifVF',serif;font-weight:900;font-size:74px;line-height:1.12;margin-top:22px;text-shadow:0 6px 32px rgba(0,0,0,0.75);}
.h1 .gold{color:#E8C67D;}
.deck{font-size:24px;line-height:1.45;color:rgba(248,247,243,0.88);margin-top:14px;text-shadow:0 2px 16px rgba(0,0,0,0.9);}
.bot{position:absolute;left:64px;right:64px;bottom:84px;border-top:1px solid rgba(255,255,255,0.28);border-bottom:1px solid rgba(255,255,255,0.18);padding:20px 0;display:flex;justify-content:space-between;align-items:center;}
.bcol .yr{font-family:'Bahn',sans-serif;font-weight:700;font-size:48px;line-height:1;}
.bcol .yr.c{color:#7DD3FC;} .bcol .yr.g{color:#E8C67D;}
.bcol .txt{font-size:19px;font-weight:600;color:#F8F7F3;margin-top:6px;}
.mid{font-family:'Cascadia',sans-serif;font-size:18px;letter-spacing:2px;color:rgba(248,247,243,0.72);}
.foot{position:absolute;left:64px;right:64px;bottom:34px;display:flex;justify-content:space-between;font-family:'Cascadia','NotoSansVF',sans-serif;font-size:14px;color:rgba(248,247,243,0.48);}
</style></head>
<body>
<canvas id="c" width="1080" height="1440"></canvas>
<div class="layer">
  <div class="mast">
    <div class="kicker"><span>TIME-LAPSE ARCHAEOLOGY · 2017—2026</span><span>同一像素对剖九年</span></div>
    <div class="h1">从太空倒带九年：<br>消失的村子，<span class="gold">长出来的城</span></div>
    <div class="deck">左图 2017 年 3 月 29 日还是麦田与红瓦村庄；右图 2026 年 3 月已立起华能、中化、矿产与金融岛。</div>
  </div>
  <div class="bot">
    <div class="bcol"><div class="yr c">2017.03</div><div class="txt">原安新小王营 · 南文营 · 麦田老村</div></div>
    <div class="mid">◄ 3,284 DAYS ►</div>
    <div class="bcol" style="text-align:right;"><div class="yr g">2026.03</div><div class="txt">央企总部集群 · 四高校 · 现代城市坐标</div></div>
  </div>
  <div class="foot"><span>淀边儿生活 · 代表作特辑</span><span>历史卫星影像：Esri World Imagery Wayback（Maxar · 2017–2026）</span></div>
</div>
<script>
${COMMON_JS}
window.renderCover = async (u17, u26) => {
  await document.fonts.ready;
  const W = 1080, H = 1440;
  const ctx = document.getElementById('c').getContext('2d');
  const i17 = await loadImg(u17), i26 = await loadImg(u26);

  const camMx = mercX(115.940), camMy = mercY(39.009), tile15Px = 195, camCx = 540, camCy = 760;
  const projLL = (lo, la) => ({
    x: camCx + (mercX(lo) - camMx) * tile15Px,
    y: camCy + (mercY(la) - camMy) * tile15Px,
  });
  const x0 = camCx + (ZOOM_SPEC.x0 - camMx) * tile15Px;
  const y0 = camCy + (ZOOM_SPEC.y0 - camMy) * tile15Px;
  const w = ZOOM_SPEC.tw * tile15Px, h = ZOOM_SPEC.th * tile15Px;
  const wipeX = 395;

  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, wipeX, H); ctx.clip();
  ctx.filter = 'sepia(0.18) contrast(1.06) brightness(0.94)'; ctx.drawImage(i17, x0, y0, w, h); ctx.restore();

  ctx.save(); ctx.beginPath(); ctx.rect(wipeX, 0, W - wipeX, H); ctx.clip();
  ctx.filter = 'contrast(1.14) saturate(1.12) brightness(0.98)'; ctx.drawImage(i26, x0, y0, w, h); ctx.restore();

  const gTop = ctx.createLinearGradient(0, 0, 0, 420);
  gTop.addColorStop(0.0, 'rgba(5,8,15,0.97)'); gTop.addColorStop(0.65, 'rgba(5,8,15,0.76)'); gTop.addColorStop(1.0, 'rgba(5,8,15,0)');
  ctx.fillStyle = gTop; ctx.fillRect(0, 0, W, 420);

  const gBot = ctx.createLinearGradient(0, 1040, 0, H);
  gBot.addColorStop(0.0, 'rgba(5,8,15,0)'); gBot.addColorStop(0.32, 'rgba(5,8,15,0.94)'); gBot.addColorStop(0.55, 'rgba(5,8,15,0.99)'); gBot.addColorStop(1.0, 'rgba(5,8,15,1)');
  ctx.fillStyle = gBot; ctx.fillRect(0, 1040, W, H - 1040);

  const gBeam = ctx.createLinearGradient(wipeX - 28, 0, wipeX + 28, 0);
  gBeam.addColorStop(0, 'rgba(232,198,125,0)'); gBeam.addColorStop(0.5, 'rgba(232,198,125,0.34)'); gBeam.addColorStop(1, 'rgba(232,198,125,0)');
  ctx.fillStyle = gBeam; ctx.fillRect(wipeX - 28, 360, 56, 780);
  ctx.beginPath(); ctx.moveTo(wipeX, 360); ctx.lineTo(wipeX, 1140);
  ctx.strokeStyle = '#FFF5D6'; ctx.lineWidth = 2.8; ctx.shadowColor = '#E8C67D'; ctx.shadowBlur = 18; ctx.stroke();
  ctx.shadowBlur = 0;

  drawCallout(ctx, projLL, LM.xiaowangying, -22, 102, 'right', '#7DD3FC', true);
  drawCallout(ctx, projLL, LM.huaneng,       18, -98, 'left',  '#E8C67D');
  drawCallout(ctx, projLL, LM.sinochem,      24, 128, 'left',  '#E8C67D');
  drawCallout(ctx, projLL, LM.minmetals,     92, -30, 'left',  '#E8C67D');
  drawCallout(ctx, projLL, LM.jrd,          -24, 112, 'right', '#E8C67D');

  ctx.save(); ctx.font = '700 18px Cascadia, NotoSansVF'; ctx.shadowColor = '#000'; ctx.shadowBlur = 10;
  ctx.fillStyle = '#7DD3FC'; ctx.fillText('2017.03 · 原大王镇', 64, 430);
  ctx.fillStyle = '#E8C67D'; ctx.textAlign = 'right'; ctx.fillText('2026.03 · 央企总部群', 1016, 430);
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
.left{position:absolute;left:64px;top:64px;bottom:60px;width:540px;display:flex;flex-direction:column;justify-content:space-between;pointer-events:none;}
.kicker{font-family:'Cascadia',monospace;font-size:16px;letter-spacing:2px;color:#E8C67D;border-bottom:1px solid rgba(255,255,255,0.22);padding-bottom:12px;}
.h1{font-family:'NotoSerifVF',serif;font-weight:900;font-size:56px;line-height:1.18;margin-top:26px;}
.h1 .gold{color:#E8C67D;}
.deck{font-size:22px;line-height:1.52;color:rgba(248,247,243,0.86);margin-top:22px;}
.list{border-top:1px solid rgba(255,255,255,0.24);margin-top:28px;}
.row{display:flex;align-items:baseline;gap:18px;padding:18px 0;border-bottom:1px solid rgba(255,255,255,0.14);}
.rnum{font-family:'Bahn',sans-serif;font-weight:700;font-size:40px;min-width:128px;line-height:1;}
.rnum.cyan{color:#7DD3FC;} .rnum.gold{color:#E8C67D;} .rnum.teal{color:#5EEAD4;}
.rtxt b{display:block;font-size:21px;color:#F8F7F3;}
.rtxt span{display:block;font-size:15px;color:rgba(248,247,243,0.62);margin-top:4px;}
.foot{font-family:'Cascadia','NotoSansVF',sans-serif;font-size:14px;color:rgba(248,247,243,0.48);line-height:1.5;}
</style></head>
<body>
<canvas id="c" width="1440" height="1080"></canvas>
<div class="left">
  <div>
    <div class="kicker">TIME-LAPSE ARCHAEOLOGY · 2017—2026</div>
    <div class="h1">从太空倒带九年：<br>消失的村子，<br><span class="gold">长出来的城</span></div>
    <div class="deck">7 个无云历史卫星切面 + z=15 同一像素激光对剖，记录麦田老村长成现代化新城的全过程。</div>
    <div class="list">
      <div class="row"><div class="rnum cyan">2017.03</div><div class="rtxt"><b>官宣前三天 · 麦田与红瓦村</b><span>原南文营、白塔、南张堡与小王营</span></div></div>
      <div class="row"><div class="rnum teal">2020.07</div><div class="rtxt"><b>容东翻白 · 百楼成片刻进平原</b><span>随后启动区十字路网与绿谷全面铺开</span></div></div>
      <div class="row"><div class="rnum gold">2026.03</div><div class="rtxt"><b>同一坐标拔起央企总部群</b><span>华能 · 中化 · 矿产 · 星网 · 四高校成形</span></div></div>
    </div>
  </div>
  <div class="foot">淀边儿生活 · 代表作特辑<br>历史卫星影像：Esri World Imagery Wayback（Maxar · 2017–2026）</div>
</div>
<script>
${COMMON_JS}
window.renderCover = async (u17, u26) => {
  await document.fonts.ready;
  const W = 1440, H = 1080;
  const ctx = document.getElementById('c').getContext('2d');
  const i17 = await loadImg(u17), i26 = await loadImg(u26);

  const camMx = mercX(115.940), camMy = mercY(39.009), tile15Px = 190, camCx = 1015, camCy = 550;
  const projLL = (lo, la) => ({
    x: camCx + (mercX(lo) - camMx) * tile15Px,
    y: camCy + (mercY(la) - camMy) * tile15Px,
  });
  const x0 = camCx + (ZOOM_SPEC.x0 - camMx) * tile15Px;
  const y0 = camCy + (ZOOM_SPEC.y0 - camMy) * tile15Px;
  const w = ZOOM_SPEC.tw * tile15Px, h = ZOOM_SPEC.th * tile15Px;
  const wipeX = 875;

  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, wipeX, H); ctx.clip();
  ctx.filter = 'sepia(0.18) contrast(1.06) brightness(0.94)'; ctx.drawImage(i17, x0, y0, w, h); ctx.restore();

  ctx.save(); ctx.beginPath(); ctx.rect(wipeX, 0, W - wipeX, H); ctx.clip();
  ctx.filter = 'contrast(1.14) saturate(1.12) brightness(0.98)'; ctx.drawImage(i26, x0, y0, w, h); ctx.restore();

  const gLeft = ctx.createLinearGradient(460, 0, 740, 0);
  gLeft.addColorStop(0.0, 'rgba(5,8,15,1)'); gLeft.addColorStop(0.45, 'rgba(5,8,15,0.88)'); gLeft.addColorStop(1.0, 'rgba(5,8,15,0)');
  ctx.fillStyle = gLeft; ctx.fillRect(460, 0, 280, H);
  ctx.fillStyle = '#05080F'; ctx.fillRect(0, 0, 465, H);

  const gBeam = ctx.createLinearGradient(wipeX - 24, 0, wipeX + 24, 0);
  gBeam.addColorStop(0, 'rgba(232,198,125,0)'); gBeam.addColorStop(0.5, 'rgba(232,198,125,0.34)'); gBeam.addColorStop(1, 'rgba(232,198,125,0)');
  ctx.fillStyle = gBeam; ctx.fillRect(wipeX - 24, 0, 48, H);
  ctx.beginPath(); ctx.moveTo(wipeX, 0); ctx.lineTo(wipeX, H);
  ctx.strokeStyle = '#FFF5D6'; ctx.lineWidth = 2.6; ctx.shadowColor = '#E8C67D'; ctx.shadowBlur = 18; ctx.stroke();
  ctx.shadowBlur = 0;

  drawCallout(ctx, projLL, LM.xiaowangying, -18, 95, 'right', '#7DD3FC', true);
  drawCallout(ctx, projLL, LM.huaneng,       18, -98, 'left',  '#E8C67D');
  drawCallout(ctx, projLL, LM.sinochem,      16, 128, 'left',  '#E8C67D');
  drawCallout(ctx, projLL, LM.minmetals,     78, -32, 'left',  '#E8C67D');
  drawCallout(ctx, projLL, LM.jrd,          -26, 110, 'right', '#E8C67D');

  ctx.save(); ctx.font = '700 17px Cascadia, NotoSansVF'; ctx.shadowColor = '#000'; ctx.shadowBlur = 10;
  ctx.fillStyle = '#7DD3FC'; ctx.fillText('2017.03 · 原小王营', 680, 66);
  ctx.fillStyle = '#E8C67D'; ctx.textAlign = 'right'; ctx.fillText('2026.03 · 启动区总部', 1380, 66);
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
  await page.evaluate(([u17, u26]) => window.renderCover(u17, u26), [zoom2017, zoom2026]);
  await page.waitForTimeout(200);
  const outPath = path.join(OUT_DIR, outFile);
  await page.screenshot({ path: outPath });
  await page.close();
  console.log('Saved cover:', outPath);
}

await renderOne('ep6_cover_3x4', htmlCoverPortrait(), 1080, 1440, '封面_太空倒带九年_1080x1440.png');
await renderOne('ep6_cover_4x3', htmlCoverLandscape(), 1440, 1080, '封面_太空倒带九年_1440x1080.png');
await browser.close();
