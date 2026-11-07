import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { overviewStats } from "@/lib/announcements";
import { engine } from "@/lib/runner";
import { TASKS } from "@/lib/tasks";
import { DRAFTS_DIR, SITE_HTML } from "@/lib/paths";

export const dynamic = "force-dynamic";

export async function GET() {
  let stats;
  try {
    stats = overviewStats();
  } catch (e) {
    return NextResponse.json({ error: `读取主库失败：${(e as Error).message}` }, { status: 500 });
  }

  const runs = engine.list().slice(0, 20);
  const siteExists = fs.existsSync(SITE_HTML);
  let siteMtime: string | null = null;
  if (siteExists) siteMtime = fs.statSync(SITE_HTML).mtime.toISOString();

  // 近几期稿子（两条产品线，总览展示用）
  const articleFiles = fs
    .readdirSync(DRAFTS_DIR)
    .filter((f) => /^(征地周报|淀边儿看雄安)_第\d+期_.*\.md$/.test(f))
    .sort()
    .reverse()
    .slice(0, 8);
  const weeklies = articleFiles.map((f) => ({
    file: f,
    path: path.join(DRAFTS_DIR, f),
    mtime: fs.statSync(path.join(DRAFTS_DIR, f)).mtime.toISOString(),
  }));

  return NextResponse.json({
    stats,
    tasks: TASKS,
    runs,
    weeklies,
    site: { exists: siteExists, mtime: siteMtime, path: SITE_HTML },
  });
}
