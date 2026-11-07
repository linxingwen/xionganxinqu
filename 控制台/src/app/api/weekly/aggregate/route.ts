import { NextResponse } from "next/server";
import { aggregateLand } from "@/lib/announcements";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { start?: string; end?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }
  const start = (body.start ?? "").trim();
  const end = (body.end ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
    return NextResponse.json({ error: "日期格式应为 YYYY-MM-DD" }, { status: 400 });
  }
  if (start > end) return NextResponse.json({ error: "起始日期晚于结束日期" }, { status: 400 });

  const { items, countyLatest } = aggregateLand(start, end);
  return NextResponse.json({ items, countyLatest, start, end });
}
