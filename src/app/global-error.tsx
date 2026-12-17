"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="zh-CN">
      <body style={{ fontFamily: "sans-serif", background: "#f3f1eb", color: "#1d1c19", padding: 24 }}>
        <p>模型观测暂时无法加载。</p>
        <p>Model Radar could not load.</p>
        <button type="button" onClick={() => reset()}>
          重试 / Retry
        </button>
      </body>
    </html>
  );
}
