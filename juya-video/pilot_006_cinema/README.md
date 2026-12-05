# pilot_006_cinema — 雄安三县征地全景（673 份公开公告解码）

> **零组件 60fps 电影级数据新闻大片**，数据 100% 取自 `信息收集制作项目/data/three_counties_land_summary.json`（容城 403 条 + 雄县 164 条 + 安新 106 条 = **673 条**，2022.09–2026.11，按法定三阶段拆开立账）。

## 管线文件

| 文件 | 作用 |
|---|---|
| `vo_lines.txt` | 7 句双轨纠音口播稿（含三县与高频村落） |
| `vo.wav` + `timeline.json` | 本地 GPU OmniVoice（`male_young_low`）合成人声与句级时间轴 |
| `make_cinema_audio.py` | 纯连续正弦声景混音 + 75Hz 高通 + 人声 Ducking → `mixed_audio.wav` |
| `scene.html` | 纯 HTML5 Canvas 1080×1920 引擎：Copernicus Sentinel-2 卫星底图精确墨卡托配准 + 7 幕连续虚拟运镜 + 容城/雄县/安新地理遥测卡 |
| `render_cinema.mjs` | Playwright 无头逐帧 + FFmpeg `image2pipe`（真 `60fps CFR`）→ `out/three_counties_cinema.mp4` |

## 复跑命令（在项目根目录）

```powershell
# 1. 重出口播与时间轴
& "omnivoice\.conda\python.exe" "omnivoice\tts.py" `
  --text-file "juya-video/pilot_006_cinema/vo_lines.txt" `
  --voice male_young_low --speed 1.07 --pause-ms 150 `
  --out "juya-video/pilot_006_cinema/vo.wav" `
  --timeline "juya-video/pilot_006_cinema/timeline.json"

# 2. 合成混音音频
& "omnivoice\.conda\python.exe" "juya-video/pilot_006_cinema/make_cinema_audio.py"

# 3. 逐帧渲染 60fps CFR 成片
node "juya-video/pilot_006_cinema/render_cinema.mjs"
```
