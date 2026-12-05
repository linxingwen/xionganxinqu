import { spawn, execFile, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { StringDecoder } from "node:string_decoder";
import { CONSOLE_DATA_DIR, INFO_DIR, LOGS_DIR } from "./paths";
import { getTask, type TaskDef } from "./tasks";
import { RunStore, type RunRecord, type RunStatus } from "./runStore";
import { LockBox, pidAlive } from "./lockbox";

export type { RunRecord, RunStatus };

const HEARTBEAT_MS = 30_000;

export class StartError extends Error {
  code: "unknown_task" | "task_busy" | "writer_busy";
  constructor(code: StartError["code"], message: string) {
    super(message);
    this.code = code;
  }
}

export class StopError extends Error {
  code: "unknown_run" | "not_running";
  constructor(code: StopError["code"], message: string) {
    super(message);
    this.code = code;
  }
}

/** Windows 下杀整棵进程树（collect_daily 会再 spawn 子进程，单杀父进程杀不干净） */
export function killTree(pid: number | undefined): void {
  if (!pid) return;
  if (process.platform === "win32") {
    execFile("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true, timeout: 2000 }, (err) => {
      if (err) {
        try {
          process.kill(pid);
        } catch {
          /* 进程可能已退出，忽略 */
        }
      }
    });
  } else {
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      /* 已退出 */
    }
  }
}

type ActiveProc = { proc: ChildProcess; timers: NodeJS.Timeout[]; timedOut: boolean; taskId: string };

export class TaskEngine {
  private procs = new Map<string, ActiveProc>();

  constructor(
    private readonly store: RunStore,
    private readonly locks: LockBox,
    private readonly cwd: string,
  ) {}

  list(): RunRecord[] {
    return this.store.list();
  }

  view(id: string): { status: RunStatus; lines: string[] } | null {
    return this.store.view(id);
  }

  /** 当前是否有写库任务在跑（跨进程，看活锁） */
  writerBusy(): { taskId: string; label: string; runId: string } | null {
    const hit = this.locks.anyHolder();
    if (!hit) return null;
    const task = getTask(hit.taskId);
    return { taskId: hit.taskId, label: task?.label ?? hit.taskId, runId: hit.holder.runId };
  }

  start(taskIdOrDef: string | TaskDef, params: Record<string, string> = {}): RunRecord {
    const task = typeof taskIdOrDef === "string" ? getTask(taskIdOrDef) : taskIdOrDef;
    if (!task) throw new StartError("unknown_task", `未知任务：${taskIdOrDef}`);

    const selfHeld = this.locks.holder(task.id);
    if (selfHeld) {
      throw new StartError("task_busy", `任务「${task.label}」正在运行中，请等它结束或点「停止」`);
    }
    if (task.writer) {
      const busy = this.writerBusy();
      if (busy) {
        throw new StartError("writer_busy", `写库任务「${busy.label}」正在运行（写库任务全局互斥），请等它结束或点「停止」`);
      }
    }

    const args = task.buildArgs(params);
    const record: RunRecord = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      taskId: task.id,
      label: task.label,
      args,
      status: "running",
      startedAt: new Date().toISOString(),
      pid: process.pid,
    };

    if (!this.locks.acquire(task.id, { runId: record.id, pid: process.pid, startedAt: record.startedAt })) {
      throw new StartError("task_busy", `任务「${task.label}」启动竞争失败（另一进程刚占锁），请重试`);
    }

    this.store.insert(record);
    const logPath = this.store.logFile(record.id);
    const logStream = fs.createWriteStream(logPath, { encoding: "utf8" });
    logStream.write(`$ node ${args.join(" ")}\n`);

    // PYTHONUTF8=1：涉及 python 的环节输出强制 UTF-8，避免 GBK 乱码
    const proc = spawn("node", args, {
      cwd: this.cwd,
      env: { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" },
      windowsHide: true,
    });
    // 记录任务进程 pid：跨进程停止时按它杀树（锁里的 pid 是属主服务进程，不能杀）
    this.store.setTaskPid(record.id, proc.pid);
    const entry: ActiveProc = { proc, timers: [], timedOut: false, taskId: task.id };
    this.procs.set(record.id, entry);

    const decOut = new StringDecoder("utf8");
    const decErr = new StringDecoder("utf8");
    const pending = { out: "", err: "" };
    const push = (stream: "out" | "err", chunk: Buffer) => {
      const text = stream === "out" ? decOut.write(chunk) : decErr.write(chunk);
      pending[stream] += text;
      const parts = pending[stream].split(/\r?\n/);
      pending[stream] = parts.pop() ?? "";
      for (const line of parts) {
        const t = line.replace(/\s+$/, "");
        if (!t) continue;
        logStream.write((stream === "err" ? "[stderr] " : "") + t + "\n");
      }
    };
    proc.stdout?.on("data", (c: Buffer) => push("out", c));
    proc.stderr?.on("data", (c: Buffer) => push("err", c));

    // 心跳：证明本进程还活着（崩溃后锁会因停止续期被回收）
    const heartbeat = setInterval(() => this.locks.touch(task.id), HEARTBEAT_MS);
    heartbeat.unref();
    entry.timers.push(heartbeat);

    const timeout = setTimeout(() => {
      entry.timedOut = true;
      logStream.write(`\n[console] 超过 ${Math.round(task.timeoutMs / 60000)} 分钟上限，终止进程树\n`);
      killTree(proc.pid);
    }, task.timeoutMs);
    entry.timers.push(timeout);

    const finalize = (status: RunStatus, exitCode: number | null, note?: string) => {
      for (const t of entry.timers) {
        clearInterval(t);
        clearTimeout(t);
      }
      const restOut = (pending.out + decOut.end()).trim();
      const restErr = (pending.err + decErr.end()).trim();
      if (restOut) logStream.write(restOut + "\n");
      if (restErr) logStream.write(`[stderr] ${restErr}\n`);
      logStream.end();
      const stoppedByUser = this.store.hasStopMarker(record.id);
      const finalStatus: RunStatus =
        entry.timedOut ? "timeout" : stoppedByUser ? "stopped" : status;
      const finalNote = stoppedByUser ? "用户手动停止" : entry.timedOut ? "超时终止" : note;
      this.store.finish(record.id, { status: finalStatus, exitCode, note: finalNote });
      this.locks.release(task.id, record.id);
      this.procs.delete(record.id);
    };

    proc.on("close", (code) => {
      finalize(code === 0 ? "success" : "failed", code);
    });
    proc.on("error", (err) => {
      finalize("failed", null, `进程启动失败：${err.message}`);
    });

    return { ...record };
  }

  /**
   * 停止一次运行（跨进程安全）：
   * 1) 先写 stop 标记（属主进程收到退出事件后把状态写成 stopped）；
   * 2) 杀掉属主持有的进程树；
   * 3) 属主已不在（异常场景）→ 直接把记录回收为 stopped。
   */
  stop(runId: string): { result: "stopping" | "stopped" } {
    const rec = this.store.get(runId);
    if (!rec) throw new StopError("unknown_run", "运行记录不存在");
    if (rec.status !== "running") throw new StopError("not_running", `任务已结束（${rec.status}），无需停止`);

    this.store.markStop(runId);

    const local = this.procs.get(runId);
    if (local) {
      killTree(local.proc.pid);
      return { result: "stopping" };
    }
    const holder = this.locks.holder(rec.taskId);
    if (holder && holder.runId === runId && pidAlive(holder.pid)) {
      // 属主是另一个控制台进程且活着：直接杀任务进程树，属主会观察到退出并按 stop 标记收尾
      killTree(rec.taskPid);
      return { result: "stopping" };
    }
    // 属主进程已死（锁陈旧已被 holder() 回收）：就地收尾
    this.store.finish(runId, { status: "stopped", exitCode: null, note: "用户手动停止（属主进程已退出，直接回收）" });
    return { result: "stopped" };
  }
}

/** 单例：API 路由统一使用（store 与 engine 共享同一把锁视图） */
const sharedLocks = new LockBox(path.join(CONSOLE_DATA_DIR, "locks"));
export const engine = new TaskEngine(
  new RunStore(path.join(CONSOLE_DATA_DIR, "runs"), LOGS_DIR, sharedLocks),
  sharedLocks,
  INFO_DIR,
);
