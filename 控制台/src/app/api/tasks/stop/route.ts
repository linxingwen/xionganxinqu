import { NextResponse } from "next/server";
import { engine, StopError } from "@/lib/runner";

export const dynamic = "force-dynamic";

/** 停止一次运行（跨进程安全：先写 stop 标记，再杀任务进程树） */
export async function POST(req: Request) {
  let body: { runId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }
  if (!body.runId) return NextResponse.json({ error: "缺少 runId" }, { status: 400 });

  try {
    const result = engine.stop(body.runId);
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    if (e instanceof StopError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: e.code === "unknown_run" ? 404 : 409 });
    }
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
