import fs from "node:fs";
import path from "node:path";
import { DRAFTS_DIR, DATA_DIR } from "./paths";
import { LAND_RE, countyOf, readDb, type AnnouncementDb } from "./announcements";
import { cnDate, cnNum, issueMark, mdDate } from "./weekly";

/**
 * 「淀边儿看雄安」线（本地动态，橙）：素材 = 人民雄安网媒体稿 + 官网/三县非征地公告。
 * 配方（profiles/xiongan.md）：每期 2~4 个话题、小节标题写结论式事实、
 * 每节收尾出处行、选题优先级 利益相关 > 服务信息 > 城市动态。
 */

export type NewsItem = {
  id: string;
  kind: "media" | "announcement";
  date: string;
  title: string;
  url: string;
  /** 展示名：人民雄安网 / 中国雄安官网·通知公告 / 容城县人民政府网 … */
  channel: string;
  domain: string;
  summary?: string;
  /** 全文存档相对路径（data/ 下），AI 成稿时读取 */
  fulltext?: string;
};

type MediaDb = { items?: Array<Record<string, unknown>> };

const OFFICIAL_CHANNELS: Record<string, { channel: string; domain: string }> = {
  tzgg: { channel: "中国雄安官网·通知公告", domain: "xiongan.gov.cn" },
  bmdt: { channel: "中国雄安官网·部门动态", domain: "xiongan.gov.cn" },
  zdxx: { channel: "中国雄安官网·重点项目", domain: "xiongan.gov.cn" },
};

/** 同一 URL 跨栏目重复入库时的栏目优先级：通知公告 > 重点项目 > 部门动态 > 三县 */
const SRC_RANK: Record<string, number> = { tzgg: 0, zdxx: 1, bmdt: 2 };

function countyChannel(source: string): { channel: string; domain: string } | null {
  const c = countyOf(source);
  return c ? { channel: `${c.name}人民政府网`, domain: c.domain } : null;
}

/** 纯函数：由公告库 + 媒体稿库聚合素材（非征地、按 URL 去重、日期倒序） */
export function aggregateNewsFromDb(
  announcements: AnnouncementDb,
  media: MediaDb,
  start: string,
  end: string,
): NewsItem[] {
  const byUrl = new Map<string, { item: NewsItem; rank: number }>();

  for (const it of announcements.items) {
    if (it.date < start || it.date > end) continue;
    if (LAND_RE.test(it.title)) continue; // 征地类归周报线，这里排除
    const meta = OFFICIAL_CHANNELS[it.source] ?? countyChannel(it.source);
    if (!meta) continue;
    const rank = SRC_RANK[it.source] ?? 3;
    const prev = byUrl.get(it.url);
    if (prev && prev.rank <= rank) continue; // 已有更优先的栏目，不覆盖
    byUrl.set(it.url, {
      item: {
        id: `ann:${it.id}`,
        kind: "announcement",
        date: it.date,
        title: it.title,
        url: it.url,
        channel: meta.channel,
        domain: meta.domain,
        summary: it.plain,
        fulltext: it.fulltext,
      },
      rank,
    });
  }

  for (const m of media.items ?? []) {
    const date = String(m.date ?? "");
    const url = String(m.url ?? "");
    if (!date || date < start || date > end) continue;
    if (!url) continue;
    byUrl.set(url, {
      item: {
        id: `media:${String(m.id ?? url)}`,
        kind: "media",
        date,
        title: String(m.title ?? ""),
        url,
        channel: "人民雄安网",
        domain: "rmxiongan.com",
        summary: typeof m.summary === "string" ? m.summary : undefined,
        fulltext: typeof m.fulltext === "string" ? m.fulltext : undefined,
      },
      rank: 0,
    });
  }

  return [...byUrl.values()].map((v) => v.item).sort((a, b) => b.date.localeCompare(a.date));
}

function readMediaDb(): MediaDb {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, "media_news.json"), "utf8")) as MediaDb;
  } catch {
    return {};
  }
}

export function aggregateNews(start: string, end: string): NewsItem[] {
  return aggregateNewsFromDb(readDb(), readMediaDb(), start, end);
}

/** 读全文存档并截断（相对路径基于 信息收集制作项目/） */
export function fulltextExcerpt(rel: string | undefined, maxChars = 1600): string | null {
  if (!rel) return null;
  try {
    const raw = fs.readFileSync(path.resolve(DATA_DIR, "..", rel), "utf8").replace(/\s+/g, " ").trim();
    if (!raw) return null;
    return raw.length > maxChars ? `${raw.slice(0, maxChars)}……（截断）` : raw;
  } catch {
    return null;
  }
}

/** 从 drafts/ 检测看雄安下一期期数 */
export function newsNextIssue(dir: string = DRAFTS_DIR): number {
  let max = 0;
  for (const f of fs.readdirSync(dir)) {
    const m = /^淀边儿看雄安_第(\d+)期_/.exec(f);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return max + 1;
}

export function newsDraftPath(issue: number, publishDate: string): string {
  return path.join(DRAFTS_DIR, `淀边儿看雄安_第${issue}期_${publishDate}.md`);
}

export type NewsDraftInput = {
  issue: number;
  /** 编发日期（今天） */
  publishDate: string;
  items: NewsItem[];
};

/** 按「看雄安配方」生成结构底稿：期头 + 分话题小节（结论式标题占位 + 出处行）+ 结语 + 声明 */
export function buildNewsDraft(input: NewsDraftInput): string {
  const { issue, publishDate, items } = input;
  const lines: string[] = [];

  lines.push(`# 淀边儿看雄安${issueMark(issue)}｜【待拟：话题A，话题B，话题C（各写一个利益点）】`);
  lines.push("");
  lines.push(
    `> 淀边儿生活 · 本地动态第 ${issue} 期（${cnDate(publishDate)}编发，含近期动态）<br>本期内容整理自中国雄安官网近期公开信息，事实转述不含评论，以官方发布为准。`,
  );
  lines.push("");
  lines.push("<!-- 选题优先级：利益相关 > 服务信息 > 城市动态；最实用的话题放第一节；成就报道一期最多 1 条 -->");
  lines.push("");

  items.forEach((it, i) => {
    lines.push(`## ${cnNum(i + 1)}、【待拟：结论式标题——时间+主体+关键事实（如「9月20日18时报名截止」），不写「最新动态」】`);
    lines.push("");
    if (it.summary) {
      lines.push(`${it.summary}`);
    } else {
      lines.push(`【待补：本节要点——对照下方全文存档整理，数字必须出自原文】`);
    }
    lines.push("");
    lines.push("<!-- 结构：时间 + 主体 + 数字要点（bullet）+ 需要读者行动的写清怎么做 -->");
    lines.push(`出处：[${it.domain}](${it.url})（${it.channel}，${mdDate(it.date)}）`);
    lines.push("");
  });

  lines.push("## 结语");
  lines.push("");
  lines.push("【待拟：两三句收尾，把本期对读者最有用的信息再点一次；不抒情、不喊口号】");
  lines.push("");
  lines.push("---");
  lines.push("");
  const sources = [...new Set(items.map((it) => `${it.channel}（${it.domain}）`))].join("、");
  lines.push(
    `**来源与声明：** 本期内容整理自${sources}，AI 辅助整理，仅作事实转述，不含评论。公众号正文不支持外部链接，各节末尾标注的域名即原文出处，可在对应网站检索标题查看原文，一切以官方发布为准。如有侵权请联系删除。`,
  );
  lines.push("");
  return lines.join("\n");
}
