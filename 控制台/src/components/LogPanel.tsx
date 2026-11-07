"use client";

import { useEffect, useRef, useState } from "react";
import StatusBadge from "./StatusBadge";
import { api } from "@/lib/client";
import type { Run } from "@/lib/types";

export default function LogPanel({
  run,
  onDone,
  onStop,
}: {
  run: Run;
  onDone: () => void;
  onStop?: (runId: string) => void;
}) {
  const [lines, setLines] = useState<string[]>([]);
  const [status, setStatus] = useState<Run["status"]>("running");
  const [stopping, setStopping] = useState(false);
  const boxRef = useRef<HTMLPreElement>(null);
  const doneRef = useRef(false);

  useEffect(() => {
    setLines([]);
    setStatus("running");
    doneRef.current = false;
    let poll: ReturnType<typeof setInterval> | null = null;

    const finish = (s: Run["status"]) => {
      if (doneRef.current) return;
      doneRef.current = true;
      setStatus(s);
      if (poll) clearInterval(poll);
      onDone();
    };

    const es = new EventSource(`/api/runs/${encodeURIComponent(run.id)}/stream`);
    es.onmessage = (ev) => {
      const d = JSON.parse(ev.data) as { lines?: string[]; status?: Run["status"]; error?: string };
      if (d.error) {
        setLines((l) => [...l, `[console] ${d.error}`]);
        finish("failed");
        es.close();
        return;
      }
      if (d.lines?.length) setLines((l) => [...l, ...d.lines!].slice(-3000));
      if (d.status && d.status !== "running") {
        finish(d.status);
        es.close();
      }
    };
    // SSE 断开（刷新/网络抖动）：转轮询兜底
    es.onerror = () => {
      es.close();
      if (doneRef.current) return;
      poll = setInterval(async () => {
        try {
          const v = await api<{ lines: string[]; status: Run["status"] }>(
            `/api/tasks/run?runId=${encodeURIComponent(run.id)}`,
          );
          setLines(v.lines.slice(-3000));
          if (v.status !== "running") finish(v.status);
        } catch {
          /* 下一轮再试 */
        }
      }, 1200);
    };
    return () => {
      es.close();
      if (poll) clearInterval(poll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.id]);

  useEffect(() => {
    boxRef.current?.scrollTo(0, boxRef.current.scrollHeight);
  }, [lines]);

  return (
    <div className="card">
      <h2>
        运行日志：{run.label} <StatusBadge s={status} />
        <span className="sub">runId {run.id}</span>
        {status === "running" && onStop && (
          <button
            className="btn small danger"
            style={{ marginLeft: 10 }}
            disabled={stopping}
            onClick={async () => {
              setStopping(true);
              onStop(run.id);
            }}
          >
            {stopping ? "停止中…" : "停止任务"}
          </button>
        )}
      </h2>
      <pre className="log" ref={boxRef}>{lines.join("\n") || "（等待输出…）"}</pre>
    </div>
  );
}
