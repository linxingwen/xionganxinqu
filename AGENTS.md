# AGENTS.md — AI知识图谱+智能体（项目根总览）

> 本文件是**项目根**的结构总览：这个根目录下的对话可能落在任一子目录，`信息收集制作项目/` 是最常打开的工作区（有自己的完整 AGENTS.md）。**深入某个子项目前，先读该子项目自己的说明文件**——本文件只讲全局结构和线间关系，不重复细节。

## 四个子目录+一个本地工具

| 目录 | 是什么 | 说明文件入口 |
|---|---|---|
| `信息收集制作项目/` | **政务信息中枢**（git 仓库）：官网/三县公告抓取 tools → data → 单文件图谱网站 `雄安图谱.html`；公众号「淀边儿生活」的文章线（征地周报 + 淀边儿看雄安） | 其 `AGENTS.md`（最完整，含发文 SOP 与红线） |
| `新区笔记/` | **Obsidian 知识库（数据大脑）**：公告卡/机构/片区/事件/信息源巡检。由 `信息收集制作项目/tools/` 的脚本写入；定位="盯官网公告流，回答雄安人最关心的拆不拆、征哪块、建什么" | `00-工作台.md`（含所有权边界：脚本自有区 vs 手工维护区） |
| `juya-news-card/` | **封面/配图渲染管线**：Next.js + Playwright 出 PNG（100% AI 项目的完整工程），`cover_shot.js` 是通用截图脚本，公众号封面与正文信息图都走这里 | 其 `README.md`；质量门 `npm run check`（typecheck+build）、`npm test` |
| `juya-video/` | **视频线**（把当期文章做成竖屏 1080×1920 动画信息图短视频）：已从 FFmpeg 轻量线演进到 **Remotion 生产形态**——pilot_001 高铁（v1 静帧 / v2 playwright 逐帧 / v3 Remotion）、pilot_002 看雄安⑤、pilot_003 看雄安⑥；另有通用配音 `gen_vo.py`、卫星底图 `fetch_satellite.js` + `assets/satellite/`、账号视觉 `账号视觉/`、外部仓库克隆区 `vendor/` | 技术选型底稿与踩坑实录在 `信息收集制作项目/短视频动画技术参考.md`；复跑步骤见各 `pilot_*/README.md` |
| `控制台/` | **本地任务网页（雄安工作台）**：把日采更新、文章成稿（征地周报/淀边儿看雄安两条线）、知识库导出、图谱站重建按钮化（Next.js，:3100 只绑本机）；只是现有脚本的封装+跨进程互斥，无任何定时调度 | 其 `README.md`；启动=双击 `启动控制台.bat` |

## 线间数据流

```
官网/三县公告 ──tools 抓取──▶ data/ ──vault_export──▶ 新区笔记（知识库）
                                │
                                └──▶ drafts 稿 ──typeset──▶ 手动粘贴公众号「淀边儿生活」
配图/封面：juya-news-card（HTML → playwright → PNG，图元素 id=cover）
短视频：juya-video（一个 pilot_NNN 目录 = 一条片，Remotion 工程在 <pilot>/remotion/，
        口播/词级时间轴统一由 juya-video/gen_vo.py 产出；技术纪律见 短视频动画技术参考.md）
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

**juya-video（短视频；一个 `pilot_NNN` 目录 = 一条片）**
```bash
cd juya-video
python gen_vo.py "pilot_003_看雄安⑥"          # 改稿后重出 vo.mp3 + remotion/src/word_cues.json（词级时间轴）
cd "pilot_003_看雄安⑥/remotion"
npm install                                  # 每个 pilot 的 Remotion 工程各有独立依赖
npm run typecheck && npm run studio          # 类型检查 / 浏览器预览
npm run render                               # 出 out/*.mp4 + 绑点 QC 静帧（约 5–6 分钟）
```
pilot_001 另保留 v1/v2 旧链路（FFmpeg + playwright 逐帧）：`node gen_scenes_v2.mjs` → `frame_render.js` → `make_video_v2.mjs`，顺序见该目录 README。**新片一律走 Remotion**。

**信息收集制作项目（抓取/排版；Node 零依赖 + Python）**
```bash
cd 信息收集制作项目
node tools/collect_daily.js                  # 一键日采（串行 5 步，单项失败不阻塞，结尾汇总）
node tools/vault_export.js                   # 导出 Obsidian 自动区
node tools/generate_site.js                  # 重建 雄安图谱.html（改 tools/site_template.html.tmpl）
python tools/typeset.py <in.md> <out.html>   # 需先 pip install markdown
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
- **Remotion 工程骨架（pilot_002/003）**：`src/index.tsx` 注册 Composition（如 `KanXiongAn6`）→ `render.mjs` 用 `@remotion/bundler` + `@remotion/renderer` 编程式渲染，不靠 CLI。`qcSecs` 里写死的 QC 时间点必须与 `word_cues.json` 的词时间对齐——改稿后不重跑 `gen_vo.py`，绑点会整体错位。
- **三条渲染管线各管一段**：`juya-news-card/cover_shot.js` 出静态 PNG（封面/信息图）→ pilot_001 逐帧 playwright（历史形态）→ pilot_002/003 Remotion（现行生产形态）。做新图先判断属于哪条，别重复造轮子。

## 全局共享资源

- **GitHub 仓库总索引**：`信息收集制作项目/GitHub仓库汇总.md`（跨线通用：livecanvas→视频线，Agent-Reach/Scrapling→抓取线；放在 git 仓库内留版本）。登记规则见该文件头。
- **对外内容红线**（版权/事实/AIGC 合规/发文面板设置）集中在 `信息收集制作项目/AGENTS.md` 的公众号 SOP 部分，适用于所有对外产出。

## 全局纪律

- **git 拓扑**：根目录是 git 仓库（`main` → 私密远程 `github.com/linxingwen/xionganxinqu`，跟踪 `新区笔记/` + `juya-video/` 源文件；渲染帧 `frames_*/` 与嵌套仓库在 `.gitignore` 排除）。`信息收集制作项目/`（远程 `linxingwen/-`）和 `juya-news-card/`（远程 `JupiterFeng/juya-news-card`）各有独立 git 跟踪，不受根仓库管理。
- **凭据坑**：这台机器的 GitHub 凭据在 GCM 里，`git push/fetch` 正常；但 shell 里用 GNU `timeout` 包 `git credential fill` 会拿空/旧凭据，且凭据管理器里另存有一个已失效的旧版 PAT——API 调用遇到 401 时优先怀疑这个。
- **Obsidian 库根是 `新区笔记/`**（其 `.obsidian/` 随根仓库版本化）。仓库根另有一个**未跟踪**的 `.obsidian/`（把 Obsidian 误开到根目录时生成，`git status` 里显示为 `??`）——不是库根，别提交。
- **根仓库没有构建/测试脚手架**（无 `package.json`、无 CI、无 `信息收集制作项目/package.json`）：真正能跑的命令都在子项目里，见上文「常用命令」与各 `juya-video/pilot_*/README.md`。
- `git status` 长期有上千条未提交改动（采集脚本每日写 `新区笔记/`）——提交时按任务挑文件，别习惯性 `git add -A` 把无关的采集写入一起带上。
- 各子项目的"只增不覆盖/手工区勿碰"边界以其自己的说明文件为准，跨线操作前先核对。
- 所有面向用户/读者的内容用简体中文。
- Windows + Git Bash：路径含中文和 `+`，shell 命令中路径必须加引号；终端显示中文乱码是显示问题，文件本身 UTF-8，用 Read 工具读。
