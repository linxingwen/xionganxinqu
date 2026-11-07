import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregateFromDb, type AnnouncementDb } from "../src/lib/announcements";

const db: AnnouncementDb = {
  items: [
    { id: "a", date: "2026-10-10", title: "征地公告A", url: "u1", source: "bmdt" },
    { id: "b", date: "2026-10-10", title: "征地公告A", url: "u1", source: "rongcheng" }, // 同 URL，县级源应胜出
    { id: "c", date: "2026-10-11", title: "征收土地公告C", url: "u2", source: "xiongxian" },
    { id: "d", date: "2026-10-12", title: " unrelated 通知", url: "u3", source: "anxin" }, // 非征地类
    { id: "e", date: "2026-09-01", title: "征地公告E", url: "u4", source: "anxin" }, // 范围外
  ] as never,
};

test("按日期与关键词过滤", () => {
  const { items } = aggregateFromDb(db, "2026-10-01", "2026-10-31");
  assert.deepEqual(items.map((i) => i.id).sort(), ["b", "c"]);
});

test("同 URL 去重时三县源优先（拿到县名与域名）", () => {
  const { items } = aggregateFromDb(db, "2026-10-01", "2026-10-31");
  const u1 = items.find((i) => i.id === "b")!;
  assert.equal(u1.county, "容城县");
  assert.equal(u1.domain, "hbrc.gov.cn");
});

test("countyLatest 不受日期窗口限制（全库最近一条）", () => {
  const { countyLatest } = aggregateFromDb(db, "2026-10-01", "2026-10-31");
  assert.equal(countyLatest["安新县"]?.id, "e");
  assert.equal(countyLatest["雄县"]?.id, "c");
  // bmdt/官网源不参与三县 latest
  assert.equal(countyLatest["容城县"]?.id, "b");
});
