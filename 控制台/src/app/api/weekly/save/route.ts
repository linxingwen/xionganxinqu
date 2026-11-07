import { NextResponse } from "next/server";
import fs from "node:fs";
import { validateArticlePath } from "@/lib/guard";
import { writeAtomic } from "@/lib/fsx";

export const dynamic = "force-dynamic";

const MAX_BODY = 2_000_000; // 2MB：文章 md 正常 <100KB，超限视为异常请求

/** 保存编辑器里的稿子（只允许覆盖 drafts/ 内征地周报/看雄安两种命名的 md） */
export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > MAX_BODY) {
    return NextResponse.json({ error: `请求体超过 ${MAX_BODY / 1000}KB 上限` }, { status: 413 });
  }
  let body: { path?: string; content?: string };
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }
  const target = body.path ? validateArticlePath(body.path) : null;
  if (!target) return NextResponse.json({ error: "路径不在白名单（drafts/ 征地周报_ 或 淀边儿看雄安_ 命名）" }, { status: 400 });
  if (typeof body.content !== "string") return NextResponse.json({ error: "缺少 content" }, { status: 400 });

  writeAtomic(target, body.content);
  return NextResponse.json({ path: target, bytes: Buffer.byteLength(body.content, "utf8") });
}

