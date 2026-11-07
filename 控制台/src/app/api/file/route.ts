import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { DRAFTS_DIR, SITE_HTML } from "@/lib/paths";

export const dynamic = "force-dynamic";

/**
 * 产物文件服务（白名单）：
 *  - drafts/ 子树内任意 .html / .png（周报排版稿、封面配图）
 *  - 项目根的 雄安图谱.html（图谱站预览）
 */
export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("path");
  if (!raw) return NextResponse.json({ error: "缺少 path" }, { status: 400 });

  const resolved = path.resolve(raw);
  const inDrafts = resolved.startsWith(DRAFTS_DIR + path.sep);
  const isSite = resolved === SITE_HTML;
  if (!inDrafts && !isSite) {
    return NextResponse.json({ error: "路径不在白名单（仅 drafts/ 与图谱站）" }, { status: 403 });
  }

  const ext = path.extname(resolved).toLowerCase();
  const types: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".md": "text/markdown; charset=utf-8",
  };
  const type = types[ext];
  if (!type) return NextResponse.json({ error: `不支持的文件类型：${ext}` }, { status: 400 });

  try {
    const data = fs.readFileSync(resolved);
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": type, "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: `文件不存在：${resolved}` }, { status: 404 });
  }
}
