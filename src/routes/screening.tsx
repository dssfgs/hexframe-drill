import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

export const Route = createFileRoute("/screening")({
  component: ScreeningPage,
});

const SCENES = [
  { id: "dune", label: "沙海 · 步槍" },
  { id: "ridge", label: "斷崖 · 火箭" },
  { id: "shore", label: "湖岸 · 光束" },
] as const;

function ScreeningPage() {
  const [scene, setScene] = useState<(typeof SCENES)[number]["id"]>("dune");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    const draw = (time: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#071119";
      ctx.fillRect(0, 0, w, h);
      const t = (time % 7000) / 7000;
      for (let row = 0; row < 6; row += 1) {
        for (let col = 0; col < 10; col += 1) {
          const x = 70 + col * 54 + (row % 2) * 27;
          const y = 80 + row * 46;
          ctx.beginPath();
          for (let i = 0; i < 6; i += 1) {
            const angle = (Math.PI / 180) * (60 * i - 30);
            const px = x + 24 * Math.cos(angle);
            const py = y + 24 * Math.sin(angle);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = scene === "shore" ? "#143e3a" : scene === "ridge" ? "#2a3140" : "#3a3228";
          ctx.fill();
          ctx.strokeStyle = "#2c4a5e";
          ctx.stroke();
        }
      }
      const ax = 120 + t * 360;
      const ay = 250 - Math.sin(t * Math.PI) * 80;
      ctx.fillStyle = "#4aa3e0";
      ctx.fillRect(110, 230, 28, 36);
      ctx.fillStyle = "#e15b4c";
      ctx.fillRect(520, 150, 28, 36);
      ctx.strokeStyle = scene === "ridge" ? "#e4b667" : scene === "shore" ? "#9fd7ff" : "#f2d7a2";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(138, 240);
      ctx.quadraticCurveTo(ax, ay, 530, 160);
      ctx.stroke();
      if (t > 0.72) {
        ctx.fillStyle = "rgba(225,91,76,0.35)";
        ctx.beginPath();
        ctx.arc(534, 168, 18 + (t - 0.72) * 40, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#e7f1f8";
      ctx.font = "16px sans-serif";
      ctx.fillText(t > 0.72 ? "命中 · 2 傷害" : "射線計算中", 24, 36);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [scene]);

  return (
    <main className="mx-auto min-h-dvh max-w-3xl px-4 py-8">
      <Link to="/" className="text-sm text-signal">
        ← 返回演習
      </Link>
      <h1 className="mt-3 font-display text-4xl">地圖與戰鬥試映</h1>
      <p className="mt-2 text-sm text-dim">每段約 7 秒，循環播放。用來對一下命中與擊破的節奏，不是實戰棋盤。</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {SCENES.map((item) => (
          <button key={item.id} type="button" className={`hf-btn ${scene === item.id ? "hf-btn-primary" : ""}`} onClick={() => setScene(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <canvas ref={canvasRef} width={640} height={360} className="mt-4 w-full rounded-md border border-line bg-ink" />
    </main>
  );
}
