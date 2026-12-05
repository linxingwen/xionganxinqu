import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const BASE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(BASE, '../..');
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(ROOT, 'juya-news-card/node_modules/playwright'));

const geoData = JSON.parse(fs.readFileSync(path.join(BASE, '../assets/geo/three_counties_official.json'), 'utf8'));
const railData = JSON.parse(fs.readFileSync(path.join(BASE, 'rail_corridor_clean.json'), 'utf8'));
const satUrl = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(BASE, '../assets/satellite/newarea_wide.jpg')).toString('base64');

const outVert = path.join(BASE, 'out/封面_东西轴线EA3东延_1080x1440.png');
const outHoriz = path.join(BASE, 'out/封面_东西轴线EA3东延_1440x1080.png');
fs.mkdirSync(path.dirname(outVert), { recursive: true });

const browser = await chromium.launch({ headless: true });

async function renderCover({ width, height, mode, outPath }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(`<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><style>*{margin:0;padding:0;}</style></head>
<body style="background:#040912;">
<canvas id="c" width="${width}" height="${height}"></canvas>
<script>
window.drawCover = async (satUrl, rail, geo, mode) => {
  const W = ${width}, H = ${height};
  const ctx = document.getElementById('c').getContext('2d');
  const FONT = "'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif";

  const Z12_N = 4096;
  const SAT_X0 = 3361, SAT_Y0 = 1560, SAT_TW = 13, SAT_TH = 16;
  const mercX = (lon) => ((lon + 180) / 360) * Z12_N;
  const mercY = (lat) => ((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2) * Z12_N;

  const isH = mode === 'horiz';
  const camMx = mercX(isH ? 116.038 : 116.032);
  const camMy = mercY(isH ? 39.008 : 39.008);
  const tilePx = isH ? 320 : 310;
  const camCx = isH ? W * 0.68 : W * 0.50;
  const camCy = isH ? H * 0.52 : H * 0.34;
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

  const satImg = await new Promise((res, rej) => {
    const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = satUrl;
  });

  const p0 = projM(SAT_X0, SAT_Y0);
  ctx.drawImage(satImg, p0.x, p0.y, SAT_TW * tilePx, SAT_TH * tilePx);

  if (isH) {
    const gL = ctx.createLinearGradient(0, 0, W, 0);
    gL.addColorStop(0.00, 'rgba(4, 9, 18, 0.96)');
    gL.addColorStop(0.48, 'rgba(4, 9, 18, 0.90)');
    gL.addColorStop(0.66, 'rgba(4, 9, 18, 0.28)');
    gL.addColorStop(1.00, 'rgba(4, 9, 18, 0.36)');
    ctx.fillStyle = gL;
    ctx.fillRect(0, 0, W, H);
    const gB = ctx.createLinearGradient(0, H * 0.78, 0, H);
    gB.addColorStop(0.0, 'rgba(4, 9, 18, 0.0)');
    gB.addColorStop(1.0, 'rgba(4, 9, 18, 0.92)');
    ctx.fillStyle = gB;
    ctx.fillRect(0, H * 0.78, W, H * 0.22);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0.00, 'rgba(4, 9, 18, 0.52)');
    grad.addColorStop(0.32, 'rgba(4, 9, 18, 0.14)');
    grad.addColorStop(0.54, 'rgba(4, 9, 18, 0.88)');
    grad.addColorStop(0.72, 'rgba(4, 9, 18, 0.96)');
    grad.addColorStop(1.00, 'rgba(3, 7, 15, 0.99)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  for (const id of ['anxin', 'rongcheng', 'xiongxian']) {
    const c = geo.counties[id];
    ctx.save();
    ctx.fillStyle = c.color;
    ctx.globalAlpha = 0.10;
    for (const poly of c.polygons) for (const ring of poly) {
      ctx.beginPath();
      ring.forEach(([lo, la], i) => {
        const p = projLL(lo, la);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 0.78;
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

  // 绘制 OSM 真实轨线（实线）+ EA3 规划走廊示意（虚线）
  const drawLL = (coords, col, w, dashed = false) => {
    if (!coords || coords.length < 2) return;
    ctx.save();
    ctx.beginPath();
    coords.forEach(([lo, la], i) => {
      const p = projLL(lo, la);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (dashed) ctx.setLineDash([16, 10]);
    ctx.strokeStyle = col; ctx.lineWidth = w * 2.4; ctx.globalAlpha = 0.24;
    ctx.shadowColor = col; ctx.shadowBlur = 16; ctx.stroke();
    ctx.globalAlpha = 0.96; ctx.lineWidth = w; ctx.stroke();
    ctx.restore();
  };

  drawLL(rail.xiongxin_hsr_wgs84, '#38BDF8', 5.0, false);
  drawLL(rail.depot_line_wgs84, '#38BDF8', 3.6, false);
  drawLL(rail.r1_express_wgs84, '#C084FC', 4.4, false);
  drawLL(rail.ea3_corridor_schematic_wgs84, '#FACC15', 6.0, true);

  // 独立标点（严禁拿村委会串联）
  const PTS = {
    cw:   [115.921462, 39.014072, '#EF4444'],
    gm:   [115.939296, 39.010349, '#38BDF8'],
    jrd:  [115.956005, 39.008078, '#C084FC'],
    dy:   [115.973299, 39.014102, '#EF4444'],
    xh:   [116.049804, 39.006992, '#FACC15'],
    wb:   [116.057506, 39.002886, '#F59E0B'],
    dh:   [116.064971, 39.002770, '#4ADE80'],
    why:  [116.080704, 39.025102, '#4ADE80'],
    dcs:  [116.094270, 39.014341, '#38BDF8'],
    wp:   [116.087114, 38.986742, '#F59E0B'],
    xhl:  [116.089253, 39.000690, '#4ADE80'],
    dhl:  [116.095767, 38.995744, '#EF4444'],
    xagz: [116.116822, 39.000082, '#F59E0B'],
    xml:  [116.119163, 39.004160, '#38BDF8'],
    xd:   [116.135415, 38.998129, '#A78BFA'],
    xas:  [116.153656, 39.055739, '#38BDF8'],
  };

  for (const [k, [lo, la, col]] of Object.entries(PTS)) {
    const p = projLL(lo, la);
    ctx.beginPath();
    ctx.arc(p.x, p.y, (k === 'xh' || k === 'dhl') ? 10 : 7.2, 0, Math.PI * 2);
    ctx.fillStyle = col; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
  }

  const tag = (k, title, col, ox, oy, alignLeft) => {
    const p = projLL(PTS[k][0], PTS[k][1]);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + ox, p.y + oy);
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = \`700 21px \${FONT}\`;
    const bw = ctx.measureText(title).width + 22;
    const bh = 36;
    const bx = alignLeft ? (p.x + ox) : (p.x + ox - bw);
    const by = p.y + oy - bh / 2;
    rr(bx, by, bw, bh, 9);
    ctx.fillStyle = 'rgba(6, 13, 25, 0.92)'; ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#F8FAFC'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(title, bx + 11, by + bh / 2 + 1);
    ctx.restore();
  };

  if (isH) {
    tag('dy', '启动区双路断交', '#EF4444', 18, -56, true);
    tag('xh', '西槐 14.39 公顷', '#FACC15', -16, 48, false);
    tag('dcs', 'R1线 / 雄安动车所', '#38BDF8', 16, -44, true);
    tag('dhl', '东侯留 6.26 公顷★', '#EF4444', 18, 52, true);
    tag('xd', '雄东/雄鄚路', '#A78BFA', -14, -44, false);
  } else {
    tag('cw', '崇文路/端阳路断交', '#EF4444', 12, -56, true);
    tag('xh', '西槐 14.39 公顷', '#FACC15', -12, 48, false);
    tag('dcs', '雄忻高铁/动车所', '#38BDF8', 14, -46, true);
    tag('dhl', '东侯留 6.26 公顷★', '#EF4444', 14, 54, true);
    tag('xd', '雄东片区', '#A78BFA', -12, -38, false);
  }

  // 角标与必带署名
  ctx.save();
  rr(52, 46, 396, 44, 22);
  ctx.fillStyle = 'rgba(6, 13, 25, 0.88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.70)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.arc(76, 68, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#F8FAFC'; ctx.font = \`700 20px \${FONT}\`; ctx.textBaseline = 'middle';
  ctx.fillText('2026 最新 5 份官方公告实测', 94, 69);

  ctx.fillStyle = 'rgba(203, 213, 225, 0.84)';
  ctx.font = \`500 17px \${FONT}\`;
  ctx.textAlign = isH ? 'right' : 'left';
  ctx.fillText('卫星影像：Copernicus Sentinel-2 · 2025（EOX 制作）', isH ? W - 44 : 52, isH ? H - 28 : H - 30);
  ctx.restore();

  // 主标题区（零英文面积单位）
  ctx.save();
  ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  if (isH) {
    const tx = 58, ty = 158;
    ctx.fillStyle = '#38BDF8'; ctx.font = \`800 28px \${FONT}\`;
    ctx.fillText('安新 → 容城 → 雄县 · 贴雄忻高铁南侧', tx, ty);

    ctx.fillStyle = '#FFFFFF'; ctx.font = \`900 78px \${FONT}\`;
    ctx.fillText('东西轴线杀进雄县', tx, ty + 56);
    ctx.fillStyle = '#FACC15'; ctx.font = \`900 66px \${FONT}\`;
    ctx.fillText('连征 8 村 · 29.65 公顷', tx, ty + 158);

    ctx.fillStyle = '#CBD5E1'; ctx.font = \`600 26px \${FONT}\`;
    ctx.fillText('启动区崇文路/端阳路接连全幅断交', tx, ty + 260);
    ctx.fillText('跨大清河、擦 R1 线直通雄鄚路与雄东片区', tx, ty + 302);

    const pills = [
      ['西槐安置落定', '11.79 公顷', '#FACC15'],
      ['综合地价+奖', '12+3 万/亩', '#38BDF8'],
      ['宅基地+腾退', '20+5 万/处', '#4ADE80'],
      ['东段单村最大', '东侯留 6.26 公顷', '#EF4444'],
    ];
    pills.forEach(([k, v, col], i) => {
      const px = tx + (i % 2) * 308;
      const py = ty + 382 + Math.floor(i / 2) * 118;
      rr(px, py, 288, 98, 14);
      ctx.fillStyle = 'rgba(15, 25, 44, 0.92)'; ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#94A3B8'; ctx.font = \`600 20px \${FONT}\`;
      ctx.fillText(k, px + 18, py + 16);
      ctx.fillStyle = col; ctx.font = \`800 29px \${FONT}\`;
      ctx.fillText(v, px + 18, py + 50);
    });
  } else {
    const tx = 60, ty = 824;
    ctx.fillStyle = '#38BDF8'; ctx.font = \`800 28px \${FONT}\`;
    ctx.fillText('安新 → 容城 → 雄县 · 贴雄忻高铁南侧东延', tx, ty);

    ctx.fillStyle = '#FFFFFF'; ctx.font = \`900 84px \${FONT}\`;
    ctx.fillText('东西轴线杀进雄县', tx, ty + 52);
    ctx.fillStyle = '#FACC15'; ctx.font = \`900 72px \${FONT}\`;
    ctx.fillText('连征 8 村 · 29.65 公顷', tx, ty + 158);

    ctx.fillStyle = '#E2E8F0'; ctx.font = \`600 28px \${FONT}\`;
    ctx.fillText('启动区双路断交 · 跨大清河擦 R1 线直通雄鄚路', tx, ty + 258);

    const pills = [
      ['西槐 9 月落定', '11.79 公顷', '#FACC15'],
      ['地价 / 宅基地', '12+3 / 20+5', '#38BDF8'],
      ['东段单村最大', '东侯留 6.26 公顷', '#EF4444'],
    ];
    pills.forEach(([k, v, col], i) => {
      const px = tx + i * 324;
      const py = ty + 324;
      rr(px, py, 306, 132, 16);
      ctx.fillStyle = 'rgba(15, 25, 44, 0.94)'; ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#94A3B8'; ctx.font = \`600 22px \${FONT}\`;
      ctx.fillText(k, px + 18, py + 22);
      ctx.fillStyle = col; ctx.font = \`900 32px \${FONT}\`;
      ctx.fillText(v, px + 18, py + 66);
    });
  }
  ctx.restore();
};
</script>
</body>
</html>`);
  await page.evaluate(([s, r, g, m]) => window.drawCover(s, r, g, m), [satUrl, railData, geoData, mode]);
  await page.locator('#c').screenshot({ path: outPath });
  await page.close();
  console.log('Saved cover:', outPath);
}

await renderCover({ width: 1080, height: 1440, mode: 'vert', outPath: outVert });
await renderCover({ width: 1440, height: 1080, mode: 'horiz', outPath: outHoriz });
await browser.close();
