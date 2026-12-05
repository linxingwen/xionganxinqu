import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const BASE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(BASE, '../..');
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(ROOT, 'juya-news-card/node_modules/playwright'));

const geoData = JSON.parse(fs.readFileSync(path.join(BASE, '../assets/geo/three_counties_official.json'), 'utf8'));
const routeData = JSON.parse(fs.readFileSync(path.join(BASE, 'k1_route_verified.json'), 'utf8'));
const satDataUrl = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(BASE, '../assets/satellite/newarea_wide.jpg')).toString('base64');
const outPng = path.join(BASE, 'out/评论区勘误图_K1真实位置.png');
fs.mkdirSync(path.dirname(outPng), { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });

await page.setContent(`<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><style>*{margin:0;padding:0;}</style></head>
<body style="background:#060D19;">
<canvas id="c" width="1080" height="1350"></canvas>
<script>
window.drawErrata = async (satUrl, geo, route) => {
  const W = 1080, H = 1350;
  const ctx = document.getElementById('c').getContext('2d');
  const FONT = "'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif";

  const Z12_N = 4096, SAT_X0 = 3361, SAT_Y0 = 1560, SAT_TW = 13, SAT_TH = 16;
  const mercX = (lon) => ((lon + 180) / 360) * Z12_N;
  const mercY = (lat) => ((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2) * Z12_N;

  const MAP_Y0 = 216, MAP_Y1 = 1054, MAP_H = MAP_Y1 - MAP_Y0;
  const camMx = mercX(116.148), camMy = mercY(39.044), tilePx = 680, mapCy = MAP_Y0 + MAP_H * 0.5;
  const projM = (mx, my) => ({ x: W * 0.5 + (mx - camMx) * tilePx, y: mapCy + (my - camMy) * tilePx });
  const projLL = (lon, lat) => projM(mercX(lon), mercY(lat));

  const rr = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x+r, y); ctx.lineTo(x+w-r, y); ctx.quadraticCurveTo(x+w, y, x+w, y+r);
    ctx.lineTo(x+w, y+h-r); ctx.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
    ctx.lineTo(x+r, y+h); ctx.quadraticCurveTo(x, y+h, x, y+h-r);
    ctx.lineTo(x, y+r); ctx.quadraticCurveTo(x, y, x+r, y);
    ctx.closePath();
  };

  // 背景底色
  ctx.fillStyle = '#060D19';
  ctx.fillRect(0, 0, W, H);

  // 1. 裁剪并绘制地图主区域
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, MAP_Y0, W, MAP_H);
  ctx.clip();

  const img = new Image(); img.src = satUrl; await img.decode();
  const pTL = projM(SAT_X0, SAT_Y0);
  ctx.save();
  ctx.filter = 'contrast(1.12) brightness(0.88) saturate(1.06)';
  ctx.drawImage(img, pTL.x, pTL.y, SAT_TW * tilePx, SAT_TH * tilePx);
  ctx.restore();

  // 上下暗角渐变过渡
  const topEdge = ctx.createLinearGradient(0, MAP_Y0, 0, MAP_Y0 + 90);
  topEdge.addColorStop(0, 'rgba(6, 13, 25, 0.85)');
  topEdge.addColorStop(1, 'rgba(6, 13, 25, 0.0)');
  ctx.fillStyle = topEdge;
  ctx.fillRect(0, MAP_Y0, W, 90);

  const botEdge = ctx.createLinearGradient(0, MAP_Y1 - 95, 0, MAP_Y1);
  botEdge.addColorStop(0, 'rgba(6, 13, 25, 0.0)');
  botEdge.addColorStop(1, 'rgba(6, 13, 25, 0.90)');
  ctx.fillStyle = botEdge;
  ctx.fillRect(0, MAP_Y1 - 95, W, 95);

  // 官方雄县边界轮廓（微妙亮蓝虚线）
  const xx = geo.counties.xiongxian;
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 6]);
  for (const poly of xx.polygons) for (const ring of poly) {
    ctx.beginPath();
    ring.forEach(([lo, la], i) => {
      const p = projLL(lo, la);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath(); ctx.stroke();
  }
  ctx.restore();

  // 2. 高德实测 72 点公路折线：皮家营收费站 -> 雄安站（涞河谷快速路）
  const rPts = route.polylineWgs84.map(([lo, la]) => projLL(lo, la));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // 外发光
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.32)';
  ctx.lineWidth = 16;
  ctx.beginPath();
  rPts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.stroke();
  // 核心金色实线
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 5.5;
  ctx.shadowColor = '#FACC15';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  rPts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.stroke();
  ctx.restore();

  // 线旁独立说明条（放左上方空田区域，不压路）
  {
    const lx = 48, ly = 248, lw = 456, lh = 52;
    ctx.save();
    rr(lx, ly, lw, lh, 10);
    ctx.fillStyle = 'rgba(10, 18, 34, 0.90)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // 示例线段
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(lx + 16, ly + 26); ctx.lineTo(lx + 54, ly + 26); ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.font = 'bold 20px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('K1 / 涞河谷快速路（皮家营互通 → 雄安站）', lx + 68, ly + 27);
    ctx.restore();
  }

  // 右上角简洁指北针 + 东西方位提示
  {
    const rx = 860, ry = 248, rw = 176, rh = 52;
    ctx.save();
    rr(rx, ry, rw, rh, 10);
    ctx.fillStyle = 'rgba(10, 18, 34, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 18px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('↑北   西 ← → 东', rx + rw / 2, ry + rh / 2 + 1);
    ctx.restore();
  }

  // 3. 8 个高德实测 WGS-84 点位与零重叠引线标签
  const pins = [
    {
      name: '皮家营收费站',
      sub: '津雄高速互通 · 起点',
      lon: 116.101532, lat: 39.061379,
      color: '#FACC15',
      boxX: 60, boxY: 332, boxW: 230, boxH: 60,
    },
    {
      name: '东河营村',
      sub: '大营镇（快速路西段南侧）',
      lon: 116.123028, lat: 39.050085,
      color: '#38BDF8',
      boxX: 52, boxY: 660, boxW: 244, boxH: 60,
    },
    {
      name: '雄安站',
      sub: '高铁枢纽（K1东侧节点）',
      lon: 116.153656, lat: 39.055739,
      color: '#38BDF8',
      boxX: 555, boxY: 342, boxW: 242, boxH: 60,
    },
    {
      name: '科创中心中试基地',
      sub: '位于雄安站南侧、两村北侧',
      lon: 116.163548, lat: 39.036063,
      color: '#FB923C',
      boxX: 738, boxY: 530, boxW: 274, boxH: 60,
    },
    {
      name: '孤庄头村',
      sub: '勘误：位于西侧',
      lon: 116.159042, lat: 39.031846,
      color: '#F87171',
      highlight: true,
      boxX: 288, boxY: 816, boxW: 214, boxH: 62,
    },
    {
      name: '李林庄村',
      sub: '勘误：位于东侧',
      lon: 116.170428, lat: 39.032699,
      color: '#F87171',
      highlight: true,
      boxX: 552, boxY: 856, boxW: 214, boxH: 62,
    },
    {
      name: '袁庄村',
      sub: '昝岗东南村落',
      lon: 116.176517, lat: 39.027562,
      color: '#38BDF8',
      boxX: 794, boxY: 942, boxW: 204, boxH: 58,
    },
    {
      name: '昝王庄村工业园',
      sub: '昝岗东侧节点',
      lon: 116.192262, lat: 39.027512,
      color: '#38BDF8',
      boxX: 798, boxY: 668, boxW: 230, boxH: 58,
    },
  ];

  // 先画孤庄头(西) vs 李林庄(东) 之间的微弱方位对比虚线（辅助一眼看清谁西谁东）
  {
    const pGu = projLL(116.159042, 39.031846);
    const pLi = projLL(116.170428, 39.032699);
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(pGu.x, pGu.y); ctx.lineTo(pLi.x, pLi.y); ctx.stroke();
    ctx.restore();
  }

  // 画引线 + 锚点圆圈 + 圆角标签框
  for (const pin of pins) {
    const pt = projLL(pin.lon, pin.lat);
    const cx = pin.boxX + pin.boxW * 0.5;
    const cy = pin.boxY + pin.boxH * 0.5;
    // 取标签框边缘最近接点
    const ax = Math.max(pin.boxX + 12, Math.min(pin.boxX + pin.boxW - 12, pt.x));
    const ay = pt.y < pin.boxY ? pin.boxY : (pt.y > pin.boxY + pin.boxH ? pin.boxY + pin.boxH : cy);

    // 引线
    ctx.save();
    ctx.strokeStyle = pin.highlight ? 'rgba(248, 113, 113, 0.92)' : 'rgba(226, 232, 240, 0.80)';
    ctx.lineWidth = pin.highlight ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(ax, ay);
    ctx.stroke();

    // 点位光晕与白边圆点
    ctx.fillStyle = pin.color;
    ctx.shadowColor = pin.color;
    ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2); ctx.stroke();

    // 标签框
    rr(pin.boxX, pin.boxY, pin.boxW, pin.boxH, 10);
    ctx.fillStyle = pin.highlight ? 'rgba(30, 15, 22, 0.94)' : 'rgba(9, 17, 32, 0.92)';
    ctx.fill();
    ctx.strokeStyle = pin.highlight ? '#F87171' : pin.color;
    ctx.lineWidth = pin.highlight ? 2.2 : 1.6;
    ctx.stroke();

    // 标签文字
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 21px ' + FONT;
    ctx.fillText(pin.name, pin.boxX + 14, pin.boxY + 9);
    ctx.fillStyle = pin.highlight ? '#FCA5A5' : '#94A3B8';
    ctx.font = '15px ' + FONT;
    ctx.fillText(pin.sub, pin.boxX + 14, pin.boxY + 35);
    ctx.restore();
  }

  // 左下角紧凑比例尺（~1 km）
  {
    const pA = projLL(116.10, 39.012);
    const pB = projLL(116.11156, 39.012); // ~1.0 km at 39°N
    const len = pB.x - pA.x;
    const sx = 48, sy = 1018;
    ctx.save();
    rr(sx - 12, sy - 26, len + 88, 38, 8);
    ctx.fillStyle = 'rgba(6, 13, 25, 0.80)';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 6); ctx.lineTo(sx, sy); ctx.lineTo(sx + len, sy); ctx.lineTo(sx + len, sy - 6);
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 16px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('1 km', sx + len + 10, sy - 5);
    ctx.restore();
  }

  ctx.restore(); // 结束地图裁剪

  // 地图上下分隔线
  ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.fillRect(0, MAP_Y0, W, 2);
  ctx.fillRect(0, MAP_Y1, W, 2);

  // 4. 顶部标题区（0..216）
  ctx.save();
  rr(44, 30, 326, 36, 18);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#FCD34D';
  ctx.font = 'bold 18px ' + FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('地图位置勘误 · 高德实测坐标复核', 62, 49);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 46px ' + FONT;
  ctx.textBaseline = 'top';
  ctx.fillText('K1 快速路与沿线村落真实位置对照', 44, 82);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '22px ' + FONT;
  ctx.fillText('正片 6 份雄县原始公告数据无误，仅示意图走线与村位有误，特此按实测坐标补正', 44, 148);
  ctx.restore();

  // 5. 底部两栏勘误说明卡（1076..1320）
  // 左卡：两处勘误说明
  ctx.save();
  rr(44, 1076, 650, 244, 14);
  ctx.fillStyle = '#0D1729';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 22px ' + FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('两处勘误说明', 68, 1096);

  ctx.fillStyle = '#F1F5F9';
  ctx.font = '20px ' + FONT;
  ctx.fillText('1. K1 走线：', 68, 1136);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText('K1 一期对应实景「涞河谷快速路」，由皮家营互通', 184, 1136);
  ctx.fillText('向东南通往雄安站，非正片示意的东西向直线。', 98, 1166);

  ctx.fillStyle = '#F1F5F9';
  ctx.fillText('2. 村庄方位：', 68, 1202);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText('孤庄头村在西侧、李林庄村在东侧；中试基地', 202, 1202);
  ctx.fillText('位于雄安站南侧、两村北侧。', 98, 1232);

  ctx.fillStyle = '#86EFAC';
  ctx.font = '17px ' + FONT;
  ctx.fillText('✓ 正片引用的 6 份雄县公告文号、面积与日期经复核均无误', 68, 1276);
  ctx.restore();

  // 右卡：底图与坐标来源
  ctx.save();
  rr(714, 1076, 322, 244, 14);
  ctx.fillStyle = '#0D1729';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#FCD34D';
  ctx.font = 'bold 22px ' + FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('坐标与底图来源', 736, 1096);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '18px ' + FONT;
  ctx.fillText('• 路网与村落坐标：', 736, 1138);
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('高德地图接口实测并转 WGS-84', 748, 1164);

  ctx.fillStyle = '#CBD5E1';
  ctx.fillText('• 县域边界：', 736, 1200);
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('雄县官方行政区划矢量边界', 748, 1226);

  ctx.fillStyle = '#CBD5E1';
  ctx.fillText('• 卫星底图：', 736, 1262);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '16px ' + FONT;
  ctx.fillText('Copernicus Sentinel-2 · 2025（EOX）', 736, 1288);
  ctx.restore();
};
</script>
</body>
</html>`);

await page.evaluate(
  ({ satUrl, geo, route }) => window.drawErrata(satUrl, geo, route),
  { satUrl: satDataUrl, geo: geoData, route: routeData }
);

await page.locator('#c').screenshot({ path: outPng });
await browser.close();
console.log('已生成勘误图:', outPng);
