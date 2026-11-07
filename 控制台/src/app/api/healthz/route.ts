import { NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import { ANNOUNCEMENTS_JSON, SITE_HTML, TOOLS_DIR } from "@/lib/paths";
import { readLlmConfig } from "@/lib/llm";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const run = promisify(execFile);

export type HealthCheck = { id: string; label: string; ok: boolean; detail?: string };

export async function GET() {
  const checks: HealthCheck[] = [];

  // 公告主库可解析
  try {
    const db = JSON.parse(fs.readFileSync(ANNOUNCEMENTS_JSON, "utf8"));
    const ok = Array.isArray(db.items);
    checks.push({ id: "db", label: "公告主库", ok, detail: ok ? `${db.items.length} 条 · 更新于 ${db.updated ?? "?"}` : "items 不是数组" });
  } catch (e) {
    checks.push({ id: "db", label: "公告主库", ok: false, detail: (e as Error).message });
  }

  // 采集脚本在位
  const collectOk = fs.existsSync(path.join(TOOLS_DIR, "collect_daily.js"));
  checks.push({ id: "tools", label: "采集脚本", ok: collectOk, detail: collectOk ? TOOLS_DIR : "tools/collect_daily.js 不存在" });

  // Python 排版链路（typeset 按钮依赖）
  try {
    const { stdout } = await run("python", ["-c", "import sys; print(sys.version.split()[0])"], {
      timeout: 5000,
      windowsHide: true,
    });
    checks.push({ id: "python", label: "Python 排版链路", ok: true, detail: `v${stdout.trim()}` });
  } catch {
    checks.push({ id: "python", label: "Python 排版链路", ok: false, detail: "python 不在 PATH（排版按钮会失败）" });
  }

  // LLM key 不配是正常工作流（对话成稿模式）：AI 成稿按钮自动降级为「复制提示词」
  const cfg = readLlmConfig();
  const keyIsPlaceholder = !!cfg && /paste-your/i.test(cfg.apiKey);
  checks.push({
    id: "llm",
    label: "AI 成稿（LLM key）",
    ok: !!cfg && !keyIsPlaceholder,
    detail: cfg && !keyIsPlaceholder
      ? `模型 ${cfg.model ?? "默认"} · 已直连`
      : "未配置直连——「AI 成稿」自动走「复制提示词 → 对话成稿」流程（把提示词贴给 ZCode，成稿贴回编辑器）",
  });

  // 图谱站产物
  const siteOk = fs.existsSync(SITE_HTML);
  checks.push({ id: "site", label: "图谱站产物", ok: siteOk, detail: siteOk ? "雄安图谱.html 就绪" : "尚未生成（跑一次「图谱站重建」）" });

  // LLM 未配置/占位 = 选定的工作流，不计 degraded；其余任一失败才算
  const degraded = checks.some((c) => c.id !== "llm" && !c.ok);
  return NextResponse.json({ status: degraded ? "degraded" : "ok", checks });
}
