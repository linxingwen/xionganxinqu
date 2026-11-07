import fs from "node:fs";
import path from "node:path";

/**
 * 原子写：先写同目录临时文件再 rename 覆盖。
 * Node 在 Windows 上 rename 使用 MOVEFILE_REPLACE_EXISTING，可原子替换已有文件，
 * 避免崩溃时留下写了一半的 JSON。
 */
export function writeAtomic(file: string, data: string): void {
  const dir = path.dirname(file);
  const tmp = path.join(dir, `.${path.basename(file)}.${process.pid}.${Date.now().toString(36)}.tmp`);
  fs.writeFileSync(tmp, data, "utf8");
  fs.renameSync(tmp, file);
}
