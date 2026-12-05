// 从 EOX s2cloudless-2025（Copernicus Sentinel-2 无云镶嵌，CC BY 4.0）拉瓦片并拼成大图
// 数据源：tiles.maps.eox.at（无需鉴权）；拼接用 playwright 截图（复用 juya-news-card 依赖）
// 用法：node fetch_satellite.js（在 juya-video 目录下）
const { execFileSync } = require('node:child_process');
const { createRequire } = require('node:module');
const fs = require('fs');
const path = require('path');

// 产物目录跟随脚本位置（搬家不坏）；playwright 依赖复用兄弟工程 juya-news-card
const ROOT = path.join(__dirname, 'assets', 'satellite');
const LAYER = 's2cloudless-2025_3857';
const TILE_URL = (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/${LAYER}/default/GoogleMapsCompatible/${z}/${y}/${x}.jpg`;

// 经纬度 → 瓦片号（Web Mercator / GoogleMapsCompatible）
const lon2x = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z);
const lat2y = (lat, z) => Math.floor((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z);

const SCENES = [
  { id: 'baiyangdian', label: '白洋淀特写', w: 115.85, s: 38.80, e: 116.15, n: 38.97, z: 13 },
  { id: 'newarea_full', label: '雄安新区全景', w: 115.55, s: 38.72, e: 116.25, n: 39.05, z: 12 },
  { id: 'newarea_wide', label: '雄安三县全境加宽全景', w: 115.42, s: 38.30, e: 116.50, n: 39.35, z: 12 },
  { id: 'startzone', label: '启动区/容东', w: 115.75, s: 38.88, e: 116.02, n: 39.02, z: 13 },
];

fs.mkdirSync(path.join(ROOT, 'tiles'), { recursive: true });
const log = [];
const mosaics = [];

for (const sc of SCENES) {
  const z = sc.z, n = 2 ** z;
  const x0 = lon2x(sc.w, z), x1 = Math.min(lon2x(sc.e, z), n - 1);
  const y0 = lat2y(sc.n, z), y1 = Math.min(lat2y(sc.s, z), n - 1);
  const W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256;
  let got = 0, miss = 0;
  const tiles = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const f = path.join(ROOT, 'tiles', `${z}_${x}_${y}.jpg`);
    if (!fs.existsSync(f)) {
      try {
        execFileSync('curl', ['-s', '--max-time', '40', '-A', 'Mozilla/5.0', '-o', f, TILE_URL(z, x, y)]);
        if (fs.statSync(f).size < 1000) { fs.unlinkSync(f); miss++; } else got++;
      } catch { miss++; }
    } else got++;
    if (fs.existsSync(f)) tiles.push({ x, y, f });
  }
  // 拼接 HTML
  const imgs = tiles.map(t =>
    `<img src="file:///${t.f.replace(/\\/g, '/')}" style="position:absolute;left:${(t.x - x0) * 256}px;top:${(t.y - y0) * 256}px;width:256px;height:256px;">`).join('\n');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>*{margin:0;padding:0}
    #cover{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:#111}</style></head>
    <body><div id="cover">${imgs}</div></body></html>`;
  const htmlPath = path.join(ROOT, `mosaic_${sc.id}.html`);
  fs.writeFileSync(htmlPath, html);
  mosaics.push({ sc, htmlPath, W, H });
  log.push(`${sc.id}: z${z} tiles ${x1 - x0 + 1}x${y1 - y0 + 1} ok=${got} miss=${miss} mosaic ${W}x${H}`);
}

// playwright 截图
(async () => {
  const req = createRequire(path.join(__dirname, '..', 'juya-news-card', 'package.json'));
  const { chromium } = req('playwright');
  const browser = await chromium.launch();
  for (const m of mosaics) {
    const page = await browser.newPage({ viewport: { width: Math.min(m.W, 4000), height: Math.min(m.H, 4000) } });
    await page.goto('file:///' + m.htmlPath.replace(/\\/g, '/'));
    await page.waitForTimeout(2500); // 等瓦片解码
    await page.locator('#cover').screenshot({ path: path.join(ROOT, `${m.sc.id}.png`) });
    await page.close();
    log.push(`${m.sc.id}.png saved`);
  }
  await browser.close();
  fs.writeFileSync(path.join(ROOT, 'fetch_log.txt'), log.join('\n'), 'utf8');
  console.log(log.join('\n'));
})();
