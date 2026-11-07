import fs from "node:fs";
import path from "node:path";
import { DRAFTS_DIR } from "./paths";
import type { LandItem } from "./announcements";

/** 带圈期号（已发样稿风格：征地周报② / 看雄安⑦）；1–50 覆盖，超出回退「第N期」 */
export function issueMark(n: number): string {
  if (n >= 1 && n <= 20) return String.fromCharCode(0x2460 + n - 1);
  if (n >= 21 && n <= 35) return String.fromCharCode(0x3251 + n - 21);
  if (n >= 36 && n <= 50) return String.fromCharCode(0x32b1 + n - 36);
  return `第${n}期`;
}

/** 从 drafts/ 现有文件检测下一期期数（征地周报_第N期_*.md 的最大 N + 1；dir 可注入便于测试） */
export function nextIssue(dir: string = DRAFTS_DIR): number {
  let max = 0;
  for (const f of fs.readdirSync(dir)) {
    const m = /^征地周报_第(\d+)期_/.exec(f);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return max + 1;
}

export function draftPath(issue: number, endDate: string): string {
  return path.join(DRAFTS_DIR, `征地周报_第${issue}期_${endDate}.md`);
}

export function mdDate(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${parseInt(m, 10)}月${parseInt(d, 10)}日`;
}

export function cnDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${y}年${parseInt(m, 10)}月${parseInt(d, 10)}日`;
}

/** 中文小节序号（一、二、…十），超出十回退数字 */
export function cnNum(n: number): string {
  const digits = "〇一二三四五六七八九";
  if (n <= 10) return n === 10 ? "十" : digits[n];
  if (n < 20) return `十${digits[n % 10]}`;
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return `${digits[tens]}十${ones ? digits[ones] : ""}`;
  }
  return String(n);
}

function splitVillages(v?: string): string[] {
  if (!v) return [];
  return v.split(/[、，,;；\s]+/).map((s) => s.trim()).filter(Boolean);
}

export type DraftInput = {
  issue: number;
  start: string;
  end: string;
  items: LandItem[];
  countyLatest: Record<string, LandItem | null>;
};

/** 按 profiles/xiongan.md「征地周报配方」生成结构底稿；数字只来自所选条目，缺失一律待补 */
export function buildDraft(input: DraftInput): string {
  const { issue, start, end, items, countyLatest } = input;

  const byCounty = new Map<string, LandItem[]>();
  for (const c of ["雄县", "容城县", "安新县"]) byCounty.set(c, []);
  const other: LandItem[] = [];
  for (const it of items) {
    if (it.county && byCounty.has(it.county)) byCounty.get(it.county)!.push(it);
    else other.push(it);
  }

  // 数字口径：只统计有数据的条目，缺的如实标注
  const areaItems = items.filter((it) => typeof it.公顷 === "number");
  const areaSum = areaItems.reduce((s, it) => s + (it.公顷 ?? 0), 0);
  const muSum = areaSum * 15;
  const missingArea = items.length - areaItems.length;
  const allVillages = new Set<string>();
  let hasVillageField = false;
  for (const it of items) {
    const vs = splitVillages(it.村庄);
    if (vs.length) hasVillageField = true;
    for (const v of vs) allVillages.add(v);
  }
  const villageCount = allVillages.size;

  const lines: string[] = [];
  lines.push(`# 淀边儿征地周报${issueMark(issue)}｜【待拟：本周一句话总貌】`);
  lines.push("");
  lines.push(
    `> 淀边儿生活 · 征地信息周报 第${issue}期（${cnDate(start)}—${cnDate(end)}）<br>全部信息转述自雄县、容城、安新县人民政府公告原文（各条目标注官网出处），以官方发布为准。`,
  );
  lines.push("");
  lines.push("## 本期总览");
  lines.push("");
  const totalLine = `${mdDate(start)}至${mdDate(end)}，共录入征地相关公告 **${items.length} 条**`;
  if (hasVillageField && villageCount > 0) {
    lines.push(`${totalLine}，涉及 **${villageCount} 个村庄**（按富化字段统计，须对照原文复核）。`);
  } else {
    lines.push(`${totalLine}，涉及村庄数【待补】。`);
  }
  if (areaItems.length > 0) {
    lines.push(
      `有面积数据的 ${areaItems.length} 条合计约 **${areaSum.toFixed(2)} 公顷（约 ${muSum.toFixed(1)} 亩）**${missingArea > 0 ? `；另有 ${missingArea} 条面积【待补】` : ""}。`,
    );
  } else {
    lines.push(`面积合计【待补】（所选条目暂无富化面积数据，须从公告原文补）。`);
  }
  lines.push("");
  lines.push("<!-- 分县一句话要点：对照下方明细表手写/AI 生成，每县一句 -->");
  for (const c of ["雄县", "容城县", "安新县"]) {
    const list = byCounty.get(c)!;
    lines.push(`- **${c} ${list.length} 条**：【待补要点】`);
  }
  if (other.length) lines.push(`- **新区官网等其他来源 ${other.length} 条**：【待补要点】`);
  lines.push("");
  lines.push("## 分县明细");
  lines.push("");
  for (const c of ["雄县", "容城县", "安新县"]) {
    const list = byCounty.get(c)!;
    if (list.length === 0) {
      const latest = countyLatest[c];
      lines.push(`### ${c}`);
      lines.push("");
      lines.push(
        latest
          ? `本期无新增。最近一条为 ${latest.title}（${mdDate(latest.date)}发布）[${latest.domain}](${latest.url})。`
          : `本期无新增，且库中暂无该县征地类公告记录。`,
      );
      lines.push("");
      continue;
    }
    lines.push(`### ${c}（${list.length} 条）`);
    lines.push("");
    lines.push("| 公告 | 日期 | 村庄 | 面积（公顷） | 原文 |");
    lines.push("|---|---|---|---|---|");
    for (const it of list) {
      const name = it.title.replace(/\|/g, "｜");
      const villages = it.村庄?.trim() || "详见公告原文";
      const area = typeof it.公顷 === "number" ? `约 ${it.公顷.toFixed(2)}` : "待补";
      const domain = it.domain ?? it.source;
      lines.push(`| ${name} | ${mdDate(it.date)} | ${villages} | ${area} | [${domain}](${it.url}) |`);
    }
    lines.push("");
  }
  if (other.length) {
    lines.push(`### 新区官网等其他来源（${other.length} 条）`);
    lines.push("");
    lines.push("| 公告 | 日期 | 原文 |");
    lines.push("|---|---|---|");
    for (const it of other) {
      lines.push(`| ${it.title.replace(/\|/g, "｜")} | ${mdDate(it.date)} | [xiongan.gov.cn](${it.url}) |`);
    }
    lines.push("");
  }
  lines.push("## 补偿标准提醒");
  lines.push("");
  lines.push("<!-- 从所选公告原文核对后填写；各村口径不同时并列写、不汇总。无方案公告则整段可删 -->");
  lines.push("【待补：综合地价 / 按时征收奖等数字，只抄公告原文】");
  lines.push("");
  lines.push("## 程序提醒（涉及村农户重点关注）");
  lines.push("");
  lines.push("<!-- 沿用既有口径按本期情况取舍 -->");
  lines.push(
    [
      "1. 征地分三个阶段：**预公告（拟征收）→ 征收土地公告 → 补偿安置方案公告**，各阶段权利不同；",
      "2. 所有权人、使用权人请在公告期限内持不动产权属证明到村委会办理**补偿登记**；",
      "3. 自方案公告之日起 **30 日内**可书面提出意见；**过半数**村集体经济组织成员认为方案不符合法律法规规定的，可申请听证；",
      "4. 公告原文请到对应县政府官网「公告公示」栏目查看，以官方发布为准。",
    ].join("\n"),
  );
  lines.push("");
  lines.push("---");
  lines.push("");
  lines.push(
    "**声明与查阅方式**：本周报由程序汇总三县人民政府官网公开公告生成，AI 辅助整理，仅作事实转述。公众号正文不支持外部链接，各条目下方标注的官网域名即原文出处——在对应县政府官网「公告公示」栏目搜索公告标题即可查看原文，一切以官方发布为准。如有侵权请联系删除。",
  );
  lines.push("");
  return lines.join("\n");
}
