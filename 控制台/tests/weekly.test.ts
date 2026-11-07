import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildDraft, issueMark, nextIssue } from "../src/lib/weekly";
import type { LandItem } from "../src/lib/announcements";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "weekly-"));

test("issueMark：带圈期号（已发样稿风格），1–50 覆盖", () => {
  assert.equal(issueMark(1), "①");
  assert.equal(issueMark(2), "②");
  assert.equal(issueMark(10), "⑩");
  assert.equal(issueMark(21), "㉑");
  assert.equal(issueMark(50), "㊿");
  assert.equal(issueMark(51), "第51期");
});

test("nextIssue：从现有文件取最大期号 +1", () => {
  fs.writeFileSync(path.join(dir, "征地周报_第1期_2026-09-12.md"), "x");
  fs.writeFileSync(path.join(dir, "征地周报_第12期_2026-10-20.md"), "x");
  fs.writeFileSync(path.join(dir, "无关文件.md"), "x");
  assert.equal(nextIssue(dir), 13);
});

test("nextIssue：空目录返回第 1 期", () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), "weekly-empty-"));
  assert.equal(nextIssue(empty), 1);
});

function item(p: Partial<LandItem> & { id: string; date: string; title: string; url: string; source: string }): LandItem {
  return {
    county: null,
    domain: null,
    ...p,
  } as LandItem;
}

const items: LandItem[] = [
  item({
    id: "a", date: "2026-10-09", title: "雄县人民政府征收土地公告（2026年第75号-96号）", url: "http://x/1",
    source: "xiongxian", county: "雄县", domain: "xiongxian.gov.cn",
    村庄: "王家房村、大阴村、一铺南村", 公顷: 7.49,
  }),
  item({
    id: "b", date: "2026-10-10", title: "容城县人民政府征地补偿安置方案公告〔2026〕第003号", url: "http://r/1",
    source: "rongcheng", county: "容城县", domain: "hbrc.gov.cn",
    村庄: "古贤村", 公顷: 2.48,
  }),
  item({
    id: "c", date: "2026-10-11", title: "容城县人民政府征地补偿安置方案公告〔2026〕第002号", url: "http://r/2",
    source: "rongcheng", county: "容城县", domain: "hbrc.gov.cn",
    // 无村庄、无面积：应产出「待补」
  }),
];

test("buildDraft：数字预填（村数/面积合计）与结构完整", () => {
  const md = buildDraft({
    issue: 3, start: "2026-10-06", end: "2026-10-27", items,
    countyLatest: {
      安新县: item({
        id: "z", date: "2026-09-03", title: "安新县人民政府征地补偿安置方案公告〔2026〕第4号",
        url: "http://an/1", source: "anxin", county: "安新县", domain: "anxin.gov.cn",
      }),
    },
  });
  assert.ok(md.includes("# 淀边儿征地周报③｜"), "标题含带圈期号");
  assert.ok(md.includes("第3期（2026年10月6日—2026年10月27日）"), "期头引用块日期");
  assert.ok(md.includes("**3 条**"), "条数");
  assert.ok(md.includes("**4 个村庄**"), "村庄数=王家房村/大阴村/一铺南村/古贤村");
  assert.ok(md.includes("**9.97 公顷"), "面积合计 7.49+2.48=9.97");
  assert.ok(md.includes("1 条面积【待补】"), "缺面积条目标待补");
  assert.ok(md.includes("## 本期总览") && md.includes("## 分县明细") && md.includes("## 补偿标准提醒") && md.includes("## 程序提醒"), "章节结构");
  assert.ok(md.includes("[hbrc.gov.cn](http://r/1)"), "域名锚文字");
  assert.ok(md.includes("本期无新增") && md.includes("anxin.gov.cn"), "无新增县带最近一条与域名");
  assert.ok(md.includes("待补"), "补偿标准保留待补");
  assert.ok(md.includes("AI 辅助整理"), "文末声明");
});

test("buildDraft：期号带圈数字（⑩/㉑）", () => {
  const md10 = buildDraft({ issue: 10, start: "2026-10-01", end: "2026-10-07", items: items.slice(0, 1), countyLatest: {} });
  assert.ok(md10.includes("征地周报⑩｜"));
  const md21 = buildDraft({ issue: 21, start: "2026-10-01", end: "2026-10-07", items: items.slice(0, 1), countyLatest: {} });
  assert.ok(md21.includes("征地周报㉑｜"));
});

test("buildDraft：全部缺数据时明确待补而非编造", () => {
  const md = buildDraft({ issue: 5, start: "2026-10-01", end: "2026-10-07", items, countyLatest: {} });
  const row = md.split("\n").find((l) => l.includes("第002号"))!;
  assert.ok(row.includes("待补"), "面积待补");
  assert.ok(row.includes("详见公告原文"), "村庄缺省文案");
});
