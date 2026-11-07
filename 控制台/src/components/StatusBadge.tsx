"use client";

import type { Run } from "@/lib/types";

export default function StatusBadge({ s }: { s: Run["status"] }) {
  const name = { running: "运行中", success: "成功", failed: "失败", timeout: "超时", stopped: "已停止" }[s];
  return <span className={`badge ${s}`}>{name}</span>;
}
