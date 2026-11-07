"use client";

import { useCallback, useEffect, useState } from "react";
import StatusBadge from "./StatusBadge";
import LogPanel from "./LogPanel";
import { api, durationOf, fmtTime } from "@/lib/client";
import type { Overview, Run, Task } from "@/lib/types";

export default function DailyTab() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [params, setParams] = useState<Record<string, Record<string, string>>>({});
  const [activeRun, setActiveRun] = useState<Run | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const o = await api<Overview>("/api/overview");
      setTasks(o.tasks);
      setRuns(o.runs);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [load]);

  const runningTaskIds = new Set(runs.filter((r) => r.status === "running").map((r) => r.taskId));
  const writerBusy = runs.some((r) => r.status === "running" && tasks.find((t) => t.id === r.taskId)?.writer);

  const start = async (t: Task) => {
    setErr(null);
    try {
      const { run } = await api<{ run: Run }>("/api/tasks/run", { taskId: t.id, params: params[t.id] ?? {} });
      setActiveRun(run);
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const stop = async (runId: string) => {
    setErr(null);
    try {
      await api("/api/tasks/stop", { runId });
    } catch (e) {
      setErr((e as Error).message);
    }
    load();
  };

  const setParam = (taskId: string, key: string, value: string) =>
    setParams((p) => ({ ...p, [taskId]: { ...(p[taskId] ?? {}), [key]: value } }));

  const groups = ["日采", "导出"] as const;

  return (
    <>
      {err && <div className="card"><div className="msg error">{err}</div></div>}
      {writerBusy && (
        <div className="card">
          <div className="msg warn">有写库任务正在运行——其他写库任务会被拒绝，等它结束或点「停止」。</div>
        </div>
      )}
      {groups.map((g) => (
        <div className="card" key={g}>
          <h2>{g === "日采" ? "采集（写库，互斥执行）" : "导出（写库，互斥执行）"}</h2>
          {tasks.filter((t) => t.group === g).map((t) => {
            const running = runningTaskIds.has(t.id);
            return (
              <div className="task-row" key={t.id}>
                <div className="info">
                  <div className="name">
                    {t.label}
                    {t.writer && <span className="writer">写库</span>}
                    {running && <span className="badge running" style={{ marginLeft: 6 }}>运行中</span>}
                  </div>
                  <div className="desc">{t.desc}</div>
                  {t.params && t.params.length > 0 && (
                    <div className="params">
                      {t.params.map((p) =>
                        p.kind === "checkbox" ? (
                          <label key={p.key}>
                            <input
                              type="checkbox"
                              checked={params[t.id]?.[p.key] === "1"}
                              onChange={(e) => setParam(t.id, p.key, e.target.checked ? "1" : "")}
                            />
                            {p.label}
                          </label>
                        ) : (
                          <label key={p.key}>
                            {p.label}
                            <input
                              type="text"
                              placeholder={p.placeholder}
                              value={params[t.id]?.[p.key] ?? ""}
                              onChange={(e) => setParam(t.id, p.key, e.target.value)}
                            />
                          </label>
                        ),
                      )}
                    </div>
                  )}
                </div>
                <button className="btn primary" disabled={running || writerBusy} onClick={() => start(t)}>
                  {running ? "运行中…" : "运行"}
                </button>
              </div>
            );
          })}
        </div>
      ))}

      {activeRun && <LogPanel run={activeRun} onDone={load} onStop={stop} />}

      <div className="card">
        <h2>运行历史</h2>
        {runs.length === 0 ? (
          <p className="hint">还没有运行记录。</p>
        ) : (
          <table className="list">
            <thead><tr><th>任务</th><th>状态</th><th>开始时间</th><th>耗时</th><th>退出码</th><th></th></tr></thead>
            <tbody>
              {runs.slice(0, 15).map((r) => (
                <tr key={r.id}>
                  <td>{r.label}</td>
                  <td><StatusBadge s={r.status} /></td>
                  <td>{fmtTime(r.startedAt)}</td>
                  <td>{durationOf(r)}</td>
                  <td>{r.exitCode ?? "—"}</td>
                  <td>
                    {r.status === "running" && (
                      <button className="btn small danger" onClick={() => stop(r.id)}>停止</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
