/**
 * 任务注册表：每个任务 = 一条现有脚本的封装。
 * 铁律：控制台不实现任何业务逻辑，只负责拼命令。
 * 执行引擎（spawn/锁/日志/停止）见 runner.ts；新增任务只需在这里加一项。
 */

export type TaskParamDef = {
  key: string;
  label: string;
  placeholder?: string;
  /** 输入框（默认）还是勾选框 */
  kind?: "text" | "checkbox";
};

export type TaskDef = {
  id: string;
  label: string;
  group: "日采" | "导出";
  desc: string;
  /** true = 会写 data/ 或知识库，全局互斥（当前全部任务都是写库任务） */
  writer: boolean;
  timeoutMs: number;
  buildArgs: (p: Record<string, string>) => string[];
  params?: TaskParamDef[];
};

export const TASKS: TaskDef[] = [
  {
    id: "collect_daily",
    label: "一键日采",
    group: "日采",
    desc: "串行 5 步：公告抓取 → 去重 → 正文抓取 → 媒体稿 → 归属建议（约 1–3 分钟）",
    writer: true,
    timeoutMs: 15 * 60_000,
    buildArgs: (p) => {
      const args = ["tools/collect_daily.js"];
      if (p.refreshSummaries) args.push("--refresh-summaries");
      return args;
    },
    params: [{ key: "refreshSummaries", label: "顺带刷新公告卡摘要（--refresh-summaries）", kind: "checkbox" }],
  },
  {
    id: "fetch_announcements",
    label: "公告抓取",
    group: "日采",
    desc: "6 源公告扫描，只增不覆盖；--backfill 按页往回补历史",
    writer: true,
    timeoutMs: 15 * 60_000,
    buildArgs: (p) => {
      const args = ["tools/fetch_announcements.js"];
      const n = parseInt(p.backfill ?? "", 10);
      if (Number.isFinite(n) && n > 0) args.push("--backfill", String(n));
      if (p.refreshSummaries) args.push("--refresh-summaries");
      return args;
    },
    params: [
      { key: "backfill", label: "回补页数（留空=只扫当天）", placeholder: "如 5" },
      { key: "refreshSummaries", label: "刷新公告卡摘要", kind: "checkbox" },
    ],
  },
  {
    id: "dedupe_announcements",
    label: "公告库去重",
    group: "日采",
    desc: "id 规范化、同 id/同 URL 去重合并、清理知识库孤儿卡片",
    writer: true,
    timeoutMs: 2 * 60_000,
    buildArgs: () => ["tools/dedupe_announcements.js"],
  },
  {
    id: "fetch_fulltext",
    label: "公告正文抓取",
    group: "日采",
    desc: "为缺正文的公告抓全文存档（增量；勾选 --all 全量约 20–30 分钟）",
    writer: true,
    timeoutMs: 40 * 60_000,
    buildArgs: (p) => {
      const args = ["tools/fetch_fulltext.js"];
      if (p.all) args.push("--all");
      return args;
    },
    params: [{ key: "all", label: "全量重抓（--all，很慢）", kind: "checkbox" }],
  },
  {
    id: "fetch_media",
    label: "媒体稿抓取",
    group: "日采",
    desc: "人民雄安网媒体稿（默认翻 2 页，只补新增/缺全文）",
    writer: true,
    timeoutMs: 10 * 60_000,
    buildArgs: (p) => {
      const args = ["tools/fetch_media.js"];
      const n = parseInt(p.pages ?? "", 10);
      if (Number.isFinite(n) && n > 0) args.push("--pages", String(n));
      if (p.all) args.push("--all");
      return args;
    },
    params: [
      { key: "pages", label: "翻页数（留空=2）", placeholder: "如 4" },
      { key: "all", label: "全量补全文（--all，很慢）", kind: "checkbox" },
    ],
  },
  {
    id: "suggest_attribution",
    label: "归属建议",
    group: "日采",
    desc: "为无 orgs 条目出建议报告（只建议不改库）",
    writer: true,
    timeoutMs: 10 * 60_000,
    buildArgs: (p) => {
      const args = ["tools/suggest_attribution.js"];
      if (p.refetch) args.push("--refetch");
      return args;
    },
    params: [{ key: "refetch", label: "补抓「来源：」行（--refetch）", kind: "checkbox" }],
  },
  {
    id: "vault_export",
    label: "知识库导出",
    group: "导出",
    desc: "刷新 Obsidian 新区笔记自动区（不碰手工区）",
    writer: true,
    timeoutMs: 2 * 60_000,
    buildArgs: () => ["tools/vault_export.js"],
  },
  {
    id: "generate_site",
    label: "图谱站重建",
    group: "导出",
    desc: "重新生成 雄安图谱.html + 雄安图谱_data.js",
    writer: true,
    timeoutMs: 2 * 60_000,
    buildArgs: () => ["tools/generate_site.js"],
  },
];

export function getTask(id: string): TaskDef | undefined {
  return TASKS.find((t) => t.id === id);
}
