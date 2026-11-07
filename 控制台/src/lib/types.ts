/** 前后端共享的展示层类型（API 返回结构的子集） */

export type TaskParam = { key: string; label: string; placeholder?: string; kind?: "text" | "checkbox" };

export type Task = {
  id: string;
  label: string;
  group: string;
  desc: string;
  writer: boolean;
  params?: TaskParam[];
};

export type Run = {
  id: string;
  taskId: string;
  label: string;
  status: "running" | "success" | "failed" | "timeout" | "stopped";
  startedAt: string;
  endedAt?: string;
  exitCode?: number | null;
  note?: string;
};

export type WeeklyFile = { file: string; path: string; mtime: string };

export type Stats = {
  updated?: string;
  total: number;
  noOrgs: number;
  sources: Record<string, number>;
  landTotal: number;
  latestBySource: Record<string, string>;
};

export type Overview = {
  stats: Stats;
  tasks: Task[];
  runs: Run[];
  weeklies: WeeklyFile[];
  site: { exists: boolean; mtime: string | null; path: string };
};

export type LandItem = {
  id: string;
  date: string;
  title: string;
  url: string;
  source: string;
  county: string | null;
  domain: string | null;
  村庄?: string;
  公顷?: number;
  亩?: number;
  plain?: string;
};

export type LlmPrompt = { system: string; user: string; issue: number };

export type HealthCheck = { id: string; label: string; ok: boolean; detail?: string };
export type Health = { status: "ok" | "degraded"; checks: HealthCheck[] };
