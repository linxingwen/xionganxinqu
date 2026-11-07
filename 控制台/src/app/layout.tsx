import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "雄安工作台",
  description: "本地任务控制台：日采更新 / 征地周报 / 图谱站 / 知识库",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
