import fs from "node:fs";
import path from "node:path";

/**
 * 跨进程任务锁：锁文件内容 = {runId, pid, startedAt}。
 * 心跳续期由持有方定期 utimes；判活综合两条线——
 *  - mtime 超过 staleMs 没心跳（持有进程大概率已死）
 *  - pid 不存活（process.kill(pid,0) 探测；EPERM 视为存活，防误杀）
 * 两条线互补：PID 复用会误判"活着"，但那把锁必然早已停止心跳。
 */

export type LockHolder = { runId: string; pid: number; startedAt: string };

export function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
}

export class LockBox {
  constructor(
    private readonly dir: string,
    private readonly staleMs = 120_000,
  ) {}

  private file(taskId: string): string {
    return path.join(this.dir, `${taskId}.lock`);
  }

  private read(taskId: string): { holder: LockHolder; mtimeMs: number } | null {
    try {
      const p = this.file(taskId);
      const st = fs.statSync(p);
      const holder = JSON.parse(fs.readFileSync(p, "utf8")) as LockHolder;
      if (!holder || typeof holder.runId !== "string" || !Number.isFinite(holder.pid)) return null;
      return { holder, mtimeMs: st.mtimeMs };
    } catch {
      return null;
    }
  }

  private stale(hit: { holder: LockHolder; mtimeMs: number }): boolean {
    return Date.now() - hit.mtimeMs > this.staleMs || !pidAlive(hit.holder.pid);
  }

  /** 当前持锁者；陈旧锁顺手清掉并返回 null */
  holder(taskId: string): LockHolder | null {
    const hit = this.read(taskId);
    if (!hit) return null;
    if (this.stale(hit)) {
      try {
        fs.unlinkSync(this.file(taskId));
      } catch {
        /* 已被他人清理 */
      }
      return null;
    }
    return hit.holder;
  }

  /** 任意一把活锁（用于写库互斥展示） */
  anyHolder(): { taskId: string; holder: LockHolder } | null {
    try {
      for (const f of fs.readdirSync(this.dir)) {
        if (!f.endsWith(".lock")) continue;
        const taskId = f.slice(0, -".lock".length);
        const holder = this.holder(taskId);
        if (holder) return { taskId, holder };
      }
    } catch {
      /* 目录不存在 */
    }
    return null;
  }

  /** 独占获取；锁被活进程持有返回 false，陈旧锁自动接管 */
  acquire(taskId: string, holder: LockHolder): boolean {
    fs.mkdirSync(this.dir, { recursive: true });
    const existing = this.read(taskId);
    if (existing) {
      if (!this.stale(existing)) return false;
      try {
        fs.unlinkSync(this.file(taskId));
      } catch {
        /* 竞争失败方走 wx 兜底 */
      }
    }
    try {
      fs.writeFileSync(this.file(taskId), JSON.stringify(holder), { flag: "wx", encoding: "utf8" });
      return true;
    } catch {
      return false;
    }
  }

  /** 只有锁内容里的 runId 匹配才允许释放（防误删他人的新锁） */
  release(taskId: string, runId: string): void {
    const hit = this.read(taskId);
    if (hit && hit.holder.runId === runId) {
      try {
        fs.unlinkSync(this.file(taskId));
      } catch {
        /* 已清理 */
      }
    }
  }

  /** 心跳续期：持有方周期调用，证明自己还活着 */
  touch(taskId: string): void {
    try {
      const now = new Date();
      fs.utimesSync(this.file(taskId), now, now);
    } catch {
      /* 锁不在了说明已被回收，忽略 */
    }
  }
}
