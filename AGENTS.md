# AGENTS.md — AI知识图谱+智能体（项目根总览）

> 本文件是**项目根**的结构总览：这个根目录下的对话可能落在任一子目录，`信息收集制作项目/` 是最常打开的工作区（有自己的完整 AGENTS.md）。**深入某个子项目前，先读该子项目自己的说明文件**——本文件只讲全局结构和线间关系，不重复细节。

## 四个子目录

| 目录 | 是什么 | 说明文件入口 |
|---|---|---|
| `信息收集制作项目/` | **政务信息中枢**（git 仓库）：官网/三县公告抓取 tools → data → 单文件图谱网站 `雄安图谱.html`；公众号「淀边儿生活」的文章线（征地周报 + 淀边儿看雄安） | 其 `AGENTS.md`（最完整，含发文 SOP 与红线） |
| `新区笔记/` | **Obsidian 知识库（数据大脑）**：公告卡/机构/片区/事件/信息源巡检。由 `信息收集制作项目/tools/` 的脚本写入；定位="盯官网公告流，回答雄安人最关心的拆不拆、征哪块、建什么" | `00-工作台.md`（含所有权边界：脚本自有区 vs 手工维护区） |
| `juya-news-card/` | **封面/配图渲染管线**：Next.js + Playwright 出 PNG（100% AI 项目的完整工程），`cover_shot.js` 是通用截图脚本，公众号封面与正文信息图都走这里 | 其 `README.md`；质量门 `npm run check`（typecheck+build）、`npm test` |
| `juya-video/` | **视频线试点工程**：pilot_001 高铁雄商段已出 v1（静帧）+ v2（地图版，playwright 逐帧渲染）；卫星底图路线已启动（`fetch_satellite.js`、`demo_卫星底图卡`、B-roll 拍摄清单） | 技术选型底稿与踩坑实录在 `信息收集制作项目/短视频动画技术参考.md` |

## 线间数据流

```
官网/三县公告 ──tools 抓取──▶ data/ ──vault_export──▶ 新区笔记（知识库）
                                │
                                └──▶ drafts 稿 ──typeset──▶ 手动粘贴公众号「淀边儿生活」
配图/封面：juya-news-card（HTML → playwright → PNG，图元素 id=cover）
短视频：juya-video（技术底稿见 短视频动画技术参考.md，FFmpeg 轻量线已跑通）
```

## 全局共享资源

- **GitHub 仓库总索引**：`信息收集制作项目/GitHub仓库汇总.md`（跨线通用：livecanvas→视频线，Agent-Reach/Scrapling→抓取线；放在 git 仓库内留版本）。登记规则见该文件头。
- **对外内容红线**（版权/事实/AIGC 合规/发文面板设置）集中在 `信息收集制作项目/AGENTS.md` 的公众号 SOP 部分，适用于所有对外产出。

## 全局纪律

- **git 拓扑**：根目录是 git 仓库（`main` → 私密远程 `github.com/linxingwen/xionganxinqu`，跟踪 `新区笔记/` + `juya-video/` 源文件；渲染帧 `frames_*/` 与嵌套仓库在 `.gitignore` 排除）。`信息收集制作项目/`（远程 `linxingwen/-`）和 `juya-news-card/`（远程 `JupiterFeng/juya-news-card`）各有独立 git 跟踪，不受根仓库管理。
- **凭据坑**：这台机器的 GitHub 凭据在 GCM 里，`git push/fetch` 正常；但 shell 里用 GNU `timeout` 包 `git credential fill` 会拿空/旧凭据，且凭据管理器里另存有一个已失效的旧版 PAT——API 调用遇到 401 时优先怀疑这个。
- 各子项目的"只增不覆盖/手工区勿碰"边界以其自己的说明文件为准，跨线操作前先核对。
- 所有面向用户/读者的内容用简体中文。
- Windows + Git Bash：路径含中文和 `+`，shell 命令中路径必须加引号；终端显示中文乱码是显示问题，文件本身 UTF-8，用 Read 工具读。
