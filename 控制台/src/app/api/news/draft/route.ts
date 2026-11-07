import { NextResponse } from "next/server";
import { aggregateNews, buildNewsDraft, newsDraftPath, newsNextIssue } from "@/lib/news";
import { fileExists } from "@/lib/guard";
import { writeAtomic } from "@/lib/fsx";

export const dynamic = "force-dynamic";

const MAX_IDS = 500;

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
  if (ids.size === 0) return NextResponse.json({ error: "未勾选任何素材（建议选 2~4 条做话题）" }, { status: 400 });
  if (ids.size > MAX_IDS) return NextResponse.json({ error: `勾选条数超过上限（${MAX_IDS}）` }, { status: 400 });

  const items = aggregateNews(start, end).filter((it) => ids.has(it.id));
  if (items.length === 0) {
    return NextResponse.json({ error: "勾选的素材在库里已找不到（可能日期范围变了），请重新聚合" }, { status: 400 });
  }

  const issue =
    body.issue && Number.isInteger(body.issue) && body.issue > 0 ? body.issue : newsNextIssue();
  const target = newsDraftPath(issue, end);
  if (fileExists(target) && !body.overwrite) {
    return NextResponse.json(
      { error: `目标文件已存在：${target}`, needConfirm: true, existingPath: target },
      { status: 409 },
    );
  }
  const md = buildNewsDraft({ issue, publishDate: end, items });
  writeAtomic(target, md);
  return NextResponse.json({ path: target, md, issue, count: items.length });
}
