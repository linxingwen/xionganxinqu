/** 前端通用工具：API 调用与格式化 */

export async function api<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(
    url,
    body !== undefined
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : undefined,
  );
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw Object.assign(new Error((data.error as string) || `请求失败（${res.status}）`), { data, status: res.status });
  }
  return data as T;
}

export function isoLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function mondayIso(): string {
  const d = new Date();
  const m = new Date(d);
  m.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoLocal(m);
}

export function daysAgoIso(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return isoLocal(d);
}

export function fmtTime(iso?: string): string {
  return iso ? new Date(iso).toLocaleString("zh-CN", { hour12: false }) : "—";
}

export function durationOf(r: { startedAt: string; endedAt?: string }): string {
  if (!r.endedAt) return "—";
  const s = Math.round((+new Date(r.endedAt) - +new Date(r.startedAt)) / 1000);
  return s >= 60 ? `${Math.floor(s / 60)}分${s % 60}秒` : `${s}秒`;
}

export const SOURCE_NAMES: Record<string, string> = {
  tzgg: "官网·通知公告",
  bmdt: "官网·部门动态",
  zdxx: "官网·重点项目",
  xiongxian: "雄县",
  rongcheng: "容城县",
  anxin: "安新县",
};
