import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { validateArticlePath, validateDraftsMdPath, validateNewsPath, validateWeeklyPath } from "../src/lib/guard";

const base = fs.mkdtempSync(path.join(os.tmpdir(), "guard-"));

test("validateWeeklyPath：接受 drafts 下符合期数命名的文件", () => {
  const p = path.join(base, "征地周报_第3期_2026-10-27.md");
  assert.equal(validateWeeklyPath(p, base), path.resolve(p));
});

test("validateNewsPath：接受看雄安命名", () => {
  const p = path.join(base, "淀边儿看雄安_第8期_2026-10-28.md");
  assert.equal(validateNewsPath(p, base), path.resolve(p));
  assert.equal(validateNewsPath(path.join(base, "看雄安_第8期_x.md"), base), null);
});

test("validateArticlePath：两条产品线任一命中", () => {
  assert.ok(validateArticlePath(path.join(base, "征地周报_第3期_2026-10-27.md"), base));
  assert.ok(validateArticlePath(path.join(base, "淀边儿看雄安_第8期_2026-10-28.md"), base));
  assert.equal(validateArticlePath(path.join(base, "随便.md"), base), null);
});

test("validateWeeklyPath：拒绝目录外路径与穿越", () => {
  assert.equal(validateWeeklyPath(path.join(base, "..", "evil.md"), base), null);
  assert.equal(validateWeeklyPath(path.join(os.tmpdir(), "evil.md"), base), null);
});

test("validateWeeklyPath：拒绝不符合命名的文件", () => {
  assert.equal(validateWeeklyPath(path.join(base, "随便什么.md"), base), null);
  assert.equal(validateWeeklyPath(path.join(base, "征地周报_第3期_2026-10-27.html"), base), null);
  assert.equal(validateWeeklyPath(path.join(base, "征地周报_第3期_20261027.md"), base), null);
});

test("validateDraftsMdPath：只收目录下 .md（含子目录）", () => {
  assert.ok(validateDraftsMdPath(path.join(base, "a.md"), base));
  assert.ok(validateDraftsMdPath(path.join(base, "sub", "a.md"), base));
  assert.equal(validateDraftsMdPath(path.join(base, "a.png"), base), null);
  assert.equal(validateDraftsMdPath(path.join(base, "..", "a.md"), base), null);
});
