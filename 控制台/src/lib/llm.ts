import fs from "node:fs";
import { NEWS_CARD_ENV, PROFILE_PATH } from "./paths";
import type { LandItem } from "./announcements";

/**
 * AI 成稿：复用 juya-news-card/.env 里的 LLM 配置（LLM_API_KEY / LLM_API_BASE_URL / LLM_MODEL），
 * OpenAI 兼容协议。未配置 key 时调用方降级为「复制提示词」模式。
 */

export type LlmConfig = { apiKey: string; baseUrl?: string; model?: string };

/** 解析 .env（envPath 可注入便于测试）；无 key 返回 null */
export function readLlmConfig(envPath: string = NEWS_CARD_ENV): LlmConfig | null {
  try {
    const raw = fs.readFileSync(envPath, "utf8");
    const env: Record<string, string> = {};
    for (const line of raw.split(/\r?\n/)) {
      const m = /^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
      if (!m) continue;
      env[m[1]] = m[2].replace(/^["']|["']$/g, "").trim();
    }
      if (!env.LLM_API_KEY || /^paste-your/i.test(env.LLM_API_KEY)) return null; // 占位符 = 未配置
    return { apiKey: env.LLM_API_KEY, baseUrl: env.LLM_API_BASE_URL, model: env.LLM_MODEL };
  } catch {
    return null;
  }
}

function readProfile(): string {
  try {
    return fs.readFileSync(PROFILE_PATH, "utf8");
  } catch {
    return "（未找到 profiles/xiongan.md，按以下底线执行：事实转述零评论；数字必须出自公告原文，缺失标「待补」；锚文字写官网域名。）";
  }
}

export type WeeklyContext = {
  issue: number;
  start: string;
  end: string;
  items: LandItem[];
  countyLatest: Record<string, LandItem | null>;
  skeleton: string;
  /** 各公告的全文摘录（key=公告 id）：村庄/面积等数字从这里取，仍没有的标待补 */
  excerpts?: Record<string, string | null>;
};

/** profileText 可注入便于测试；缺省读 profiles/xiongan.md */
export function buildWeeklyPrompt(ctx: WeeklyContext, profileText?: string): { system: string; user: string } {  const system = [
    "你是公众号「淀边儿生活」的征地周报撰稿人。下面是本号的完整内容规范，必须严格遵守：",
    "====== profiles/xiongan.md ======",
    profileText ?? readProfile(),
    "====== 规范结束 ======",
    "",
    "本次任务的补充要求：",
    "1. 只输出完整的 Markdown 正文本身（从 H1 标题开始），不要代码块包裹、不要任何解释；",
    "2. 只使用用户消息中提供的数据表写数字；数据里没有的数字一律写「待补」，绝不编造、不估算；",
    "3. 事实转述零评论、零感叹、零设问；表格原文列锚文字用官网域名；",
    "4. 期头引用块的两行必须用 <br> 衔接写成一行；",
    "5. 「本期总览」的分县一句话要点、「补偿标准提醒」若数据不足以填写，保留【待补】标记（这是给人工复核的信号，不要试图编内容填满）；",
    "6. H1 标题格式：淀边儿征地周报N｜<本周一句话总貌>，总貌要从数据里提炼（条数、村数、重点县）。",
  ].join("\n");

  const user = [
    `任务：写征地周报第 ${ctx.issue} 期（发布周期 ${ctx.start} 至 ${ctx.end}）。`,
    "",
    "## 本期公告数据（JSON，含全文摘录——村庄/面积/补偿标准等数字以全文摘录为准）",
    JSON.stringify(
      {
        条目: ctx.items.map((it) => ({
          日期: it.date,
          来源: it.source,
          县: it.county,
          标题: it.title,
          村庄: it.村庄 ?? null,
          公顷: it.公顷 ?? null,
          亩: it.亩 ?? null,
          一句话: it.plain ?? null,
          url: it.url,
          全文摘录: ctx.excerpts?.[it.id] ?? "（无存档，富化字段为准，缺失标待补）",
        })),
        三县最近一条历史: ctx.countyLatest,
      },
      null,
      2,
    ),
    "",
    "## 程序生成的结构底稿（在此骨架上成稿，保持章节结构与表格列名不变）",
    ctx.skeleton,
  ].join("\n");

  return { system, user };
}

export async function callLlm(cfg: LlmConfig, prompt: { system: string; user: string }): Promise<string> {
  const { default: OpenAI } = await import("openai");
  const client = new OpenAI({
    apiKey: cfg.apiKey,
    baseURL: cfg.baseUrl || undefined,
    timeout: 150_000, // glm-5.3-flash 带推理链，长稿输出较慢；仍防无限挂死
    maxRetries: 1,
  });
  const completion = await client.chat.completions.create({
    model: cfg.model || "gpt-4o-mini",
    temperature: 0.3,
    messages: [
      { role: "system", content: prompt.system },
      { role: "user", content: prompt.user },
    ],
  });
  const text = completion.choices[0]?.message?.content?.trim();
  if (!text) throw new Error("模型返回了空内容");
  return text;
}

export type NewsPromptItem = {
  title: string;
  date: string;
  channel: string;
  domain: string;
  url: string;
  summary?: string;
  fulltextExcerpt?: string | null;
};

export type NewsContext = {
  issue: number;
  publishDate: string;
  items: NewsPromptItem[];
  skeleton: string;
};

/** 看雄安线提示词（与征地周报同一套规范底座 + 看雄安专属配方与红线） */
export function buildNewsPrompt(ctx: NewsContext, profileText?: string): { system: string; user: string } {
  const system = [
    "你是公众号「淀边儿生活」的本地动态（淀边儿看雄安）撰稿人。下面是本号的完整内容规范，必须严格遵守：",
    "====== profiles/xiongan.md ======",
    profileText ?? readProfile(),
    "====== 规范结束 ======",
    "",
    "本次任务（看雄安线）的补充要求：",
    "1. 只输出完整的 Markdown 正文本身（从 H1 标题开始），不要代码块包裹、不要任何解释；",
    "2. 标题格式：淀边儿看雄安N｜<话题A>，<话题B>，<话题C>——每个话题写一个利益点（村名/路名/数字/行动指引），不用三名词并列；",
    "3. 小节标题（## 一、…）必须写结论式事实（时间+主体+关键事实），禁止「最新动态」「好消息」这类空词；",
    "4. 选题排序：利益相关 > 服务信息 > 城市动态，最实用的放第一节；成就报道一期最多 1 条；",
    "5. 每节结构：时间 + 主体 + 数字要点（bullet），收尾必须是出处行：出处：[域名](url)（来源名，日期）——域名与 URL 用我给你的原文数据，禁止改写；",
    "6. 数字必须出自提供的素材，缺失写「待补」，绝不编造；事实转述零评论、零感叹、零设问；",
    "7. 高危话题不做：房产/招聘撮合、时政表态、领导活动；",
    "8. 保留「## 结语」小节（两三句，把最有用的信息再点一次，不抒情）；文末声明段保持骨架给出的格式。",
  ].join("\n");

  const user = [
    `任务：写淀边儿看雄安第 ${ctx.issue} 期（${ctx.publishDate} 编发）。`,
    "",
    "## 本期素材（每条含全文摘录，按此成稿；不重要的可以合并或舍弃，保留 2~4 个话题）",
    JSON.stringify(
      ctx.items.map((it) => ({
        标题: it.title,
        日期: it.date,
        来源: `${it.channel}（${it.domain}）`,
        url: it.url,
        摘要: it.summary ?? null,
        全文摘录: it.fulltextExcerpt ?? "（无存档，以摘要为准，缺失信息标待补）",
      })),
      null,
      2,
    ),
    "",
    "## 程序生成的结构底稿（保持章节结构与出处行格式，在此之上成稿）",
    ctx.skeleton,
  ].join("\n");

  return { system, user };
}
