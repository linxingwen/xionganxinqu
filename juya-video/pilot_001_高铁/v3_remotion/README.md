# pilot_001 v3 · Remotion 版（livecanvas 方法论）

> 迭代自 v2 地图版：同一份口播稿/配音/字幕时间轴/事实数据（人民雄安网 2026-09-28 报道），
> 画面层从「playwright 逐帧渲染 + ffmpeg 合成」迁移到 Remotion 4.0.530。
> 方法论与技术底稿见《信息收集制作项目/短视频动画技术参考.md》§11。

## 与 v2 的差异（本版升级点）

1. **卡2 相机运镜**：开场全景 → 推近雄安站 → 镜头跟随线路生长向南飞行（线头带光点）→ 拉回全景出数据卡。v2 是硬切视口。
2. **动效语言换成 Emil Kowalski 系缓动**（livecanvas/references/design.md）：入场 `bezier(0.23,1,0.32,1)`、移动/运镜 `bezier(0.77,0,0.175,1)`、标注错开入场；**数据进度（计数器/条形/线路生长）保持单调缓动不过冲，spring 只用于装饰**（片头胶囊、卡6图章）。
3. **卡3 新增 46 列列车方阵**（对象逐批加入解释数量）；**卡4 新增同尺度相对时长条**（41/119/147 分钟可比）；**卡7 新增 2026→2028 年份轴**。
4. **字幕改为 React 渲染**（替代 ffmpeg 烧录，字形更锐），时间轴与 vo.srt 逐句一致。
5. 场景间 0.4s 交叉淡化 + 缩放接力；顶部全片进度条。

## 复跑

```bash
cd v3_remotion
npm ci --no-audit --no-fund
cp ../vo.mp3 public/          # 配音（未入库则从 pilot 根目录复制）
npm run typecheck
node render.mjs               # → out/v3.mp4 + 11 帧 QC 静帧 + render.json
```

浏览器：Remotion 首次渲染自动下载 Chrome Headless Shell；离线时可 `LIVECANVAS_BROWSER` 指向本机 Chromium（如 playwright 的）。

## 产物

- `out/v3.mp4` — 1080×1920、30fps、62.61s、H.264+AAC、10.6MB
- `out/qc-*.png` — 11 帧 QC 静帧（各卡代表时刻 + 运镜中段）
- `src/index.tsx` — 全部场景与时间轴（单文件，CUES/SCENE_END 对齐 vo.srt）

## 验收记录（2026-10-02）

- 规格：ffprobe 全对（分辨率/帧率/时长/编码）✓
- 音轨：volumedetect mean -27.6dB / max -5.2dB，解说正常 ✓
- 帧内容：11 帧 QC 均为 1.0–1.3MB 富内容帧，无空白/黑帧 ✓
- 数字核对（对照 script.md）：552/350/16、46、41、1h59、2h27、7h23、第3条、2027/2027/2028 全部一致 ✓
- 字幕时间轴：CUES 八段起止与 vo.srt 逐项一致 ✓
- **局限**：本机远程视觉分析工具不可用（中文路径/本地 URL 均被拒），未做逐帧人眼级目检——发布前请人工过一遍成片。
