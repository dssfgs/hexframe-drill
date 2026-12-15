import { useEffect, useRef } from "react";
import { cellAt, scenarioById, unitDef } from "@/game/catalog";
import type { MatchState } from "@/game/engine";
import { hexKey, labelHex, type Hex } from "@/game/hex";

const INK = "#071119";
const OPEN = "#143044";
const COVER = "#1a463c";
const RIDGE = "#4a3d28";
const VOID = "#06090d";
const PAD = "#1b3c4e";
const LINE = "#2c4d62";
const MIST = "#d5e6f0";
const SIGNAL = "#e4b667";
const CINNABAR = "#e15b4c";
const STEEL = "#4aa3e0";

interface Props {
  match: MatchState;
  moves: Hex[];
  shots: Hex[];
  tilt: boolean;
  resetSignal: number;
  onHex: (hex: Hex) => void;
}

interface View {
  zoom: number;
  panX: number;
  panY: number;
}

export function Board({ match, moves, shots, tilt, resetSignal, onHex }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<View>({ zoom: 1, panX: 0, panY: 0 });
  const propsRef = useRef({ match, moves, shots, tilt, onHex });
  propsRef.current = { match, moves, shots, tilt, onHex };

  useEffect(() => {
    viewRef.current = { zoom: 1, panX: 0, panY: 0 };
  }, [resetSignal, match.scenarioId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    const drag = { on: false, x: 0, y: 0, panX: 0, panY: 0, moved: false };

    const paint = (time: number) => {
      const { match: live, moves: moveHexes, shots: shotHexes, tilt: tilted } = propsRef.current;
      const sc = scenarioById(live.scenarioId);
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = INK;
      ctx.fillRect(0, 0, w, h);

      const tiltY = tilted ? 0.78 : 1;
      const base = Math.min(w / (Math.sqrt(3) * (sc.cols + 1.2)), h / (1.5 * tiltY * sc.rows + 2));
      const r = base * viewRef.current.zoom;
      const mapW = Math.sqrt(3) * r * (sc.cols + 0.5);
      const mapH = 1.5 * r * tiltY * (sc.rows - 1) + 2 * r * tiltY;
      const originX = (w - mapW) / 2 + viewRef.current.panX;
      const originY = (h - mapH) / 2 + viewRef.current.panY;

      const center = (col: number, row: number) => ({
        x: originX + Math.sqrt(3) * r * (col + 0.5 * (row & 1)) + (Math.sqrt(3) * r) / 2,
        y: originY + 1.5 * r * tiltY * row + r * tiltY,
      });

      const pathHex = (x: number, y: number) => {
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const angle = (Math.PI / 180) * (60 * i - 30);
          const px = x + r * Math.cos(angle);
          const py = y + r * Math.sin(angle) * tiltY;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };

      const moveSet = new Set(moveHexes.map(hexKey));
      const shotSet = new Set(shotHexes.map(hexKey));

      for (let row = 0; row < sc.rows; row += 1) {
        for (let col = 0; col < sc.cols; col += 1) {
          const cell = cellAt(sc, col, row);
          if (!cell) continue;
          const c = center(col, row);
          pathHex(c.x, c.y);
          ctx.fillStyle =
            cell.terrain === "void"
              ? VOID
              : cell.terrain === "cover"
                ? COVER
                : cell.terrain === "ridge"
                  ? RIDGE
                  : cell.terrain === "pad"
                    ? PAD
                    : OPEN;
          ctx.fill();
          const key = hexKey({ col, row });
          if (moveSet.has(key)) {
            ctx.fillStyle = "rgba(228,182,103,0.38)";
            ctx.fill();
          }
          if (shotSet.has(key)) {
            ctx.fillStyle = "rgba(225,91,76,0.42)";
            ctx.fill();
          }
          ctx.strokeStyle = cell.terrain === "void" ? "#101820" : LINE;
          ctx.lineWidth = 1;
          ctx.stroke();
          if (cell.terrain === "objective") {
            const owner = live.control[key];
            ctx.beginPath();
            ctx.arc(c.x, c.y, r * 0.28, 0, Math.PI * 2);
            ctx.strokeStyle = owner === "blue" ? STEEL : owner === "red" ? CINNABAR : SIGNAL;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = MIST;
            ctx.font = `600 ${Math.max(9, r * 0.28)}px "Sora", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(String(cell.value), c.x, c.y);
          }
          if (cell.terrain === "pad") {
            ctx.fillStyle = SIGNAL;
            ctx.fillRect(c.x - 2, c.y - 2, 4, 4);
          }
          if (moveSet.has(key) || shotSet.has(key)) {
            ctx.fillStyle = MIST;
            ctx.font = `${Math.max(8, r * 0.26)}px "Sora", sans-serif`;
            ctx.textAlign = "center";
            ctx.fillText(labelHex({ col, row }), c.x, c.y + r * 0.46);
          }
        }
      }

      for (const beacon of live.beacons) {
        if (beacon.used) continue;
        const c = center(beacon.col, beacon.row);
        ctx.save();
        ctx.translate(c.x, c.y - r * 0.05);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = beacon.side === "blue" ? STEEL : CINNABAR;
        ctx.fillRect(-r * 0.12, -r * 0.12, r * 0.24, r * 0.24);
        ctx.restore();
      }

      const units = [...live.units].sort((a, b) => a.row - b.row);
      for (const unit of units) {
        const c = center(unit.col, unit.row);
        const def = unitDef(unit.defId);
        const color = unit.wreck ? "#6d7c86" : unit.side === "blue" ? STEEL : CINNABAR;
        const look = center(unit.look.col, unit.look.row);
        const ang = Math.atan2((look.y - c.y) / tiltY, look.x - c.x);
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(ang);
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.beginPath();
        ctx.ellipse(0, r * 0.34, r * 0.34, r * 0.12 * tiltY, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.fillRect(-r * 0.1, r * 0.02, r * 0.08, r * 0.28);
        ctx.fillRect(r * 0.02, r * 0.02, r * 0.08, r * 0.28);
        ctx.fillStyle = unit.side === "blue" ? "#16384c" : "#4a241f";
        ctx.fillRect(-r * 0.22, -r * 0.16, r * 0.44, r * 0.28);
        ctx.fillStyle = color;
        ctx.fillRect(-r * 0.16, -r * 0.28, r * 0.32, r * 0.22);
        ctx.fillStyle = SIGNAL;
        ctx.fillRect(-r * 0.08, -r * 0.22, r * 0.16, r * 0.05);
        ctx.fillRect(-r * 0.34, -r * 0.18, r * 0.14, r * 0.16);
        ctx.fillRect(r * 0.2, -r * 0.2, r * 0.16, r * 0.18);
        if (!unit.wreck && def.weapons[0]?.kind === "melee") {
          ctx.strokeStyle = SIGNAL;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(r * 0.34, -r * 0.02);
          ctx.lineTo(r * 0.52, -r * 0.2);
          ctx.stroke();
        } else if (!unit.wreck) {
          ctx.fillStyle = "#d7e4ec";
          ctx.fillRect(r * 0.28, -r * 0.05, r * 0.28, r * 0.06);
        }
        if (unit.wreck) {
          ctx.strokeStyle = "#f2f6f8";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-r * 0.16, -r * 0.16);
          ctx.lineTo(r * 0.16, r * 0.16);
          ctx.moveTo(r * 0.16, -r * 0.16);
          ctx.lineTo(-r * 0.16, r * 0.16);
          ctx.stroke();
        }
        ctx.restore();
        if (!unit.wreck) {
          const ratio = unit.hp / def.hp;
          ctx.fillStyle = "rgba(7,17,25,0.75)";
          ctx.fillRect(c.x - r * 0.28, c.y + r * 0.42, r * 0.56, 4);
          ctx.fillStyle = ratio < 0.35 ? CINNABAR : SIGNAL;
          ctx.fillRect(c.x - r * 0.28, c.y + r * 0.42, r * 0.56 * ratio, 4);
          ctx.fillStyle = MIST;
          ctx.font = `600 ${Math.max(9, r * 0.24)}px "Noto Sans TC", sans-serif`;
          ctx.textAlign = "center";
          ctx.fillText(def.name, c.x, c.y - r * 0.48);
        }
      }

      const actor = live.units.filter((u) => !u.wreck).sort((a, b) => a.tick - b.tick || a.key.localeCompare(b.key))[0];
      if (actor && live.status === "active") {
        const c = center(actor.col, actor.row);
        const pulse = 0.5 + 0.5 * Math.sin(time / 220);
        pathHex(c.x, c.y);
        ctx.strokeStyle = `rgba(228,182,103,${0.45 + pulse * 0.5})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      frame = requestAnimationFrame(paint);
    };

    const eventPoint = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };

    const pick = (x: number, y: number): Hex | null => {
      const { match: live, tilt: tilted } = propsRef.current;
      const sc = scenarioById(live.scenarioId);
      const rect = wrap.getBoundingClientRect();
      const tiltY = tilted ? 0.78 : 1;
      const base = Math.min(rect.width / (Math.sqrt(3) * (sc.cols + 1.2)), rect.height / (1.5 * tiltY * sc.rows + 2));
      const r = base * viewRef.current.zoom;
      const mapW = Math.sqrt(3) * r * (sc.cols + 0.5);
      const mapH = 1.5 * r * tiltY * (sc.rows - 1) + 2 * r * tiltY;
      const originX = (rect.width - mapW) / 2 + viewRef.current.panX;
      const originY = (rect.height - mapH) / 2 + viewRef.current.panY;
      let best: Hex | null = null;
      let bestD = r * r;
      for (let row = 0; row < sc.rows; row += 1) {
        for (let col = 0; col < sc.cols; col += 1) {
          const cx = originX + Math.sqrt(3) * r * (col + 0.5 * (row & 1)) + (Math.sqrt(3) * r) / 2;
          const cy = originY + 1.5 * r * tiltY * row + r * tiltY;
          const dx = x - cx;
          const dy = (y - cy) / tiltY;
          const d = dx * dx + dy * dy;
          if (d < bestD) {
            bestD = d;
            best = { col, row };
          }
        }
      }
      return best;
    };

    const down = (event: PointerEvent) => {
      drag.on = true;
      drag.moved = false;
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.panX = viewRef.current.panX;
      drag.panY = viewRef.current.panY;
      canvas.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (!drag.on) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (Math.hypot(dx, dy) > 6) drag.moved = true;
      viewRef.current.panX = drag.panX + dx;
      viewRef.current.panY = drag.panY + dy;
    };
    const up = (event: PointerEvent) => {
      if (!drag.on) return;
      drag.on = false;
      if (!drag.moved) {
        const p = eventPoint(event);
        const hex = pick(p.x, p.y);
        if (hex) propsRef.current.onHex(hex);
      }
    };
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const next = viewRef.current.zoom * (event.deltaY > 0 ? 0.92 : 1.08);
      viewRef.current.zoom = Math.min(2.4, Math.max(0.7, next));
    };

    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("wheel", wheel, { passive: false });
    frame = requestAnimationFrame(paint);
    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("wheel", wheel);
    };
  }, []);

  return (
    <div ref={wrapRef} className="relative h-full min-h-0 w-full touch-none">
      <canvas ref={canvasRef} className="h-full w-full" aria-label="六角棋盤" />
    </div>
  );
}
