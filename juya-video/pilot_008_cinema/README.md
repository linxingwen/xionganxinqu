# pilot_008_cinema — 60fps 卫星地图数据纪录片（现行渲染技术基线）

> [!WARNING]
> **防误仿警示**：本目录仅作为现行 **60fps 卫星地图 + 官方县界 + `1080×1440` 封面** 的工程与渲染技术基线；其 `vo_lines.txt` 属于旧版盘点/汇报体（含“翻完 2,259 份官网原文”“三个真相完全反常识”“第一/第二/第三”“核心区建城…留乡愁”），**严禁模仿其口播结构与文案腔调**。新片文案一律执行 [`../README.md`](../README.md)「空间纪录片」规范。

## 复用技术资产

| 文件 / 资产 | 作用 |
|---|---|
| `../assets/satellite/newarea_wide.jpg` | 全屏无黑边 Copernicus Sentinel-2 卫星底图（Web Mercator `z=12`, `SAT_X0=3361, SAT_Y0=1560, SAT_TW=13, SAT_TH=16`） |
| `../assets/geo/three_counties_official.json` | 容城、雄县、安新官方 WGS-84 MultiPolygon 边界 |
| `scene.html` | 纯 HTML5 Canvas 1080×1920 引擎（`window.renderAt(t)`）：精确 `EPSG:3857` 投影 + 卫星底图四向出血无黑边运镜 + 村落锚点与数据档案卡 |
| `make_cinema_audio.py` | 零底噪纯连续正弦声景混音 + 75Hz 高通 + 人声自动闪避 → `mixed_audio.wav` |
| `render_cinema.mjs` | Playwright 无头逐帧 + FFmpeg `image2pipe`（真 `60/1 CFR`）→ `out/*.mp4` |
| `make_cover.mjs` | 生成 `1080×1440` 竖屏高清封面 |
| `vo_lines.txt` / `vo.wav` / `timeline.json` | 历史档案（旧版 6 句口播及 OmniVoice 句级时间轴） |

## 复跑参考命令（在项目根目录执行）

```powershell
# 1. 本地 GPU 配音与句级时间轴
& "omnivoice\.conda\python.exe" "omnivoice\tts.py" `
  --text-file "juya-video/pilot_008_cinema/vo_lines.txt" `
  --voice male_young_low --speed 1.07 --pause-ms 150 `
  --out "juya-video/pilot_008_cinema/vo.wav" `
  --timeline "juya-video/pilot_008_cinema/timeline.json"

# 2. 合成纯正弦声景混音
& "omnivoice\.conda\python.exe" "juya-video/pilot_008_cinema/make_cinema_audio.py"

# 3. 逐帧渲染 1080×1920 60fps CFR 成片与 1080×1440 封面
node "juya-video/pilot_008_cinema/render_cinema.mjs"
node "juya-video/pilot_008_cinema/make_cover.mjs"
```
