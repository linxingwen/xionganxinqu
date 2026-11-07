"use client";

import { useState } from "react";
import { api, daysAgoIso, isoLocal, mondayIso, SOURCE_NAMES } from "@/lib/client";
import type { LandItem, LlmPrompt } from "@/lib/types";

/** 看雄安素材条目（与 /api/news/aggregate 返回一致） */
type NewsItem = {
  id: string;
  kind: "media" | "announcement";
  date: string;
  title: string;
  url: string;
  channel: string;
  domain: string;
  summary?: string;
};

type Product = "land" | "news";

const PRODUCT_META: Record<Product, {
  name: string;
  badge: string;
  step1Title: string;
  step1Sub: string;
  pickHint: string;
}> = {
  land: {
    name: "征地周报",
    badge: "征地周报（蓝）",
    step1Title: "① 聚合本周征地公告",
    step1Sub: "主库 → 征地拆迁类条目（关键词：征地/征收/补偿安置等）",
    pickHint: "已全选，可手动去掉不要的",
  },
  news: {
    name: "看雄安",
    badge: "看雄安（橙）",
    step1Title: "① 聚合近期动态素材",
    step1Sub: "人民雄安网媒体稿 + 官网/三县非征地公告（建议挑 2~4 条做话题）",
    pickHint: "建议勾 2~4 条：利益相关 > 服务信息 > 城市动态",
  },
};

export default function WeeklyTab() {
  const [product, setProduct] = useState<Product>("land");
  const meta = PRODUCT_META[product];

  const [start, setStart] = useState(mondayIso());
  const [end, setEnd] = useState(isoLocal(new Date()));
  const [landItems, setLandItems] = useState<LandItem[] | null>(null);
  const [newsItems, setNewsItems] = useState<NewsItem[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState<{ path: string; md: string; issue: number } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [promptBox, setPromptBox] = useState<LlmPrompt | null>(null);
  const [aiModel, setAiModel] = useState<string | null>(null);
  const [htmlPath, setHtmlPath] = useState<string | null>(null);

  const items: { id: string; date: string; title: string; url: string; meta: string }[] | null =
    product === "land"
      ? landItems?.map((it) => ({
          id: it.id, date: it.date, title: it.title, url: it.url,
          meta: [
            it.county ?? SOURCE_NAMES[it.source] ?? it.source,
            it.村庄 ? `村庄：${it.村庄}` : "",
            typeof it.公顷 === "number" ? `约 ${it.公顷.toFixed(2)} 公顷` : "",
            it.plain ? `· ${it.plain.slice(0, 50)}` : "",
          ].filter(Boolean).join("　"),
        })) ?? null
      : newsItems?.map((it) => ({
          id: it.id, date: it.date, title: it.title, url: it.url,
          meta: [it.channel, it.summary ? it.summary.slice(0, 60) : ""].filter(Boolean).join("　"),
        })) ?? null;

  const note = (m: string | null) => setOk(m);
  const fail = (m: string | null) => setErr(m);

  const switchProduct = (p: Product) => {
    if (p === product) return;
    setProduct(p);
    setLandItems(null);
    setNewsItems(null);
    setSelected(new Set());
    setDraft(null);
    setDirty(false);
    setPromptBox(null);
    setHtmlPath(null);
    setErr(null);
    setOk(null);
    // 默认窗口：周报=本周（周一口径），看雄安=近 7 天（动态日更）
    setStart(p === "land" ? mondayIso() : daysAgoIso(6));
    setEnd(isoLocal(new Date()));
  };

  const doAggregate = async () => {
    setBusy("aggregate"); fail(null); note(null);
    try {
      const endpoint = product === "land" ? "/api/weekly/aggregate" : "/api/news/aggregate";
      const r = await api<{ items: unknown[] }>(endpoint, { start, end });
      if (product === "land") setLandItems(r.items as LandItem[]);
      else setNewsItems(r.items as NewsItem[]);
      setSelected(new Set((r.items as { id: string }[]).map((i) => i.id)));
      note(`聚合到 ${r.items.length} 条，${meta.pickHint}。`);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const preset = (s: string, e: string) => {
    setStart(s); setEnd(e);
    setLandItems(null); setNewsItems(null); setSelected(new Set());
  };

  const doCreateDraft = async (overwrite = false) => {
    setBusy("draft"); fail(null); note(null);
    try {
      const endpoint = product === "land" ? "/api/weekly/draft" : "/api/news/draft";
      const r = await api<{ path: string; md: string; issue: number }>(endpoint, {
        start, end, ids: [...selected], overwrite, issue: draft?.issue,
      });
      setDraft(r);
      setDirty(false);
      setHtmlPath(null);
      note(`底稿已生成：${r.path}`);
    } catch (e) {
      const data = (e as { data?: { needConfirm?: boolean; existingPath?: string } }).data;
      if (data?.needConfirm && confirm(`目标文件已存在：\n${data.existingPath}\n\n覆盖它吗？`)) {
        return doCreateDraft(true);
      }
      fail((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const doSave = async () => {
    if (!draft) return;
    setBusy("save"); fail(null);
    try {
      await api("/api/weekly/save", { path: draft.path, content: draft.md });
      setDirty(false);
      note("已保存到 drafts/。");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const doAi = async (mode: "draft" | "prompt") => {
    setBusy(`ai-${mode}`); fail(null); note(null); setPromptBox(null);
    try {
      const r = await api<{ text?: string; model?: string; prompt?: LlmPrompt; issue: number; mode: string }>(
        "/api/ai/draft",
        { product, mode, start, end, ids: [...selected], skeleton: draft?.md, issue: draft?.issue },
      );
      if (r.mode === "draft" && r.text) {
        setDraft((d) => (d ? { ...d, md: r.text! } : d));
        setDirty(true);
        setAiModel(r.model ?? null);
        note(`AI 成稿完成（${r.model}），已回填编辑器——请人工复核数字后保存。`);
      } else if (r.prompt) {
        setPromptBox(r.prompt);
        note("提示词已生成，复制后贴回 ZCode 对话，成稿再贴回编辑器。");
      }
    } catch (e) {
      const data = (e as { data?: { prompt?: LlmPrompt } }).data;
      if (data?.prompt) setPromptBox(data.prompt);
      fail(`${(e as Error).message}（下方已给出提示词，可复制回对话完成成稿）`);
    } finally {
      setBusy(null);
    }
  };

  const doTypeset = async () => {
    if (!draft) return;
    if (dirty && !confirm("编辑器里有未保存的修改，排版用的是磁盘上的旧版本。先排版吗？")) return;
    setBusy("typeset"); fail(null);
    try {
      const r = await api<{ htmlPath: string }>("/api/weekly/typeset", { path: draft.path });
      setHtmlPath(r.htmlPath);
      note(`排版完成：${r.htmlPath}`);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const copyPrompt = async () => {
    if (!promptBox) return;
    const text = `${promptBox.system}\n\n======\n\n${promptBox.user}`;
    try {
      await navigator.clipboard.writeText(text);
      note("提示词已复制到剪贴板。");
    } catch {
      note("复制失败，请展开提示词手动全选复制。");
    }
  };

  const hasSelection = selected.size > 0 && !!items;

  return (
    <>
      {/* 产品线入口 */}
      <div className="card">
        <h2>内容产品线 <span className="sub">选一条线走四步：聚合 → 底稿 → AI 成稿 → 排版</span></h2>
        <div className="row">
          <button
            className={`btn ${product === "land" ? "primary" : ""}`}
            style={product === "land" ? { background: "#1d4ed8", borderColor: "#1d4ed8" } : undefined}
            onClick={() => switchProduct("land")}
          >
            征地周报 · 来一期
          </button>
          <button
            className={`btn ${product === "news" ? "primary" : ""}`}
            style={product === "news" ? { background: "#b45309", borderColor: "#b45309" } : undefined}
            onClick={() => switchProduct("news")}
          >
            看雄安 · 来一期
          </button>
          <span className="hint">
            {product === "land"
              ? "素材=征地类公告，产出「总览→分县明细→补偿标准提醒」结构（合集：雄安征地）"
              : "素材=媒体稿+非征地公告，产出分话题小节、结论式标题（合集：淀边儿看雄安）"}
          </span>
        </div>
      </div>

      {/* 第 1 步：聚合 */}
      <div className="card">
        <h2>{meta.step1Title} <span className="sub">{meta.step1Sub}</span></h2>
        <div className="row">
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          <span className="hint">至</span>
          <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          <button className="btn small" onClick={() => preset(product === "land" ? mondayIso() : daysAgoIso(6), isoLocal(new Date()))}>
            {product === "land" ? "本周" : "近7天"}
          </button>
          <button className="btn small" onClick={() => preset(daysAgoIso(13), isoLocal(new Date()))}>近14天</button>
          <button className="btn small" onClick={() => preset(daysAgoIso(29), isoLocal(new Date()))}>近30天</button>
          <span className="spacer" />
          <button className="btn primary" disabled={busy === "aggregate"} onClick={doAggregate}>
            {busy === "aggregate" ? "聚合中…" : "聚合"}
          </button>
        </div>

        {items && (
          <>
            <div className="row mt8">
              <span className="hint">共 {items.length} 条，已选 {selected.size} 条</span>
              <button className="btn small" onClick={() => setSelected(new Set(items.map((i) => i.id)))}>全选</button>
              <button className="btn small" onClick={() => setSelected(new Set())}>清空</button>
            </div>
            <div className="checks mt8">
              {items.length === 0 && <p className="hint" style={{ padding: 12 }}>这个时间段没有可用素材。</p>}
              {items.map((it) => (
                <label className="item" key={it.id}>
                  <input type="checkbox" checked={selected.has(it.id)} onChange={() => toggle(it.id)} />
                  <span>
                    <span className="meta">[{it.date}]</span> {it.title}
                    <div className="meta">
                      {it.meta} <a href={it.url} target="_blank" rel="noreferrer">原文</a>
                    </div>
                  </span>
                </label>
              ))}
            </div>
          </>
        )}
      </div>

      {/* 第 2 步：底稿 */}
      <div className={`card step ${items && hasSelection ? "on" : "disabled"}`}>
        <div className="step-title"><span className="no">2</span>生成结构底稿</div>
        <p className="hint">
          {product === "land"
            ? <>按规范生成「总览 → 分县明细表 → 补偿标准提醒 → 程序提醒」骨架，数字预填（缺失标待补），存为 <code>drafts/征地周报_第N期_{end}.md</code>。</>
            : <>按规范生成期头 + 分话题小节（结论式标题占位 + 出处行已按素材填好）+ 结语骨架，存为 <code>drafts/淀边儿看雄安_第N期_{end}.md</code>。</>}
        </p>
        <button className="btn primary" disabled={!hasSelection || busy === "draft"} onClick={() => doCreateDraft(false)}>
          {busy === "draft" ? "生成中…" : "生成底稿"}
        </button>
        {draft && (
          <>
            <div className="row mt8">
              <span className="hint">
                当前稿：<code>{draft.path.split("\\").pop()}</code>（第{draft.issue}期）
                {dirty && <b style={{ color: "var(--warn)" }}>　有未保存修改</b>}
              </span>
              <span className="spacer" />
              <button className="btn" disabled={busy === "save"} onClick={doSave}>{busy === "save" ? "保存中…" : "保存"}</button>
            </div>
            <textarea
              className="editor mt8"
              value={draft.md}
              onChange={(e) => { setDraft({ ...draft, md: e.target.value }); setDirty(true); }}
              spellCheck={false}
            />
          </>
        )}
      </div>

      {/* 第 3 步：AI 成稿 */}
      <div className={`card step ${draft ? "on" : "disabled"}`}>
        <div className="step-title"><span className="no">3</span>AI 成稿 / 润色</div>
        <p className="hint">
          直连大模型按 profiles/xiongan.md 规范成稿（{meta.badge}线配方；看雄安会附每条素材的全文摘录）。没有 key 时自动降级为「复制提示词」——
          贴回 ZCode 对话成稿后，把正文贴回上方编辑器。
        </p>
        <div className="row">
          <button className="btn primary" disabled={!draft || !!busy?.startsWith("ai")} onClick={() => doAi("draft")}>
            {busy === "ai-draft" ? "成稿中…" : "AI 成稿"}
          </button>
          <button className="btn" disabled={!draft || !!busy?.startsWith("ai")} onClick={() => doAi("prompt")}>
            {busy === "ai-prompt" ? "生成中…" : "复制提示词（回对话成稿）"}
          </button>
          {aiModel && <span className="hint">上次成稿模型：{aiModel}</span>}
        </div>
        {promptBox && (
          <details className="promptBox" open>
            <summary>
              提示词（系统规范 + 本期素材，{promptBox.issue} 期）　
              <button className="btn small" onClick={copyPrompt}>复制全部</button>
            </summary>
            <pre>{promptBox.system}</pre>
            <pre>{promptBox.user}</pre>
          </details>
        )}
      </div>

      {/* 第 4 步：排版预览 */}
      <div className={`card step ${draft ? "on" : "disabled"}`}>
        <div className="step-title"><span className="no">4</span>排版预览</div>
        <p className="hint">跑 typeset_v2.py（组件层排版），产出同名 .html。发布仍是人工步骤：整页复制粘贴到公众号后台，按 SOP 设置面板。</p>
        <button className="btn primary" disabled={!draft || busy === "typeset"} onClick={doTypeset}>
          {busy === "typeset" ? "排版中…" : "排版"}
        </button>
        {htmlPath && (
          <div className="mt8">
            <div className="row">
              <a className="btn small" href={`/api/file?path=${encodeURIComponent(htmlPath)}`} target="_blank" rel="noreferrer">
                新窗口打开 HTML
              </a>
              <span className="hint">产物：<code>{htmlPath.split("\\").pop()}</code></span>
            </div>
            <iframe className="preview mt8" src={`/api/file?path=${encodeURIComponent(htmlPath)}`} title="排版预览" />
          </div>
        )}
      </div>

      {(err || ok) && (
        <div className="card">
          {err && <div className="msg error" style={{ marginTop: 0 }}>{err}</div>}
          {ok && <div className="msg ok" style={err ? { marginTop: 8 } : { marginTop: 0 }}>{ok}</div>}
        </div>
      )}
    </>
  );
}
