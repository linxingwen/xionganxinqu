import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { LockBox } from "../src/lib/lockbox";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lock-"));

test("acquire/release：独占获取、错误 runId 不释放、正确 runId 释放", () => {
  const box = new LockBox(dir);
  assert.equal(box.acquire("t1", { runId: "r1", pid: process.pid, startedAt: new Date().toISOString() }), true);
  assert.equal(box.acquire("t1", { runId: "r2", pid: process.pid, startedAt: new Date().toISOString() }), false);
  box.release("t1", "r2"); // 错误 runId，不应释放
  assert.ok(box.holder("t1"));
  box.release("t1", "r1");
  assert.equal(box.holder("t1"), null);
});

test("陈旧锁被接管：mtime 停止心跳超过阈值", () => {
  const box = new LockBox(dir, 1000); // 1s 便于测试
  assert.equal(box.acquire("t2", { runId: "r1", pid: process.pid, startedAt: new Date().toISOString() }), true);
  const old = new Date(Date.now() - 60_000);
  fs.utimesSync(path.join(dir, "t2.lock"), old, old);
  assert.equal(box.holder("t2"), null, "心跳超时视为死锁");
  assert.equal(box.acquire("t2", { runId: "r3", pid: process.pid, startedAt: new Date().toISOString() }), true, "可重新获取");
});

test("anyHolder：返回 taskId 与持锁者", () => {
  const box = new LockBox(dir);
  box.release("t2", "r3");
  assert.equal(box.acquire("t3", { runId: "r9", pid: process.pid, startedAt: new Date().toISOString() }), true);
  const hit = box.anyHolder();
  assert.ok(hit);
  assert.equal(hit!.taskId, "t3");
  assert.equal(hit!.holder.runId, "r9");
});
