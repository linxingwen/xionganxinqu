import fs from "node:fs";
import path from "node:path";
import { writeAtomic } from "./fsx";
import type { LockBox } from "./lockbox";

/**
 * 运行记录存储：一次运行 = data/runs/<runId>.json 一个文件（谁产生谁写，
 * 天然避免旧版单文件 runs.json 的跨进程互相覆盖）。
 * 读取时顺带做孤儿回收：running 状态但锁已丢/属主进程已死 → 回收为 failed。
 */

export type RunStatus = "running" | "success" | "failed" | "timeout" | "stopped";

export type RunRecord = {
  id: string;
  taskId: string;
  label: string;
  args: string[];
  status: RunStatus;
  startedAt: string;
  endedAt?: string;
  exitCode?: number | null;
  /** 属主（控制台服务进程）pid，用于孤儿判定 */
  pid?: number;
  /** 任务子进程 pid，用于跨进程停止杀树 */
  taskPid?: number;
  note?: string;
};

const MAX_RUNS = 300;

export class RunStore {
  constructor(
    private readonly runsDir: string,
    private readonly logsDir: string,
    private readonly locks: LockBox,
  ) {}

  private runFile(id: string): string {
    return path.join(this.runsDir, `${id}.json`);
  }

  private stopFile(id: string): string {
    return path.join(this.runsDir, `${id}.stop`);
  }

  logFile(id: string): string {
    return path.join(this.logsDir, `${id}.log`);
  }

  insert(rec: RunRecord): void {
    fs.mkdirSync(this.runsDir, { recursive: true });
    fs.mkdirSync(this.logsDir, { recursive: true });
    writeAtomic(this.runFile(rec.id), JSON.stringify(rec, null, 2));
  }

  get(id: string): RunRecord | null {
    try {
      return JSON.parse(fs.readFileSync(this.runFile(id), "utf8")) as RunRecord;
    } catch {
      return null;
    }
  }

  /** spawn 成功后补记任务进程 pid（跨进程停止用） */
  setTaskPid(id: string, taskPid: number | undefined): void {
    const rec = this.get(id);
    if (!rec || rec.status !== "running" || !taskPid) return;
    writeAtomic(this.runFile(id), JSON.stringify({ ...rec, taskPid }, null, 2));
  }

  /** 终态写入：仅当前仍是 running 时生效（幂等，防旧事件覆盖终态）；返回是否真的写入 */
  finish(id: string, patch: { status: RunStatus; exitCode?: number | null; note?: string }): boolean {
    const rec = this.get(id);
    if (!rec || rec.status !== "running") return false;
    const next: RunRecord = {
      ...rec,
      status: patch.status,
      endedAt: new Date().toISOString(),
      exitCode: patch.exitCode ?? null,
      note: patch.note ?? rec.note,
    };
    writeAtomic(this.runFile(id), JSON.stringify(next, null, 2));
    try {
      fs.unlinkSync(this.stopFile(id));
    } catch {
      /* 无标记 */
    }
    return true;
  }

  /** 用户请求停止的标记：属主进程收到子进程退出事件后据此把状态写成 stopped */
  markStop(id: string): void {
    try {
      fs.writeFileSync(this.stopFile(id), new Date().toISOString(), "utf8");
    } catch {
      /* 目录不存在等极端情况，停止仍会走 kill 路径 */
    }
  }

  hasStopMarker(id: string): boolean {
    try {
      return fs.statSync(this.stopFile(id)).isFile();
    } catch {
      return false;
    }
  }

  /** 单条视图：running 记录先做孤儿回收；日志从文件尾部回放 */
  view(id: string): { status: RunStatus; lines: string[] } | null {
    const rec = this.get(id);
    if (!rec) return null;
    const final = rec.status === "running" ? this.sweepOne(rec) : rec;
    return { status: final.status, lines: this.tailLog(id) };
  }

  /** 列表（含全量孤儿回收与数量修剪） */
  list(): RunRecord[] {
    fs.mkdirSync(this.runsDir, { recursive: true });
    const recs: RunRecord[] = [];
    for (const f of fs.readdirSync(this.runsDir)) {
      if (!f.endsWith(".json")) continue;
      try {
        recs.push(JSON.parse(fs.readFileSync(path.join(this.runsDir, f), "utf8")) as RunRecord);
      } catch {
        /* 单条损坏不影响整体，跳过 */
      }
    }
    const swept = recs.map((r) => (r.status === "running" ? this.sweepOne(r) : r));
    swept.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    if (swept.length > MAX_RUNS) {
      for (const old of swept.slice(MAX_RUNS)) {
        try {
          fs.unlinkSync(this.runFile(old.id));
        } catch {}
        try {
          fs.unlinkSync(this.logFile(old.id));
        } catch {}
        try {
          fs.unlinkSync(this.stopFile(old.id));
        } catch {}
      }
    }
    return swept.slice(0, MAX_RUNS);
  }

  /** 孤儿回收：running 但锁没了/被他人持有/属主进程死亡 → failed（带说明） */
  private sweepOne(rec: RunRecord): RunRecord {
    const h = this.locks.holder(rec.taskId);
    if (h && h.runId === rec.id) return rec; // 属主仍持锁，活着
    const note = "控制台进程已退出或锁丢失，运行记录被回收（任务可能未完成）";
    try {
      fs.appendFileSync(this.logFile(rec.id), `\n[console] ${note}\n`, "utf8");
    } catch {}
    const next: RunRecord = {
      ...rec,
      status: "failed",
      endedAt: new Date().toISOString(),
      exitCode: null,
      note,
    };
    writeAtomic(this.runFile(rec.id), JSON.stringify(next, null, 2));
    return next;
  }

  private tailLog(id: string, maxBytes = 400_000): string[] {
    try {
      const p = this.logFile(id);
      const st = fs.statSync(p);
      let data: Buffer;
      if (st.size > maxBytes) {
        const fd = fs.openSync(p, "r");
        data = Buffer.alloc(maxBytes);
        fs.readSync(fd, data, 0, maxBytes, st.size - maxBytes);
        fs.closeSync(fd);
      } else {
        data = fs.readFileSync(p);
      }
      return data.toString("utf8").split(/\r?\n/).filter(Boolean).slice(-1000);
    } catch {
      return [];
    }
  }
}
