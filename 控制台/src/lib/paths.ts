import path from "node:path";

/** 控制台工程根（npm run dev 的工作目录） */
export const CONSOLE_DIR = process.cwd();

/** 项目总根（xionganxinqu/） */
export const PROJECT_ROOT = path.resolve(CONSOLE_DIR, "..");

/** 信息收集制作项目（政务信息中枢） */
export const INFO_DIR = path.join(PROJECT_ROOT, "信息收集制作项目");
export const TOOLS_DIR = path.join(INFO_DIR, "tools");
export const DATA_DIR = path.join(INFO_DIR, "data");
export const DRAFTS_DIR = path.join(INFO_DIR, "drafts");
export const ANNOUNCEMENTS_JSON = path.join(DATA_DIR, "announcements.json");
export const SITE_HTML = path.join(INFO_DIR, "雄安图谱.html");
export const PROFILE_PATH = path.join(INFO_DIR, "profiles", "xiongan.md");

/** Obsidian 知识库 */
export const VAULT_DIR = path.join(PROJECT_ROOT, "新区笔记");

/** juya-news-card 的 .env（AI 成稿复用其中的 LLM_API_KEY / LLM_API_BASE_URL / LLM_MODEL） */
export const NEWS_CARD_ENV = path.join(PROJECT_ROOT, "juya-news-card", ".env");

/** 控制台自身运行数据（gitignore）：runs/ 每次运行一个 json，logs/ 日志，locks/ 任务锁 */
export const CONSOLE_DATA_DIR = path.join(CONSOLE_DIR, "data");
export const LOGS_DIR = path.join(CONSOLE_DATA_DIR, "logs");
