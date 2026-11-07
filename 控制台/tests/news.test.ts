import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { aggregateNewsFromDb, buildNewsDraft, newsNextIssue } from "../src/lib/news";
import type { AnnouncementDb } from "../src/lib/announcements";

const annDb: AnnouncementDb = {
  items: [
    { id: "tzgg:1", date: "2026-10-15", title: "荷香街断交通告", url: "http://x/1", source: "tzgg", fulltext: "data/fulltext/a.txt" },
    { id: "bmdt:1", date: "2026-10-15", title: "荷香街断交通告", url: "http://x/1", source: "bmdt" }, // 同 URL 跨栏目重复
    { id: "anxin:1", date: "2026-10-12", title: "白洋淀景区闭园公告", url: "http://an/1", source: "anxin" },
    { id: "tzgg:2", date: "2026-10-10", title: "某征地补偿安置公告", url: "http://x/2", source: "tzgg" }, // 征地类应排除
    { id: "tzgg:3", date: "2026-09-01", title: "很早的公告", url: "http://x/3", source: "tzgg" }, // 范围外
  ] as never,
};

const mediaDb = {
  items: [
    { id: "rmxa_1", date: "2026-10-14", title: "京雄中小学结对", url: "http://r/1", source: "人民雄安网", summary: "10对中小学结对。" },
    { id: "rmxa_2", date: "2026-09-30", title: "旧的媒体稿", url: "http://r/2", source: "人民雄安网" }, // 范围外
  ],
};

test("聚合：媒体稿+非征地公告合并、征地排除、URL 去重、日期过滤、倒序", () => {
  const items = aggregateNewsFromDb(annDb, mediaDb, "2026-10-01", "2026-10-31");
  assert.deepEqual(
    items.map((i) => i.title),
    ["荷香街断交通告", "京雄中小学结对", "白洋淀景区闭园公告"],
  );
  const first = items[0];
  assert.equal(first.kind, "announcement");
  assert.equal(first.channel, "中国雄安官网·通知公告");
  assert.equal(first.domain, "xiongan.gov.cn");
  assert.equal(first.fulltext, "data/fulltext/a.txt");
  const media = items[1];
  assert.equal(media.kind, "media");
  assert.equal(media.channel, "人民雄安网");
  assert.equal(media.domain, "rmxiongan.com");
  const county = items[2];
  assert.equal(county.channel, "安新县人民政府网");
  assert.equal(county.domain, "anxin.gov.cn");
});

test("newsNextIssue：从看雄安文件名取期号", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "news-"));
  fs.writeFileSync(path.join(dir, "淀边儿看雄安_第7期_2026-10-18.md"), "x");
  fs.writeFileSync(path.join(dir, "征地周报_第99期_2026-10-18.md"), "x"); // 另一条线不算
  assert.equal(newsNextIssue(dir), 8);
});

test("buildNewsDraft：期头/分话题小节/出处行/结语/声明", () => {
  const items = aggregateNewsFromDb(annDb, mediaDb, "2026-10-01", "2026-10-31");
  const md = buildNewsDraft({ issue: 8, publishDate: "2026-10-28", items });
  assert.ok(md.includes("# 淀边儿看雄安⑧｜【待拟"), "H1 带圈期号");
  assert.ok(md.includes(`本地动态第 8 期（2026年10月28日编发，含近期动态）`), "期头引用块");
  assert.ok(md.includes("<br>"), "期头两行用 <br> 衔接");
  assert.ok(md.includes("## 一、【待拟：结论式标题"), "第一节小节");
  assert.ok(md.includes("## 三、"), "第三节小节");
  assert.ok(md.includes("出处：[xiongan.gov.cn](http://x/1)（中国雄安官网·通知公告，10月15日）"), "官网出处行");
  assert.ok(md.includes("出处：[rmxiongan.com](http://r/1)（人民雄安网，10月14日）"), "媒体出处行");
  assert.ok(md.includes("10对中小学结对。"), "媒体摘要进底稿");
  assert.ok(md.includes("## 结语"), "结语小节");
  assert.ok(md.includes("AI 辅助整理"), "文末声明");
  assert.ok(md.includes("人民雄安网（rmxiongan.com）"), "声明列出来源域名");
});
