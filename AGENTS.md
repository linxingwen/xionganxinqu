# AGENTS.md — AI知识图谱+智能体（项目根总览）

> 本文件是**项目根**的结构总览：这个根目录下的对话可能落在任一子目录，`信息收集制作项目/` 是最常打开的工作区（有自己的完整 AGENTS.md）。**深入某个子项目前，先读该子项目自己的说明文件**——本文件只讲全局结构和线间关系，不重复细节。

## 四个子目录+一个本地工具

| 目录 | 是什么 | 说明文件入口 |
|---|---|---|
| `信息收集制作项目/` | **政务信息中枢**（git 仓库）：官网/三县公告抓取 tools → data → 单文件图谱网站 `雄安图谱.html`；公众号「淀边儿生活」的文章线（征地周报 + 淀边儿看雄安） | 其 `AGENTS.md`（最完整，含发文 SOP 与红线） |
| `新区笔记/` | **Obsidian 知识库（数据大脑）**：公告卡/机构/片区/事件/信息源巡检。由 `信息收集制作项目/tools/` 的脚本写入；定位="盯官网公告流，回答雄安人最关心的拆不拆、征哪块、建什么" | `00-工作台.md`（含所有权边界：脚本自有区 vs 手工维护区） |
| `juya-news-card/` | **封面/配图渲染管线**：Next.js + Playwright 出 PNG（100% AI 项目的完整工程），`cover_shot.js` 是通用截图脚本，公众号封面与正文信息图都走这里 | 其 `README.md`；质量门 `npm run check`（typecheck+build）、`npm test` |
| `juya-video/` | **视频线**（竖屏 1080×1920 **「空间纪录片」** 60fps 数据视频，总长 55–65s）：现行主力 = **零组件 60fps 卫星地图纪录片管线（`pilot_008_cinema/` 技术基线）+ 本地 GPU `omnivoice-tts`**；旧 Remotion/早期试点（`pilot_001`–`pilot_004`、`pilot_005_雄忻高铁联调`、`pilot_005_cinema`–`007`）作归档留存；另有 `fetch_satellite.js` + `assets/satellite/`、`assets/geo/`、账号视觉 `账号视觉/`（含新版头像 `抖音头像_v2.html`）、外部仓库克隆区 `vendor/` | **唯一现行总纲见 `juya-video/README.md`**；技术演进与 §14–§15 规范见 `信息收集制作项目/短视频动画技术参考.md` |
| `控制台/` | **本地任务网页（雄安工作台）**：把日采更新、文章成稿（征地周报/淀边儿看雄安两条线）、知识库导出、图谱站重建按钮化（Next.js，:3100 只绑本机）；只是现有脚本的封装+跨进程互斥，无任何定时调度 | 其 `README.md`；启动=双击 `启动控制台.bat` |

## 线间数据流

```
官网/三县公告 ──tools 抓取──▶ data/ ──vault_export──▶ 新区笔记（知识库）
                                │
                                └──▶ drafts 稿 ──typeset──▶ 手动粘贴公众号「淀边儿生活」
配图/封面：juya-news-card（HTML → playwright → PNG，图元素 id=cover）
短视频：juya-video（一个 pilot_NNN_cinema 目录 = 一条片，直查 data/announcements.json + fulltext/ 原文，
        按 juya-video/README.md「空间纪录片」规范创作；omnivoice/tts.py 出双轨配音与时间轴，
        Canvas + Playwright/FFmpeg 直出 60fps CFR 成片与双封面（1080×1440 竖 3:4 + 1440×1080 横 4:3））
```

## 常用命令（按子项目，根目录无脚手架）

根目录没有 `package.json`、没有 CI、没有测试脚手架——所有命令都在子项目目录内执行。

**juya-news-card（封面/配图渲染；Node ≥ 20）**
```bash
cd juya-news-card
npm install && npx playwright install        # 首次
npm run dev                                  # Next 一体化服务，:3000
npm run check                                # 质量门 = typecheck + build，改完必跑
npm test                                     # node --import tsx --test tests/**/*.test.ts
node --import tsx --test tests/<file>.test.ts # 跑单个测试文件（无 watch/过滤参数，直接给路径）
node cover_shot.js <in.html> <out.png>       # 通用截图：#cover 元素 → PNG（封面与正文信息图都走它）
```
改模板后的额外审计：`npm run audit-themes:strict`（模板契约）、`npm run audit-themes:runtime:critical`（运行时布局风险）、`npm run batch-generate -- --all-themes`（全模板批量截图）。

**juya-video（短视频；现行主力 = `pilot_008_cinema/` 60fps 卫星地图纪录片管线 + 本地 GPU `omnivoice-tts`）**
```bash
# 0. 文案必须遵守 juya-video/README.md「空间纪录片」规范（55-65s 单一悬念、音画彻底分工、0.35s 干脆收尾）
# 1. 本地 GPU 语音合成与句级时间轴（跨项目技能：omnivoice-tts，支持 显示文本 || 发音文本 双轨纠音）
omnivoice\.conda\python.exe omnivoice/tts.py --text-file "<vo_lines.txt>" --voice male_young_low --out "<vo.wav>" --timeline "<timeline.json>"
# 2. 合成零底噪纯正弦声景 + 渲染 1080x1920 60fps CFR 成片与双封面（1080×1440 竖 3:4 + 1440×1080 横 4:3，详见 juya-video/README.md 与 pilot_008_cinema/README.md）
omnivoice\.conda\python.exe "juya-video/<pilot>/make_cinema_audio.py"
node "juya-video/<pilot>/render_cinema.mjs"
node "juya-video/<pilot>/make_cover.mjs"
```
历史档案：`pilot_001`–`pilot_004`、`pilot_005_雄忻高铁联调` 为 Remotion / 早期 Playwright 试点归档；`pilot_005_cinema`–`pilot_008_cinema` 的旧口播稿仅供历史留存，**严禁沿用其旧盘点/汇报体与关注口令**。**新片一律走 `juya-video/README.md`「空间纪录片」规范 + `pilot_008_cinema/` 60fps 卫星地图路线**。

**信息收集制作项目（抓取/排版；Node 零依赖 + Python）**
```bash
cd 信息收集制作项目
node tools/collect_daily.js                  # 一键日采（串行 5 步，单项失败不阻塞，结尾汇总）
node tools/enrich_announcements.js           # 从全文提取村庄/项目/位置/面积富化主库
node tools/vault_export.js                   # 导出 Obsidian 自动区
node tools/generate_site.js                  # 重建 雄安图谱.html（改 tools/site_template.html.tmpl）
python tools/typeset_v3.py <in.md> <out.html> # 默认主力：现代数据新闻风（零第三方依赖，支持组件+base64图）
python tools/typeset_v2.py <in.md> <out.html> # 历史旧版（暖棕模板，需 pip install markdown）
```

**控制台（本地任务网页；日采/导出/周报的按钮化入口）**
```bash
cd 控制台
npm run dev                                  # 或双击 控制台/启动控制台.bat → http://127.0.0.1:3100
npm test                                     # node:test 套件（引擎/锁/周报生成/白名单等 31 项）
npm run check                                # typecheck + test + build，改完必跑
```

## 关键架构（需跨文件阅读才看得出）

- **`collect_daily.js` 只是编排器**：真正的抓取/清洗逻辑在 `fetch_announcements.js`、`dedupe_announcements.js`、`fetch_fulltext.js`、`fetch_media.js`、`suggest_attribution.js` 五个脚本里。新增采集步骤要同时改它的 `STEPS` 数组，否则单跑有效、一键日采漏掉。
- **`data/announcements.json`（`items[]`）是唯一主库**：知识库导出、图谱站、周报取数全部由它派生。下游（卡片/网站/文章）出现缺数据时，先回查主库，不要先改下游。
- **`generate_site.js` = 机构树 + 公告库 + 模板 → 单文件站**：读 `org_tree.v0.3.json` + `announcements.json`，套 `tools/site_template.html.tmpl` 输出 `雄安图谱.html` 与 `雄安图谱_data.js`。这两个是生成物，手改会被下次生成覆盖。
- **`vault_export.js` 的写入范围就是"自动区"**：它只重写自动区文件，手工区（`10-信息源`、公告卡、`30-知识/专题/`、`50-地理片区/和美乡村片区/`、`70-民生服务/`）必须保持不碰。改动导出逻辑前先对照这份边界。
- **视频主力渲染骨架（`pilot_008_cinema/` 复用资产体系）**：全屏 Sentinel-2 卫星底图（`juya-video/assets/satellite/newarea_wide.jpg`）+ 官方 WGS-84 三县边界（`juya-video/assets/geo/three_counties_official.json`）+ 高德实测核验工具 `juya-video/geo_lookup.mjs`（密钥存于 git 忽略的 `juya-video/.env`，严禁手估坐标）+ 纯 HTML5 Canvas `window.renderAt(t)` 确定性时间轴 + Python 纯正弦声景混音 + Playwright/FFmpeg `image2pipe`（真 60fps CFR）与双封面（`1080×1440` 竖 3:4 + `1440×1080` 横 4:3）。创作纪律以 `juya-video/README.md` 为准。
- **两条现行渲染管线各管一段**：`juya-news-card/cover_shot.js` 出静态 PNG（现代风公众号封面/信息图）→ `juya-video/`（`pilot_008_cinema/` 基线）出竖屏 60fps「空间纪录片」视频；`pilot_001`–`pilot_004` 为早期逐帧/Remotion 历史形态。做新图先判断属于哪条，别重复造轮子。

## 全局共享资源

- **GitHub 仓库总索引**：`信息收集制作项目/GitHub仓库汇总.md`（跨线通用：livecanvas→视频线，Agent-Reach/Scrapling→抓取线；放在 git 仓库内留版本）。登记规则见该文件头。
- **对外内容红线**（版权/事实/AIGC 合规/发文面板设置）集中在 `信息收集制作项目/AGENTS.md` 的公众号 SOP 部分，适用于所有对外产出。

## 全局纪律

- **git 拓扑**：根目录是 git 仓库（`main` → 私密远程 `github.com/linxingwen/xionganxinqu`，跟踪 `新区笔记/` + `juya-video/` 源文件；渲染帧 `frames_*/` 与嵌套仓库在 `.gitignore` 排除）。`信息收集制作项目/`（远程 `linxingwen/-`）和 `juya-news-card/`（远程 `JupiterFeng/juya-news-card`）各有独立 git 跟踪，不受根仓库管理。
- **凭据坑**：这台机器的 GitHub 凭据在 GCM 里，`git push/fetch` 正常；但 shell 里用 GNU `timeout` 包 `git credential fill` 会拿空/旧凭据，且凭据管理器里另存有一个已失效的旧版 PAT——API 调用遇到 401 时优先怀疑这个。
- **Obsidian 库根是 `新区笔记/`**（其 `.obsidian/` 随根仓库版本化）。仓库根另有一个**未跟踪**的 `.obsidian/`（把 Obsidian 误开到根目录时生成，`git status` 里显示为 `??`）——不是库根，别提交。
- **根仓库没有构建/测试脚手架**（无 `package.json`、无 CI、无 `信息收集制作项目/package.json`）：真正能跑的命令都在子项目里，见上文「常用命令」与各 `juya-video/pilot_*/README.md`。
- 日常采集会高频改写 `新区笔记/`，提交时按任务挑文件，勿习惯性 `git add -A` 把无关的采集写入一起带上。
- 各子项目的"只增不覆盖/手工区勿碰"边界以其自己的说明文件为准，跨线操作前先核对。
- 所有面向用户/读者的内容用简体中文。
- Windows + Git Bash：路径含中文和 `+`，shell 命令中路径必须加引号；终端显示中文乱码是显示问题，文件本身 UTF-8，用 Read 工具读。
- Windows PowerShell 5.1 临时脚本规范：涉及含中文、引号或正则的 `node` / `python` 一次性检查与绘图，一律用单引号 heredoc 管道（`@' ... '@ | node -` 或 `| & "omnivoice\.conda\python.exe" -`），不要把复杂逻辑硬塞进 `-e` / `-c` 双引号参数里。
