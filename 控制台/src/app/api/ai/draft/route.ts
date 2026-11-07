import { NextResponse } from "next/server";
import { aggregateLand, readDb } from "@/lib/announcements";
import { aggregateNews, fulltextExcerpt, newsNextIssue } from "@/lib/news";
import { buildNewsPrompt, buildWeeklyPrompt, callLlm, readLlmConfig } from "@/lib/llm";
import { nextIssue } from "@/lib/weekly";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * AI 成稿（两条产品线）。
 * mode:
 *  - "prompt"：只生成提示词（无 key 降级 / 主动复制回对话用），不调 API
 *  - "draft" ：读 key 调 LLM，返回成稿文本；无 key 返回 503 + 提示词（前端降级展示）
 * product: "land"（征地周报）| "news"（淀边儿看雄安）
 */
export async function POST(req: Request) {
  let body: {
    product?: "land" | "news";
    mode?: "draft" | "prompt";
    start?: string;
    end?: string;
    ids?: string[];
    skeleton?: string;
    issue?: number;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }
  const product = body.product === "news" ? "news" : "land";
  const mode = body.mode ?? "draft";
  const start = (body.start ?? "").trim();
  const end = (body.end ?? "").trim();
  const ids = new Set(body.ids ?? []);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
    return NextResponse.json({ error: "日期格式应为 YYYY-MM-DD" }, { status: 400 });
  }

  const skeleton = (body.skeleton ?? "").trim() || "(无底稿，请按规范自拟结构)";

  let issue: number;
  let prompt: { system: string; user: string };

  if (product === "news") {
    const items = aggregateNews(start, end).filter((it) => ids.has(it.id));
    if (items.length === 0) {
      return NextResponse.json({ error: "勾选的素材在库里找不到，请重新聚合" }, { status: 400 });
    }
    issue = body.issue && Number.isFinite(body.issue) ? body.issue : newsNextIssue();
    prompt = buildNewsPrompt({
      issue,
      publishDate: end,
      skeleton,
      items: items.map((it) => ({
        title: it.title,
        date: it.date,
        channel: it.channel,
        domain: it.domain,
        url: it.url,
        summary: it.summary,
        fulltextExcerpt: fulltextExcerpt(it.fulltext),
      })),
    });
  } else {
    const { items, countyLatest } = aggregateLand(start, end);
    const selected = items.filter((it) => ids.has(it.id));
    if (selected.length === 0) {
      return NextResponse.json({ error: "勾选的公告在库里找不到，请重新聚合" }, { status: 400 });
    }
    issue = body.issue && Number.isFinite(body.issue) ? body.issue : nextIssue();
    // 公告全文摘录：村庄/面积/补偿标准数字从原文取，程序富化字段没有也能补
    const fulltextById = new Map(readDb().items.map((it) => [it.id, it.fulltext]));
    const excerpts: Record<string, string | null> = {};
    for (const it of selected) excerpts[it.id] = fulltextExcerpt(fulltextById.get(it.id));
    prompt = buildWeeklyPrompt({ issue, start, end, items: selected, countyLatest, skeleton, excerpts });
  }

  if (mode === "prompt") {
    return NextResponse.json({ mode, product, issue, prompt });
  }

  const cfg = readLlmConfig();
  if (!cfg) {
    return NextResponse.json(
      {
        error: "未配置 LLM_API_KEY（juya-news-card/.env），已降级为提示词模式",
        code: "no_key",
        mode: "prompt",
        product,
        issue,
        prompt,
      },
      { status: 503 },
    );
  }

  try {
    const text = await callLlm(cfg, prompt);
    return NextResponse.json({ mode: "draft", product, issue, text, model: cfg.model ?? "default" });
  } catch (e) {
    return NextResponse.json(
      {
        error: `LLM 调用失败：${(e as Error).message}`,
        code: "api_error",
        mode: "prompt",
        product,
        issue,
        prompt,
      },
      { status: 502 },
    );
  }
}
