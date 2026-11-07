"use client";

import { useCallback, useEffect, useState } from "react";
import StatusBadge from "./StatusBadge";
import { api, durationOf, fmtTime, SOURCE_NAMES } from "@/lib/client";
import type { Health, Overview, Run } from "@/lib/types";

export default function OverviewTab({ onGoto }: { onGoto: (t: "daily" | "weekly") => void }) {
  const [o, setO] = useState<Overview | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [overview, h] = await Promise.all([api<Overview>("/api/overview"), api<Health>("/api/healthz").catch(() => null)]);
      setO(overview);
      setHealth(h);
      setErr(null);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);

  if (err) return <div className="card"><div className="msg error">{err}</div></div>;
  if (!o) return <div className="card"><p className="hint">加载中…</p></div>;

  const s = o.stats;
  return (
    <>
      {health && (
        <div className="card">
          <h2>
            系统健康
            <span className={`badge ${health.status === "ok" ? "success" : "failed"}`} style={{ marginLeft: 8 }}>
              {health.status === "ok" ? "正常" : "有异常"}
            </span>
          </h2>
          <div className="row">
            {health.checks.map((c) => (
              <span key={c.id} className="stat" style={{ minWidth: 170 }} title={c.detail}>
                <span className={`badge ${c.ok ? "success" : c.id === "llm" ? "stopped" : "failed"}`}>
                  {c.ok ? "●" : c.id === "llm" ? "○" : "×"} {c.label}
                </span>
                <div className="hint mt8" style={{ maxWidth: 200 }}>{c.detail}</div>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <h2>
          公告主库
          <span className="sub">data/announcements.json · 更新于 {fmtTime(s.updated)}</span>
        </h2>
        <div className="grid c4">
          <div className="stat"><div className="v">{s.total.toLocaleString()}</div><div className="k">公告总条数</div></div>
          <div className="stat"><div className="v">{s.landTotal.toLocaleString()}</div><div className="k">征地拆迁类</div></div>
          <div className="stat"><div className="v">{s.noOrgs.toLocaleString()}</div><div className="k">待归属条目</div></div>
          <div className="stat"><div className="v">{Object.keys(s.sources).length}</div><div className="k">在采信息源</div></div>
        </div>
        <table className="list mt16">
          <thead><tr><th>信息源</th><th className="num">条数</th><th>最新公告日期</th></tr></thead>
          <tbody>
            {Object.entries(s.sources).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <tr key={k}>
                <td>{SOURCE_NAMES[k] ?? k}</td>
                <td className="num">{v.toLocaleString()}</td>
                <td>{s.latestBySource[k] ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card quicklinks">
        <h2>快捷入口</h2>
        {o.site.exists ? (
          <a href={`/api/file?path=${encodeURIComponent(o.site.path)}`} target="_blank" rel="noreferrer">
            打开图谱站（雄安图谱.html）
          </a>
        ) : (
          <span className="hint">图谱站尚未生成（先跑「图谱站重建」）</span>
        )}
        <div className="hint mt8">
          drafts 目录：<code>信息收集制作项目\drafts\</code>
          　知识库：<code>新区笔记\</code>
        </div>
        <div className="row mt8">
          <button className="btn primary" onClick={() => onGoto("daily")}>去日采更新 →</button>
          <button className="btn" onClick={() => onGoto("weekly")}>写文章（周报/看雄安）→</button>
        </div>
      </div>

      <div className="card">
        <h2>近期文章（周报 / 看雄安）</h2>
        {o.weeklies.length === 0 ? (
          <p className="hint">还没有周报稿，去「征地周报」页生成第一期。</p>
        ) : (
          <table className="list">
            <thead><tr><th>文件</th><th>最后修改</th></tr></thead>
            <tbody>
              {o.weeklies.map((w) => (
                <tr key={w.file}>
                  <td>
                    <a
                      href={`/api/file?path=${encodeURIComponent(w.path.replace(/\.md$/, ".html"))}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: "var(--accent)" }}
                    >
                      {w.file.replace(/\.md$/, "")}
                    </a>
                    <span className="hint">（点开排版稿 HTML，未排版则 404）</span>
                  </td>
                  <td>{fmtTime(w.mtime)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <RunTable runs={o.runs} empty="还没有运行记录。" />
    </>
  );
}

export function RunTable({ runs, empty }: { runs: Run[]; empty: string }) {
  if (runs.length === 0) return <div className="card"><p className="hint">{empty}</p></div>;
  return (
    <div className="card">
      <h2>最近任务运行</h2>
      <table className="list">
        <thead><tr><th>任务</th><th>状态</th><th>开始时间</th><th>耗时</th><th>退出码</th><th>备注</th></tr></thead>
        <tbody>
          {runs.map((r) => (
            <tr key={r.id}>
              <td>{r.label}</td>
              <td><StatusBadge s={r.status} /></td>
              <td>{fmtTime(r.startedAt)}</td>
              <td>{durationOf(r)}</td>
              <td>{r.exitCode ?? "—"}</td>
              <td className="hint">{r.note ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
