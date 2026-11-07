import fs from "node:fs";
import { ANNOUNCEMENTS_JSON } from "./paths";

/** data/announcements.json 条目（只声明控制台用到的字段） */
export type Announcement = {
  id: string;
  date: string;
  title: string;
  url: string;
  source: string;
  orgs?: string[];
  文号?: string;
  fulltext?: string;
  /** 库里实际是数组；对控制台统一归一化为顿号连接的字符串 */
  村庄?: string[] | string;
  公顷?: number;
  亩?: number;
  位置?: string;
  plain?: string;
};

export type AnnouncementDb = { updated?: string; items: Announcement[] };

export const COUNTIES = [
  { source: "xiongxian", name: "雄县", domain: "xiongxian.gov.cn" },
  { source: "rongcheng", name: "容城县", domain: "hbrc.gov.cn" },
  { source: "anxin", name: "安新县", domain: "anxin.gov.cn" },
] as const;

export function countyOf(source: string): { name: string; domain: string } | null {
  const hit = COUNTIES.find((c) => c.source === source);
  return hit ? { name: hit.name, domain: hit.domain } : null;
}

/** 征地拆迁类标题关键词（与「写征地周报」口令口径一致） */
export const LAND_RE = /征地|征收|补偿安置|预公告|拟征收|征收土地/;

export function readDb(): AnnouncementDb {
  const raw = JSON.parse(fs.readFileSync(ANNOUNCEMENTS_JSON, "utf8")) as AnnouncementDb;
  return { updated: raw.updated, items: Array.isArray(raw.items) ? raw.items : [] };
}

export type OverviewStats = {
  updated?: string;
  total: number;
  noOrgs: number;
  sources: Record<string, number>;
  landTotal: number;
  latestBySource: Record<string, string>;
};

/** 主库 1.28MB，总览 30s 轮询；按 mtime 缓存，文件没变不重新解析 */
let statsCache: { mtimeMs: number; stats: OverviewStats } | null = null;

export function overviewStats(): OverviewStats {
  const mtimeMs = fs.statSync(ANNOUNCEMENTS_JSON).mtimeMs;
  if (statsCache && statsCache.mtimeMs === mtimeMs) return statsCache.stats;
  const db = readDb();
  const sources: Record<string, number> = {};
  const latestBySource: Record<string, string> = {};
  let noOrgs = 0;
  let landTotal = 0;
  for (const it of db.items) {
    sources[it.source] = (sources[it.source] ?? 0) + 1;
    if (!latestBySource[it.source] || it.date > latestBySource[it.source]) latestBySource[it.source] = it.date;
    if (!it.orgs || it.orgs.length === 0) noOrgs++;
    if (LAND_RE.test(it.title)) landTotal++;
  }
  const stats: OverviewStats = { updated: db.updated, total: db.items.length, noOrgs, sources, landTotal, latestBySource };
  statsCache = { mtimeMs, stats };
  return stats;
}

export type LandItem = {
  id: string;
  date: string;
  title: string;
  url: string;
  source: string;
  county: string | null;
  domain: string | null;
  文号?: string;
  村庄?: string;
  公顷?: number;
  亩?: number;
  plain?: string;
};

function toLandItem(it: Announcement): LandItem {
  const c = countyOf(it.source);
  return {
    id: it.id,
    date: it.date,
    title: it.title,
    url: it.url,
    source: it.source,
    county: c?.name ?? null,
    domain: c?.domain ?? null,
    文号: it.文号,
    村庄: Array.isArray(it.村庄) ? it.村庄.join("、") : it.村庄,
    公顷: it.公顷,
    亩: it.亩,
    plain: it.plain,
  };
}

/**
 * 聚合一段时间内的征地拆迁类公告（纯函数，可注入 db 便于测试）。
 * 同一 URL 会因官网多栏目重复入库（tzgg/bmdt），按 URL 去重、三县源优先。
 */
export function aggregateFromDb(
  db: AnnouncementDb,
  start: string,
  end: string,
): {
  items: LandItem[];
  countyLatest: Record<string, LandItem | null>;
} {
  const byUrl = new Map<string, Announcement>();
  for (const it of db.items) {
    if (it.date < start || it.date > end) continue;
    if (!LAND_RE.test(it.title)) continue;
    const prev = byUrl.get(it.url);
    if (!prev || (countyOf(it.source) && !countyOf(prev.source))) byUrl.set(it.url, it);
  }
  const items = [...byUrl.values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(toLandItem);

  const countyLatest: Record<string, LandItem | null> = {};
  for (const c of COUNTIES) {
    const latest = db.items
      .filter((it) => it.source === c.source && LAND_RE.test(it.title))
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    countyLatest[c.name] = latest ? toLandItem(latest) : null;
  }
  return { items, countyLatest };
}

export function aggregateLand(start: string, end: string) {
  return aggregateFromDb(readDb(), start, end);
}
