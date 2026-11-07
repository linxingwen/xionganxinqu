# 雄安工作台（本地控制台）

把日常在对话里反复触发的任务按钮化：**日采更新、征地周报、知识库导出、图谱站重建**。
定位是"按钮 = 拼好命令手动触发"，**没有任何定时/后台调度**。

## 启动

- 日常：双击 `启动控制台.bat`（首次会自动 `npm install`），浏览器自动打开 <http://127.0.0.1:3100>。
- 生产模式（更省内存）：双击 `启动控制台-生产模式.bat`（首次自动构建）。

```bash
cd 控制台
npm run dev        # 开发模式（推荐日常用）
npm run check      # 质量门 = typecheck + test + build，改完必跑
npm test           # 31 个单元/集成测试（node:test + tsx）
```

## 功能

| Tab | 功能 |
|---|---|
| 总览 | 系统健康（主库/脚本/Python/LLM key/图谱站）、主库统计、最近任务运行、近期文章（两条线）、图谱站入口 |
| 日采更新 | 一键日采（collect_daily）+ 6 个单步任务（公告抓取/去重/正文/媒体稿/归属建议/知识库导出/图谱站重建），实时日志流，**运行中可随时停止** |
| 文章成稿 | 两条产品线四步向导：**征地周报 · 来一期**（征地公告 → 总览/分县明细/补偿标准骨架）/ **看雄安 · 来一期**（媒体稿+非征地公告 → 分话题小节）；聚合勾选 → 生成底稿 → AI 成稿（或复制提示词）→ 排版预览 |

## 任务清单（就是现有脚本的封装，控制台不实现任何业务逻辑）

| 任务 | 实际执行 |
|---|---|
| 一键日采 | `node tools/collect_daily.js` |
| 公告抓取 | `node tools/fetch_announcements.js [--backfill N] [--refresh-summaries]` |
| 公告库去重 | `node tools/dedupe_announcements.js` |
| 公告正文抓取 | `node tools/fetch_fulltext.js [--all]` |
| 媒体稿抓取 | `node tools/fetch_media.js [--pages N] [--all]` |
| 归属建议 | `node tools/suggest_attribution.js [--refetch]` |
| 知识库导出 | `node tools/vault_export.js` |
| 图谱站重建 | `node tools/generate_site.js` |
| 周报排版 | `python tools/typeset_v2.py <in.md> <out.html>` |

写库类任务**全局互斥**（跨进程文件锁：`data/locks/<taskId>.lock`，含 PID + 30s 心跳），
双开浏览器/多进程都不会并发写 `data/announcements.json`。

## 安全模型（本机工具，够用即可）

- **只绑 127.0.0.1**：`dev`/`start` 脚本都带 `-H 127.0.0.1`，局域网不可访问。
- **回环守卫中间件**（`src/middleware.ts`）：Host 或 Origin 域名不是 `127.0.0.1/localhost/::1` 一律 403
  （拦 DNS rebinding 与恶意网页跨站调用本地接口）；curl 等无 Origin 的本机请求放行。
- **安全响应头**：nosniff / SAMEORIGIN / no-referrer。
- **路径白名单**：`/api/file` 只服务 drafts/ 与图谱站；周报保存只允许 `征地周报_第N期_日期.md` 命名；
  请求体上限 2MB、勾选条数上限 500。
- **不要**把 3100 端口做端口映射/反代到外网——以上设计均以"单用户本机"为前提。

## 运维手册

- **端口被占**：`next dev` 会自动换端口（3101…），但 bat 打开的还是 3100。先 `netstat -ano | findstr :3100`
  找到残留进程 `taskkill /PID <pid> /T /F`（通常是上次没关干净的 node）。
- **停止语义**：点「停止」= 杀任务进程树（taskkill /T /F）+ 状态记为「已停止」。collect_daily 被中途停止是安全的
  ——采集脚本只增不覆盖，下次运行去重步骤会清理。
- **孤儿锁/孤儿记录自动回收**：控制台进程崩溃会留下 `data/locks/*.lock` 与 running 状态记录。
  锁带 PID + 心跳：心跳停超 2 分钟或 PID 已死即视为陈旧，下次读取时自动清掉并回收记录为 failed，无需手工删。
- **热重载警告**：dev 模式下改源码会重启路由进程，**运行中的任务会失去跟踪**（进程可能仍在后台跑完）。
  长任务（一键日采/全量抓取）运行期间尽量别改代码；用生产模式则没有此问题。
- **dev 与 build 互斥**：`npm run build` 和运行中的 dev server 共用 `.next/`，构建会覆盖 dev 的编译产物，
  导致接口 500/路由 404（症状：刚改完代码部分接口坏）。处理：跑 build 前先停 dev；或坏掉后重启 dev。
- **运行数据**：`控制台/data/`（runs 每次运行一个 json、logs 日志、locks 锁）全部是一次性数据，
  删掉无损，git 已忽略；历史自动只保留最近 300 条。
- **健康检查**：`GET /api/healthz`（总览页「系统健康」卡同源）——主库可解析/脚本在位/Python 可用/LLM key/图谱站产物。

## AI 成稿配置

复用 `juya-news-card/.env`（不新增配置文件）：

```
LLM_API_KEY=...
LLM_API_BASE_URL=...   # 可选，OpenAI 兼容接口
LLM_MODEL=...          # 可选
```

没配 key 时「AI 成稿」自动降级为「复制提示词」模式：把系统规范（profiles/xiongan.md 全文）+
本期聚合数据打包成提示词，贴回 ZCode 对话成稿，正文再贴回网页编辑器。LLM 调用 90s 超时防挂死。

## 周报工作台的边界

- 底稿/AI 只产出 Markdown，写到 `信息收集制作项目/drafts/`：征地周报线 `征地周报_第N期_<日期>.md`，
  看雄安线 `淀边儿看雄安_第N期_<日期>.md`；期号自动从 drafts 现有文件 +1，标题用带圈期号（已发样稿风格）。
- 征地线数字只来自公告库富化字段，缺失一律「待补」；看雄安线 AI 提示词附每条素材全文摘录（截断 1600 字），
  出处行域名/URL 由程序按素材数据预填，AI 禁止改写。
- 排版调用 typeset_v2.py（保证零 text-align、零 `<a>`），控制台不再加工 HTML。
- 发布仍是人工步骤：整页复制粘贴公众号后台，按 AGENTS.md 发文 SOP 设置。

## 测试

```bash
npm test    # tests/*.test.ts：白名单/周报生成/聚合/LLM配置/锁/运行存储/任务引擎（真实 spawn）
```

引擎测试会真实 spawn `node -e` 子进程验证 success/failed/stopped/timeout/互斥五条路径，
全部跑在临时目录，不碰项目数据。

## 架构速览

```
src/
  middleware.ts          回环守卫（Host/Origin 校验）
  app/page.tsx           Tab 壳（三个 Tab 组件在 components/）
  app/error.tsx          全局错误边界
  app/api/…              overview / tasks/run / tasks/stop / runs / runs/[id]/stream(SSE)
                         / weekly/{aggregate,draft,save,typeset} / ai/draft / file / healthz
  lib/tasks.ts           任务注册表（加新任务只改这里）
  lib/runner.ts          TaskEngine：spawn/心跳/超时杀树/停止/孤儿回收
  lib/runStore.ts        每运行一记录文件 + 原子写 + 修剪
  lib/lockbox.ts         跨进程文件锁（PID+心跳+陈旧接管）
  lib/{announcements,weekly,llm,guard,fsx}.ts   领域逻辑（全部可注入依赖，供测试）
tests/                   node:test 套件
```

**扩展：加一个新任务** —— 在 `src/lib/tasks.ts` 的 `TASKS` 数组加一项（id、label、buildArgs、writer），
前端自动出现按钮，无需改页面代码。

## 已知问题（视频线，待后续版本）

- `juya-video/fetch_satellite.js` 里 ROOT/playwright 路径仍是搬家前的旧位置
  （`Desktop/AI知识图谱+智能体/...`），接入视频线之前需要先修。
- 机器视觉 QC 帧含中文路径时需先拷到纯 ASCII 路径（见 pilot_001 v3 README）。
