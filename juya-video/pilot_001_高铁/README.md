# pilot_001 · 高铁雄商段开通（试水片）

> 淀边儿生活短视频线第一条成片。FFmpeg 轻量线：静态信息卡 + 推拉动效 + AI 配音 + 烧录字幕。
> 成片：`高铁雄商段_试水_60s.mp4`（1080×1920，62.57 秒，H.264+AAC，约 13MB）
> 素材来源：人民雄安网 2026-09-28 报道（链接见 script.md），数字全部可溯源。

## 流水线（复跑顺序）

```bash
# 0. 改稿：编辑 vo_text.txt（口播）与 script.md（溯源说明）
edge-tts --voice zh-CN-YunxiNeural --file vo_text.txt --write-media vo.mp3 --write-subtitles vo.srt
ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 vo.mp3

# 1. 解析新 srt 的句段时间（输出 srt_report.txt）
node -e "（见信息收集制作项目工作区 2026-10-01 试点记录，逐 cue 输出起止秒）"

# 2. 把每句的起止秒填进 make_video.mjs 的 segs[]（卡时长 = 句段时长，末卡 = 音频末尾 + 0.8s 尾 - 末句起点）

# 3. 改分镜：编辑 gen_scenes.mjs 里每张卡的 HTML（1080×1920，id=cover），然后：
node gen_scenes.mjs
for i in 1 2 3 4 5 6 7 8; do node video_shot.js "scenes/scene$i.html" "scenes/scene$i.png"; done

# 4. 合成（zoompan 推拉 + xfade 转场 + 烧 srt + 配音，一条命令出片）
node make_video.mjs
```

## 本工程文件说明

| 文件 | 作用 |
|---|---|
| `script.md` | 口播稿 + 素材溯源 + 分镜对照表 |
| `vo_text.txt` | edge-tts 输入文本（与口播稿同文） |
| `vo.mp3` / `vo.srt` | 配音 / 句级同步字幕（edge-tts 直接生成） |
| `gen_scenes.mjs` | 场景卡生成器（改分镜只改这里） |
| `video_shot.js` | 竖屏截图器（playwright，viewport 1200×2000，截 #cover 元素） |
| `scenes/scene1~8.html/.png` | 8 张场景卡 |
| `make_video.mjs` | ffmpeg 合成（segs[] 存每卡时长；转场 0.5s；字幕 force_style 在此调） |
| `qc/` | 抽帧验收图 |
| `srt_report.txt` | srt 句段时间轴报告（定 segs 用） |

## 复用要点（下期改这几处）

1. `vo_text.txt`：新口播稿；
2. `gen_scenes.mjs`：新分镜（沿用 .card/.pill/.hero 样式族）；
3. `make_video.mjs` 的 `segs[]`：按新 srt 填；
4. 卡内多字段行记得 `white-space:nowrap`（踩过：数字+单位被挤换行）。

## 红线执行情况

- 全部画面代码绘制，零素材搬运 ✓
- 数字与公告/报道原文逐字核对 ✓
- 片尾卡三件套：资料来源 + 示意图非比例 + 淀边儿生活整理（含 AI辅助制作）✓
- 无 BGM（版权零风险；后续接可商用音源时另记）✓
- 发布时需在平台勾选 AIGC 声明（AI 配音）——发布动作在号主手里

## v2 地图版（2026-10-02，正式形态）

**成片：`高铁雄商段_v2_地图版_60s.mp4`**（1080×1920，62.57s，5.1MB）。针对 v1「静卡推拉没信息量」的反馈重做：

- **两张真地图**：卡2 = 雄商段 16 站走向图（线路生长动画 + 站点逐个点亮 + 京广/京沪灰线参照）；卡6 = 三大南下通道同图（京广/京沪灰线 + 京港高铁金线生长 →「第3条」印章）；坐标为相对位置示意（片尾已标「示意图非比例绘制」）；
- **真动效**：46 / 41分钟 / 1小时59分 / 2小时27分 / 7小时23分 数字滚动，时距/展望卡逐行入场（节奏对齐口播），片头分层入场；
- 实现方式升级为 **playwright 逐帧渲染**：每卡动画是 `window.__render(t)` 纯函数，`frame_render.js` 逐帧截图（30fps，1748 帧），`make_video_v2.mjs` 按图序列合成（转场/字幕/配音同 v1）。

### v2 复跑顺序

```bash
node gen_scenes_v2.mjs                                        # 改分镜只改这个文件
for i in 1 2 3 4 5 6 7; do node frame_render.js scenes_v2/scene$i.html frames_s$i <该卡时长> 30; done
node video_shot.js scenes_v2/scene8.html scenes_v2/scene8.png # 末卡静态
node make_video_v2.mjs                                        # segs[] 填每卡时长
```

### v2 踩坑（重要，做下期前必读）

1. **`.el` 绝对定位的行卡必须显式写 `top`**——不写时所有卡片叠在静态位置（页面顶端），v2 首轮时距/展望两卡全叠印；
2. **字幕安全区**：烧录字幕 3~4 行时最高占到 y≈1370（4 行句）~1520（3 行句）——卡内容最低元素压在 **y≤1350** 以内；卡2 因此把数据卡放到标题下方、地图压缩至 y 500-1345；
3. **srt 自带换行**：edge-tts 生成的 srt 部分句内有换行，字幕块比预估高，排版按 4 行句最坏情况留白；
4. **站点/元素点亮窗口不能越界**：`seg(p, fr-0.004, min(fr+0.05, 1.0001))`——末站 fr=1.0 时窗口若写 `fr+0.05` 会永远停在 6% 透明度；
5. 滤镜名是 `format` 不是 `f=format`；`execFileSync` 参数数组必须展开。
