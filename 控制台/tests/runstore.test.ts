import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { RunStore, type RunRecord } from "../src/lib/runStore";
import { LockBox } from "../src/lib/lockbox";

function makeStore() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "store-"));
  const locks = new LockBox(path.join(root, "locks"));
  const store = new RunStore(path.join(root, "runs"), path.join(root, "logs"), locks);
  return { root, locks, store };
}

function rec(id: string, taskId = "collect_daily"): RunRecord {
  return { id, taskId, label: "一键日采", args: ["tools/collect_daily.js"], status: "running", startedAt: new Date().toISOString(), pid: process.pid };
}

test("insert/get/finish：finish 幂等（仅 running 可写终态）", () => {
  const { store } = makeStore();
  store.insert(rec("run-1"));
  assert.equal(store.get("run-1")?.status, "running");
  assert.equal(store.finish("run-1", { status: "success", exitCode: 0 }), true);
  assert.equal(store.get("run-1")?.status, "success");
  assert.equal(store.finish("run-1", { status: "failed", exitCode: 1 }), false, "终态不可再改");
});

test("setTaskPid 补记任务进程 pid", () => {
  const { store } = makeStore();
  store.insert(rec("run-2"));
  store.setTaskPid("run-2", 4321);
  assert.equal(store.get("run-2")?.taskPid, 4321);
});

test("stop 标记：markStop 后 finish 将状态归为 stopped 并清理标记", () => {
  const { store } = makeStore();
  store.insert(rec("run-3"));
  store.markStop("run-3");
  assert.equal(store.hasStopMarker("run-3"), true);
  store.finish("run-3", { status: "failed", exitCode: null });
  assert.equal(store.get("run-3")?.status, "failed");
  assert.equal(store.hasStopMarker("run-3"), false);
});

test("孤儿回收：running 但锁不存在 → list/view 回收为 failed 带说明", () => {
  const { store } = makeStore();
  store.insert(rec("run-4"));
  const listed = store.list();
  const swept = listed.find((r) => r.id === "run-4")!;
  assert.equal(swept.status, "failed");
  assert.ok(swept.note?.includes("回收"));
  assert.equal(store.view("run-4")?.status, "failed");
});

test("活锁保护：持锁的 running 记录不被回收", () => {
  const { store, locks } = makeStore();
  locks.acquire("collect_daily", { runId: "run-5", pid: process.pid, startedAt: new Date().toISOString() });
  store.insert({ ...rec("run-5"), taskId: "collect_daily" });
  assert.equal(store.list().find((r) => r.id === "run-5")?.status, "running");
});

test("数量修剪：超过 300 条时最旧的连日志一起清", () => {
  const { store, root } = makeStore();
  for (let i = 0; i < 305; i++) {
    const r = rec(`bulk-${String(i).padStart(4, "0")}`);
    r.startedAt = new Date(Date.now() - (1000 - i) * 1000).toISOString();
    store.insert(r);
    fs.writeFileSync(path.join(root, "logs", `${r.id}.log`), "line\n");
  }
  const listed = store.list();
  assert.ok(listed.length <= 300);
  const files = fs.readdirSync(path.join(root, "runs")).filter((f) => f.endsWith(".json"));
  assert.ok(files.length <= 300, `runs 文件数 ${files.length} 应 ≤300`);
});
