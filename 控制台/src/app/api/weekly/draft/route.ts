import { NextResponse } from "next/server";
import { aggregateLand, type LandItem } from "@/lib/announcements";
import { buildDraft, draftPath, nextIssue } from "@/lib/weekly";
import { fileExists } from "@/lib/guard";
import { writeAtomic } from "@/lib/fsx";

export const dynamic = "force-dynamic";

const MAX_IDS = 500; // 一周征地公告不可能超过这个量级，超限视为异常请求

export async function POST(req: Request) {
  let body: { start?: string; end?: string; ids?: string[]; overwrite?: boolean; issue?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }
  const start = (body.start ?? "").trim();
  const end = (body.end ?? "").trim();
  const ids = new Set(body.ids ?? []);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
    return NextResponse.json({ error: "日期格式应为 YYYY-MM-DD" }, { status: 400 });
  }
  if (ids.size === 0) return NextResponse.json({ error: "未勾选任何公告" }, { status: 400 });
  if (ids.size > MAX_IDS) return NextResponse.json({ error: `勾选条数超过上限（${MAX_IDS}）` }, { status: 400 });

  const { items, countyLatest } = aggregateLand(start, end);
  const selected: LandItem[] = items.filter((it) => ids.has(it.id));
  if (selected.length === 0) {
    return NextResponse.json({ error: "勾选的公告在库里已找不到（可能日期范围变了），请重新聚合" }, { status: 400 });
  }

  // 已生成过底稿时锁定同一期号（重复点击 → 撞名 409 → 确认覆盖），否则自动取下一期
  const issue =
    body.issue && Number.isInteger(body.issue) && body.issue > 0 ? body.issue : nextIssue();
  const target = draftPath(issue, end);
  if (fileExists(target) && !body.overwrite) {
    return NextResponse.json(
      { error: `目标文件已存在：${target}`, needConfirm: true, existingPath: target },
      { status: 409 },
    );
  }
  const md = buildDraft({ issue, start, end, items: selected, countyLatest });
  writeAtomic(target, md);
  return NextResponse.json({ path: target, md, issue, count: selected.length });
}
