import { NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { INFO_DIR } from "@/lib/paths";
import { fileExists, validateDraftsMdPath } from "@/lib/guard";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const run = promisify(execFile);

/** 排版：python tools/typeset_v2.py <in.md> <out.html>（产物与输入同目录同名 .html） */
export async function POST(req: Request) {
  let body: { path?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }
  const input = body.path ? validateDraftsMdPath(body.path) : null;
  if (!input) return NextResponse.json({ error: "路径不在白名单（drafts/ 下 .md）" }, { status: 400 });
  if (!fileExists(input)) return NextResponse.json({ error: `文件不存在：${input}` }, { status: 404 });

  const output = input.replace(/\.md$/i, ".html");
  try {
    const { stdout, stderr } = await run(
      "python",
      ["tools/typeset_v2.py", input, output],
      {
        cwd: INFO_DIR,
        windowsHide: true,
        timeout: 30_000,
        encoding: "utf8",
        env: { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" },
      },
    );
    if (!fileExists(output)) {
      return NextResponse.json({ error: "排版结束但未产出 HTML，请看日志", stdout, stderr }, { status: 500 });
    }
    return NextResponse.json({ htmlPath: output, stdout: stdout.slice(-2000), stderr: stderr.slice(-2000) });
  } catch (e) {
    const err = e as Error & { stderr?: string; stdout?: string };
    return NextResponse.json(
      { error: `排版失败：${err.message}`, stderr: (err.stderr ?? "").slice(-2000) },
      { status: 500 },
    );
  }
}

export const runtime = "nodejs";
