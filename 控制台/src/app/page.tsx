"use client";

import { useState } from "react";
import OverviewTab from "@/components/OverviewTab";
import DailyTab from "@/components/DailyTab";
import WeeklyTab from "@/components/WeeklyTab";

export default function Page() {
  const [tab, setTab] = useState<"overview" | "daily" | "weekly">("overview");
  return (
    <>
      <header className="top">
        <div className="wrap" style={{ display: "flex", flex: 1, gap: 20, alignItems: "center" }}>
          <h1>雄安工作台</h1>
          <nav className="tabs">
            <button className={`tab ${tab === "overview" ? "on" : ""}`} onClick={() => setTab("overview")}>总览</button>
            <button className={`tab ${tab === "daily" ? "on" : ""}`} onClick={() => setTab("daily")}>日采更新</button>
            <button className={`tab ${tab === "weekly" ? "on" : ""}`} onClick={() => setTab("weekly")}>文章成稿</button>
            <button className="tab soon" title="后续版本：cover_shot 截图、Remotion 渲染">配图 · 视频（后续）</button>
          </nav>
        </div>
      </header>
      <main className="wrap">
        {tab === "overview" && <OverviewTab onGoto={setTab} />}
        {tab === "daily" && <DailyTab />}
        {tab === "weekly" && <WeeklyTab />}
      </main>
    </>
  );
}
