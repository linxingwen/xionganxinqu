import fs from "node:fs";
import path from "node:path";
import { DRAFTS_DIR } from "./paths";

const LAND_MD_RE = /^征地周报_第\d+期_\d{4}-\d{2}-\d{2}\.md$/;
const NEWS_MD_RE = /^淀边儿看雄安_第\d+期_\d{4}-\d{2}-\d{2}\.md$/;

function inBase(p: string, base: string): string | null {
  const resolved = path.resolve(p);
  const baseResolved = path.resolve(base);
  if (resolved !== baseResolved && !resolved.startsWith(baseResolved + path.sep)) return null;
  return resolved;
}

/** 征地周报稿白名单：drafts/ 内且符合期数命名 */
export function validateWeeklyPath(p: string, base: string = DRAFTS_DIR): string | null {
  const resolved = inBase(p, base);
  if (!resolved || !LAND_MD_RE.test(path.basename(resolved))) return null;
  return resolved;
}

/** 看雄安稿白名单：drafts/ 内且符合期数命名 */
export function validateNewsPath(p: string, base: string = DRAFTS_DIR): string | null {
  const resolved = inBase(p, base);
  if (!resolved || !NEWS_MD_RE.test(path.basename(resolved))) return null;
  return resolved;
}

/** 两条产品线任一命名的稿子（保存接口用） */
export function validateArticlePath(p: string, base: string = DRAFTS_DIR): string | null {
  return validateWeeklyPath(p, base) ?? validateNewsPath(p, base);
}

/** 排版输入白名单：drafts/ 下任意 .md */
export function validateDraftsMdPath(p: string, base: string = DRAFTS_DIR): string | null {
  const resolved = inBase(p, base);
  if (!resolved || !resolved.toLowerCase().endsWith(".md")) return null;
  return resolved;
}

export function fileExists(p: string): boolean {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}
