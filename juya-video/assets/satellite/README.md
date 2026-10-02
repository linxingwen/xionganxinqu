# 卫星影像素材 · 来源与授权记录

## 文件

| 文件 | 覆盖范围（经纬度） | 用途 |
|---|---|---|
| `baiyangdian.png` | 115.85–116.15E, 38.80–38.97N（2048×1536） | 白洋淀特写底图 |
| `newarea_full.png` | 115.55–116.25E, 38.72–39.05N（2304×1536） | 新区全景底图 |
| `startzone.png` | 115.75–116.02E, 38.88–39.02N（2048×1280） | 启动区/容东底图 |

## 来源与授权

- **数据**：Copernicus Sentinel-2 无云年度镶嵌 s2cloudless-2025
- **服务**：EOX Earth Observation Data Services 瓦片服务 `tiles.maps.eox.at`（WMTS，无需鉴权）
- **许可**：Copernicus 开放数据许可（免费商用，允许修改），EOX 瓦片服务为 CC BY 4.0
- **必带署名**（成片中必须保留）：
  `卫星影像：Copernicus Sentinel-2 · 2025（EOX 制作）`
- 年份注意：s2cloudless-2025 为 2025 年度镶嵌，**非实时影像**；涉及「最新建设进展」的画面时不得用卫星图冒充近期状态（事实纪律）。

## 更新方式

改 `juya-video/fetch_satellite.js` 里的 `SCENES`（经纬度范围/缩放级别/图层年份）后运行 `node fetch_satellite.js`（瓦片已缓存的会跳过，缺的重下）。
2026 年度镶嵌发布后，把 `LAYER` 改为 `s2cloudless-2026_3857` 即可整体刷新。
