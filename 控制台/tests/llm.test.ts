import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildWeeklyPrompt, readLlmConfig } from "../src/lib/llm";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "llm-"));

test("readLlmConfig：解析键值与引号包裹", () => {
  const f = path.join(tmp, "a.env");
  fs.writeFileSync(f, 'LLM_API_KEY=sk-test\nLLM_API_BASE_URL="https://x.example/v1"\nLLM_MODEL=\'m1\'\n# 注释行\nINVALID\n', "utf8");
  const cfg = readLlmConfig(f);
  assert.equal(cfg?.apiKey, "sk-test");
  assert.equal(cfg?.baseUrl, "https://x.example/v1");
  assert.equal(cfg?.model, "m1");
});

test("readLlmConfig：无 key 返回 null", () => {
  const f = path.join(tmp, "b.env");
  fs.writeFileSync(f, "LLM_MODEL=m1\n", "utf8");
  assert.equal(readLlmConfig(f), null);
});

test("readLlmConfig：占位符 key 视为未配置", () => {
  const f = path.join(tmp, "c.env");
  fs.writeFileSync(f, "LLM_API_KEY=paste-your-zhipu-key-here\n", "utf8");
  assert.equal(readLlmConfig(f), null);
});

test("readLlmConfig：文件不存在返回 null", () => {
  assert.equal(readLlmConfig(path.join(tmp, "nope.env")), null);
});

test("buildWeeklyPrompt：注入 profile 与数据完整进入提示词", () => {
  const { system, user } = buildWeeklyPrompt(
    {
      issue: 7,
      start: "2026-10-01",
      end: "2026-10-07",
      items: [
        {
          id: "a", date: "2026-10-03", title: "测试公告标题", url: "http://r/1", source: "rongcheng",
          county: "容城县", domain: "hbrc.gov.cn", 村庄: "古贤村", 公顷: 2.5,
        },
      ],
      countyLatest: {},
      skeleton: "# 骨架占位",
    },
    "这是注入的规范文本：征地周报配方。",
  );
  assert.ok(system.includes("这是注入的规范文本：征地周报配方。"));
  assert.ok(system.includes("绝不编造"));
  assert.ok(user.includes("测试公告标题"));
  assert.ok(user.includes("古贤村"));
  assert.ok(user.includes("# 骨架占位"));
  assert.ok(user.includes("第 7 期"));
});
