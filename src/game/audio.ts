let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function blip(kind: "tick" | "hit" | "miss" | "win", enabled: boolean) {
  if (!enabled) return;
  const audio = context();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = kind === "hit" || kind === "win" ? "triangle" : "sine";
  const now = audio.currentTime;
  const freq = kind === "win" ? 523 : kind === "hit" ? 440 : kind === "miss" ? 180 : 320;
  osc.frequency.setValueAtTime(freq, now);
  if (kind === "win") osc.frequency.exponentialRampToValueAtTime(784, now + 0.18);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.05, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + (kind === "win" ? 0.35 : 0.12));
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(now);
  osc.stop(now + 0.4);
}
