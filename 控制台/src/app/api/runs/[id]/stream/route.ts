import { engine } from "@/lib/runner";

export const dynamic = "force-dynamic";

/** SSE 日志流：500ms 增量下发；任务结束（含被回收的孤儿）即关流 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let cursor = 0;
      let closed = false;
      const close = () => {
        if (!closed) {
          closed = true;
          clearInterval(timer);
          try {
            controller.close();
          } catch {
            /* 已关闭 */
          }
        }
      };
      const send = (data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          close();
        }
      };

      const timer = setInterval(() => {
        const view = engine.view(id);
        if (!view) {
          send({ error: "运行记录不存在" });
          close();
          return;
        }
        const delta = view.lines.slice(cursor);
        send({ lines: delta, status: view.status, total: view.lines.length });
        cursor = view.lines.length;
        if (view.status !== "running") close();
      }, 500);

      req.signal.addEventListener("abort", close);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
