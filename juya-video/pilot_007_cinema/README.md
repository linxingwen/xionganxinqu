# pilot_007_cinema — 旗舰版深度数据调查片（真实官方县界 + 673 份公告细节拆解）

> [!WARNING]
> **防误仿警示**：本目录仅作已发布成片档案与地理/渲染技术参考；其 `vo_lines.txt` 属于旧版盘点/汇报体（含长段“先立规矩”统计口径说明、“最反常识的是”与“关注淀边儿生活”口令），**严禁作为新期口播范例**。新片文案一律执行 [`../README.md`](../README.md)「空间纪录片」规范。

> **1080×1920 真 60fps CFR 零组件电影级数据新闻调查片**：以 Aliyun DataV 官方三县边界（精确 GCJ-02 → WGS-84 校准，经 `boundary_calibration.png` 视觉验真）叠合 Copernicus Sentinel-2 无云卫星图，用**真实批文号、具体村落、工程切片明细**讲透容城、雄县、安新三套截然不同的征地逻辑。

## 关键资产

| 文件 | 作用 |
|---|---|
| `../assets/geo/three_counties_official.json` | 容城(`313.5 km²`)、雄县(`516.0 km²`)、安新(`727.1 km²`) 官方 WGS-84 MultiPolygon 边界 |
| `vo_lines.txt` + `vo.wav` + `timeline.json` | 11 幕深度口播与本地 GPU OmniVoice 合成时间轴（含 `ZAN3岗`/`BAO4河`/`DIAN4边儿` 双轨纠音） |
| `make_cinema_audio.py` → `mixed_audio.wav` | 纯正弦 C 小调声景 + 11 幕转场与切片音效 + 75Hz 高通自动闪避 |
| `scene.html` | 纯 HTML5 Canvas 60fps 地理引擎（`EPSG:3857` 像素零误差投影 + 11 幕数据调查前景卡） |
| `render_cinema.mjs` → `out/xiongan_three_counties_deep.mp4` | Playwright 逐帧 + FFmpeg `image2pipe`（`60/1 CFR`, CRF 22） |

## 复跑命令（在项目根目录）

```powershell
& "omnivoice\.conda\python.exe" "omnivoice\tts.py" `
  --text-file "juya-video/pilot_007_cinema/vo_lines.txt" `
  --voice male_young_low --speed 1.08 --pause-ms 150 `
  --out "juya-video/pilot_007_cinema/vo.wav" `
  --timeline "juya-video/pilot_007_cinema/timeline.json"

& "omnivoice\.conda\python.exe" "juya-video/pilot_007_cinema/make_cinema_audio.py"
node "juya-video/pilot_007_cinema/render_cinema.mjs"
```
