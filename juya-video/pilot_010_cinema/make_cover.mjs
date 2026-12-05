import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const BASE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(BASE, '../..');
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(ROOT, 'juya-news-card/node_modules/playwright'));

const geoData = JSON.parse(fs.readFileSync(path.join(BASE, '../assets/geo/three_counties_official.json'), 'utf8'));
const corrUrl = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(BASE, '../assets/satellite/jingxiong_corridor.jpg')).toString('base64');
const satUrl = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(BASE, '../assets/satellite/newarea_wide.jpg')).toString('base64');

const outVert = path.join(BASE, 'out/封面_京雄快线R1_1080x1440.png');
const outHoriz = path.join(BASE, 'out/封面_京雄快线R1_1440x1080.png');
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
window.drawCover = async (corrUrl, satUrl, geo, mode) => {
  const W = ${width}, H = ${height};
  const ctx = document.getElementById('c').getContext('2d');
  const FONT = "'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif";

  const Z12_N = 4096;
  const CORR_X0 = 3360, CORR_Y0 = 1546, CORR_TW = 20, CORR_TH = 22;
  const SAT_X0 = 3361, SAT_Y0 = 1560, SAT_TW = 13, SAT_TH = 16;
  const mercX = (lon) => ((lon + 180) / 360) * Z12_N;
  const mercY = (lat) => ((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2) * Z12_N;

  const isH = mode === 'horiz';
  const camMx = mercX(isH ? 116.175 : 116.185);
  const camMy = mercY(isH ? 39.420 : 39.410);
  const tilePx = isH ? 62 : 52;
  const camCx = isH ? W * 0.72 : W * 0.50;
  const camCy = isH ? H * 0.50 : H * 0.27;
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

  const loadImg = (u) => new Promise((res, rej) => {
    const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = u;
  });
  const [corrImg, satImg] = await Promise.all([loadImg(corrUrl), loadImg(satUrl)]);

  const p0 = projM(CORR_X0, CORR_Y0);
  ctx.drawImage(corrImg, p0.x, p0.y, CORR_TW * tilePx, CORR_TH * tilePx);
  const p1 = projM(SAT_X0, SAT_Y0);
  ctx.drawImage(satImg, p1.x, p1.y, SAT_TW * tilePx, SAT_TH * tilePx);

  if (isH) {
    const gL = ctx.createLinearGradient(0, 0, W, 0);
    gL.addColorStop(0.0, 'rgba(5, 11, 22, 0.97)');
    gL.addColorStop(0.46, 'rgba(5, 11, 22, 0.90)');
    gL.addColorStop(0.64, 'rgba(5, 11, 22, 0.24)');
    gL.addColorStop(1.0, 'rgba(5, 11, 22, 0.34)');
    ctx.fillStyle = gL;
    ctx.fillRect(0, 0, W, H);
    const gB = ctx.createLinearGradient(0, H * 0.72, 0, H);
    gB.addColorStop(0.0, 'rgba(5, 11, 22, 0.0)');
    gB.addColorStop(1.0, 'rgba(4, 9, 18, 0.92)');
    ctx.fillStyle = gB;
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0.0, 'rgba(6, 13, 25, 0.46)');
    grad.addColorStop(0.32, 'rgba(6, 13, 25, 0.14)');
    grad.addColorStop(0.55, 'rgba(6, 13, 25, 0.88)');
    grad.addColorStop(0.72, 'rgba(6, 13, 25, 0.97)');
    grad.addColorStop(1.0, 'rgba(4, 9, 18, 0.99)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  for (const id of ['rongcheng', 'xiongxian', 'anxin']) {
    const c = geo.counties[id];
    ctx.save();
    ctx.fillStyle = c.color;
    ctx.globalAlpha = 0.11;
    for (const poly of c.polygons) for (const ring of poly) {
      ctx.beginPath();
      ring.forEach(([lo, la], i) => {
        const p = projLL(lo, la);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 0.80;
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 2.6;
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

  const PTS = {
    xahl:  [115.938063, 39.007989, '#38BDF8'],
    jrd:   [115.956005, 39.008078, '#38BDF8'],
    univ:  [115.993977, 39.014105, '#38BDF8'],
    xz:    [116.096614, 39.011055, '#FACC15'],
    xas:   [116.155565, 39.055213, '#FACC15'],
    zg:    [116.179281, 39.077583, '#F59E0B'],
    bzkfq: [116.334261, 39.169697, '#4ADE80'],
    yqlk:  [116.460049, 39.334534, '#4ADE80'],
    dxjc:  [116.410417, 39.511947, '#F472B6'],
    dxxc:  [116.359343, 39.734228, '#F472B6'],
    cq:    [116.345222, 39.844528, '#F472B6'],
    rd:    [115.910742, 39.063086, '#EF4444'],
  };

  const drawSeg = (keys, col, w) => {
    ctx.save();
    ctx.beginPath();
    keys.forEach((k, i) => {
      const p = projLL(PTS[k][0], PTS[k][1]);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = col; ctx.lineWidth = w * 2.5; ctx.globalAlpha = 0.25;
    ctx.shadowColor = col; ctx.shadowBlur = 16; ctx.stroke();
    ctx.globalAlpha = 0.96; ctx.lineWidth = w; ctx.stroke();
    ctx.restore();
  };

  drawSeg(['xahl', 'jrd', 'univ', 'xz', 'xas', 'bzkfq', 'yqlk', 'dxjc'], '#38BDF8', 5.5);
  drawSeg(['dxjc', 'dxxc', 'cq'], '#F472B6', 5.0);
  drawSeg(['xas', 'zg'], '#F59E0B', 4.5);

  for (const [k, [lo, la, col]] of Object.entries(PTS)) {
    const p = projLL(lo, la);
    ctx.beginPath(); ctx.arc(p.x, p.y, k === 'rd' ? 6.5 : 8.5, 0, Math.PI * 2);
    ctx.fillStyle = col; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
  }

  const tag = (k, title, col, ox, oy, alignLeft) => {
    const p = projLL(PTS[k][0], PTS[k][1]);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + ox, p.y + oy);
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = \`700 22px \${FONT}\`;
    const bw = ctx.measureText(title).width + 24;
    const bh = 38;
    const bx = alignLeft ? (p.x + ox) : (p.x + ox - bw);
    const by = p.y + oy - bh / 2;
    rr(bx, by, bw, bh, 9);
    ctx.fillStyle = 'rgba(6, 13, 25, 0.92)'; ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#F8FAFC'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(title, bx + 12, by + bh / 2 + 1);
    ctx.restore();
  };

  tag('cq', '草桥（南三环）', '#F472B6', 22, 12, true);
  tag('dxjc', '大兴机场（30分钟）', '#F472B6', 24, 2, true);
  tag('yqlk', '永清临空', '#4ADE80', 22, -4, true);
  tag('bzkfq', '霸州开发区', '#4ADE80', 22, 16, true);
  tag('rd', '容东/容城老城（绕开）', '#EF4444', -24, -30, false);
  tag('xahl', '雄安6站起点', '#38BDF8', -18, 36, false);

  // 角标与必带署名
  ctx.save();
  rr(52, 46, 430, 44, 22);
  ctx.fillStyle = 'rgba(6, 13, 25, 0.86)'; ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.arc(76, 68, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#E2E8F0'; ctx.font = \`700 20px \${FONT}\`; ctx.textBaseline = 'middle';
  ctx.fillText('淀边儿生活 · 空间纪录片 · 第 4 期', 94, 69);

  ctx.fillStyle = 'rgba(203, 213, 225, 0.82)';
  ctx.font = \`500 16px \${FONT}\`;
  ctx.textAlign = isH ? 'right' : 'left';
  ctx.fillText('卫星影像：Copernicus Sentinel-2 · 2025（EOX 制作）', isH ? W - 44 : 52, isH ? H - 28 : H - 30);
  ctx.restore();

  // 主标题区
  ctx.save();
  ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  if (isH) {
    const tx = 58, ty = 152;
    ctx.fillStyle = '#38BDF8'; ctx.font = \`800 28px \${FONT}\`;
    ctx.fillText('86.26公里 · 200km/h 全线贯通试运行', tx, ty);

    ctx.fillStyle = '#FFFFFF'; ctx.font = \`900 72px \${FONT}\`;
    ctx.fillText('京雄快线 R1 实查', tx, ty + 52);
    ctx.fillStyle = '#FACC15'; ctx.font = \`900 72px \${FONT}\`;
    ctx.fillText('8 座站谁最沾光？', tx, ty + 144);

    ctx.fillStyle = '#CBD5E1'; ctx.font = \`600 27px \${FONT}\`;
    ctx.fillText('安新 2 站 · 容城 1 站 · 雄县 3 站 · 廊坊 2 站', tx, ty + 252);
    ctx.fillText('绕开容东与容城老城，一小时直抵南三环草桥', tx, ty + 294);

    const pills = [
      ['雄安航站楼', '安新·值机', '#38BDF8'],
      ['雄安封顶价', '最高 8 元', '#FACC15'],
      ['霸州 / 永清', '廊坊 2 站', '#4ADE80'],
      ['月票最低折', '65 折进京', '#F472B6'],
    ];
    pills.forEach(([k, v, col], i) => {
      const px = tx + (i % 2) * 288;
      const py = ty + 372 + Math.floor(i / 2) * 116;
      rr(px, py, 268, 96, 14);
      ctx.fillStyle = 'rgba(15, 25, 44, 0.90)'; ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#94A3B8'; ctx.font = \`600 20px \${FONT}\`;
      ctx.fillText(k, px + 18, py + 16);
      ctx.fillStyle = col; ctx.font = \`800 32px \${FONT}\`;
      ctx.fillText(v, px + 18, py + 48);
    });
  } else {
    const tx = 64, ty = 835;
    ctx.fillStyle = '#38BDF8'; ctx.font = \`800 28px \${FONT}\`;
    ctx.fillText('86.26公里 · 200km/h · 全线贯通试运行', tx, ty);

    ctx.fillStyle = '#FFFFFF'; ctx.font = \`900 76px \${FONT}\`;
    ctx.fillText('京雄快线 R1 全线实查：', tx, ty + 48);
    ctx.fillStyle = '#FACC15'; ctx.font = \`900 76px \${FONT}\`;
    ctx.fillText('8 座站谁最沾光？', tx, ty + 142);

    ctx.fillStyle = '#E2E8F0'; ctx.font = \`600 28px \${FONT}\`;
    ctx.fillText('安新 2 站 · 容城 1 站 · 雄县 3 站 · 廊坊 2 站 → 直通北京南三环', tx, ty + 244);

    const pills = [
      ['内部最高价', '8 元封顶', '#FACC15'],
      ['廊坊落两站', '霸州 / 永清', '#4ADE80'],
      ['直抵南三环', '约 1 小时', '#F472B6'],
    ];
    pills.forEach(([k, v, col], i) => {
      const px = tx + i * 322;
      const py = ty + 314;
      rr(px, py, 304, 128, 16);
      ctx.fillStyle = 'rgba(15, 25, 44, 0.92)'; ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#94A3B8'; ctx.font = \`600 22px \${FONT}\`;
      ctx.fillText(k, px + 22, py + 22);
      ctx.fillStyle = col; ctx.font = \`900 40px \${FONT}\`;
      ctx.fillText(v, px + 22, py + 62);
    });
  }
  ctx.restore();
};
</script>
</body>
</html>`);
  await page.evaluate(([c, s, g, m]) => window.drawCover(c, s, g, m), [corrUrl, satUrl, geoData, mode]);
  await page.locator('#c').screenshot({ path: outPath });
  await page.close();
  console.log('Saved cover:', outPath);
}

await renderCover({ width: 1080, height: 1440, mode: 'vert', outPath: outVert });
await renderCover({ width: 1440, height: 1080, mode: 'horiz', outPath: outHoriz });
await browser.close();
