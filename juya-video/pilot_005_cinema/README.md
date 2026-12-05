# pilot_005_cinema — 零组件 60fps 电影级数据视频管线（早期雏形）

> **说明**：本目录为 60fps Canvas 引擎早期雏形；**最新视频线「空间纪录片」文案铁律与卫星地图/县界复用总纲见 [`../README.md`](../README.md)**（渲染与地图资产技术基线已迭代至 [`../pilot_008_cinema/`](../pilot_008_cinema/README.md)）。
> 以下为本归档工程技术记录：原替代 `pilot_001`–`pilot_004` 的重型 Remotion 组件工程，无独立 `node_modules`，整体仅 ~26 MB，原生输出 **1080×1920 真 60fps（CFR）竖屏高清成片**。

## 文件结构

| 文件 | 职责 |
|---|---|
| `scene.html` | 纯 HTML5 Canvas 帧同步渲染引擎（`window.renderAt(t)`）：内置虚拟运镜、平滑样条轨迹、高程剖面、Copernicus Sentinel-2 卫星底图叠加、HUD 与波形指示 |
| `make_cinema_audio.py` | 零底噪纯正弦声景混音脚本（C 小调铺底 + 连续平滑低频脉动 + 哨音扫频 + 人声 75Hz 高通与自动闪避）→ `mixed_audio.wav` |
| `render_cinema.mjs` | 调用 `juya-news-card/node_modules/playwright` 无头逐帧调用 `window.renderAt(t)`，直连 FFmpeg `image2pipe`（`-framerate 60 -r 60 -fps_mode cfr -movflags +faststart`）输出成片 |
| `out/xiongxin_cinema.mp4` | 成品输出（1080×1920，60fps CFR，38.10s，约 18.92 MB） |

## 复跑命令（在项目根目录执行）

```bash
# 1. 重出口播配音与词级时间轴（详见 global skill: omnivoice-tts）
omnivoice\.conda\python.exe omnivoice/tts.py \
  --text-file "juya-video/pilot_005_雄忻高铁联调/vo_lines.txt" \
  --out "juya-video/pilot_005_雄忻高铁联调/vo.wav" \
  --timeline "juya-video/pilot_005_雄忻高铁联调/timeline.json"

# 2. 合成零底噪背景声景与混音
omnivoice\.conda\python.exe "juya-video/pilot_005_cinema/make_cinema_audio.py"

# 3. 逐帧 60fps 管道直出成片
node "juya-video/pilot_005_cinema/render_cinema.mjs"
```

## 新片复用原则

1. 尽量少用或不用重型 UI 组件库，直接基于真实经纬度、官方公告数值与卫星底图编写确定性 `renderAt(t)` 动画。
2. 音频严格禁用白噪声瞬态截断，必须使用连续包络线 + 零相位滤波（避免周期性爆音与底噪）。
3. 发布前用 `ffprobe` 检查 `r_frame_rate = 60/1`，并用多模态工具审看完整成片。
