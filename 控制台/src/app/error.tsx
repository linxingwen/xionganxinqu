"use client";

/** 全局错误边界：组件抛错时给重试入口而不是白屏 */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="wrap" style={{ paddingTop: 32 }}>
      <div className="card">
        <h2>页面出错了</h2>
        <p className="hint">{error.message || "未知错误"}</p>
        <div className="row mt8">
          <button className="btn primary" onClick={reset}>重试</button>
          <button className="btn" onClick={() => location.reload()}>刷新页面</button>
        </div>
      </div>
    </main>
  );
}
