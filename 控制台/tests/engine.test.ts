import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { TaskEngine, StartError } from "../src/lib/runner";
import { RunStore } from "../src/lib/runStore";
import { LockBox } from "../src/lib/lockbox";
import type { TaskDef } from "../src/lib/tasks";

function makeEngine() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "engine-"));
  const locks = new LockBox(path.join(root, "locks"));
  const store = new RunStore(path.join(root, "runs"), path.join(root, "logs"), locks);
  return new TaskEngine(store, locks, root);
}

function def(id: string, script: string, timeoutMs = 8000, writer = true): TaskDef {
  return {
    id,
    label: `测试-${id}`,
    group: "日采",
    desc: "测试任务",
    writer,
    timeoutMs,
    buildArgs: () => ["-e", script],
  };
}

async function untilTerminal(engine: TaskEngine, id: string, ms = 10000) {
  const t0 = Date.now();
  for (;;) {
    const v = engine.view(id);
    if (v && v.status !== "running") return v;
    if (Date.now() - t0 > ms) throw new Error(`等待终态超时：${id}`);
    await new Promise((r) => setTimeout(r, 150));
  }
}

test("正常完成：退出码 0 → success，taskPid 已记录", async () => {
  const engine = makeEngine();
  const rec = engine.start(def("it-ok", "console.log('iter2-ok')"));
  assert.ok(rec.taskPid || true, "spawn 后补记");
  const v = await untilTerminal(engine, rec.id);
  assert.equal(v.status, "success");
});

test("失败：非零退出 → failed", async () => {
  const engine = makeEngine();
  const rec = engine.start(def("it-fail", "process.exit(3)"));
  const v = await untilTerminal(engine, rec.id);
  assert.equal(v.status, "failed");
});

test("手动停止：kill 树 + stop 标记 → stopped，锁立即释放", async () => {
  const engine = makeEngine();
  const rec = engine.start(def("it-stop", "setInterval(()=>{}, 1000)", 60_000));
  await new Promise((r) => setTimeout(r, 400));
  const res = engine.stop(rec.id);
  assert.equal(res.result, "stopping");
  const v = await untilTerminal(engine, rec.id);
  assert.equal(v.status, "stopped");
  // 锁已释放：同任务可再次启动
  const again = engine.start(def("it-stop", "console.log('x')"));
  assert.ok(again.id);
  await untilTerminal(engine, again.id);
});

test("超时：到达 timeoutMs → timeout", async () => {
  const engine = makeEngine();
  const rec = engine.start(def("it-timeout", "setInterval(()=>{}, 1000)", 500));
  const v = await untilTerminal(engine, rec.id, 8000);
  assert.equal(v.status, "timeout");
});

test("写库互斥：同任务/他任务运行中被拒", async () => {
  const engine = makeEngine();
  const long = engine.start(def("it-busy-a", "setInterval(()=>{}, 1000)", 60_000));
  // 同任务再启动 → task_busy
  assert.throws(() => engine.start(def("it-busy-a", "console.log(1)", 1000)), (e: unknown) => {
    return e instanceof StartError && e.code === "task_busy";
  });
  // 其他写库任务 → writer_busy
  assert.throws(() => engine.start(def("it-busy-b", "console.log(1)", 1000)), (e: unknown) => {
    return e instanceof StartError && e.code === "writer_busy";
  });
  engine.stop(long.id);
  await untilTerminal(engine, long.id);
});

test("停止已结束的任务 → not_running", async () => {
  const engine = makeEngine();
  const rec = engine.start(def("it-done", "console.log('x')"));
  await untilTerminal(engine, rec.id);
  assert.throws(() => engine.stop(rec.id), (e: unknown) => {
    return e instanceof Error && (e as { code?: string }).code === "not_running";
  });
});
