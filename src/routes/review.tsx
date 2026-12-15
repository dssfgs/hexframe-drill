import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { useHex } from "@/game/store";

export const Route = createFileRoute("/review")({
  component: ReviewPage,
});

function ReviewPage() {
  const history = useHex((s) => s.history);
  const boot = useHex((s) => s.boot);
  useEffect(() => {
    boot();
  }, [boot]);
  return (
    <main className="mx-auto min-h-dvh max-w-3xl px-4 py-8">
      <Link to="/" className="text-sm text-signal">
        ← 返回演習
      </Link>
      <h1 className="mt-3 font-display text-4xl">覆盤</h1>
      <p className="mt-2 text-sm text-dim">完成的對局會留在這部瀏覽器。這裡只記機體、分數和最後幾句紀錄，不記名字。</p>
      {history.length === 0 ? (
        <p className="mt-8 text-dim">還沒有完成的對局。</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {history.map((item) => (
            <li key={item.id} className="hf-card p-4">
              <strong>{item.scenario}</strong>
              <p className="text-sm text-dim">
                {new Date(item.at).toLocaleString("zh-HK")} · {item.mode === "solo" ? "單人" : item.mode === "local" ? "雙人" : "線上"} ·{" "}
                {item.winner === "draw" ? "平手" : item.winner === "blue" ? "蒼律勝" : "赤律勝"} · 赤 {item.scores.red} / 蒼{" "}
                {item.scores.blue}
              </p>
              <ul className="mt-2 space-y-1 text-sm text-dim">
                {item.lines.map((line, index) => (
                  <li key={`${item.id}-${index}`}>{line}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
