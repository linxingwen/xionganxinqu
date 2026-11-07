import { NextResponse } from "next/server";
import { engine, StartError } from "@/lib/runner";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { taskId?: string; params?: Record<string, string> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }
  if (!body.taskId) return NextResponse.json({ error: "缺少 taskId" }, { status: 400 });

  try {
    const run = engine.start(body.taskId, body.params ?? {});
    return NextResponse.json({ run });
  } catch (e) {
    if (e instanceof StartError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 409 });
    }
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

/** 前端轮询兜底（SSE 断开时用）：GET /api/tasks/run?runId=xxx */
export async function GET(req: Request) {
  const runId = new URL(req.url).searchParams.get("runId");
  if (!runId) return NextResponse.json({ error: "缺少 runId" }, { status: 400 });
  const view = engine.view(runId);
  if (!view) return NextResponse.json({ error: "运行记录不存在" }, { status: 404 });
  return NextResponse.json(view);
}
