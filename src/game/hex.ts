export interface Hex {
  col: number;
  row: number;
}

const EVEN = [
  [1, 0],
  [0, -1],
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
] as const;

const ODD = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [0, 1],
  [1, 1],
] as const;

export function hexKey(h: Hex): string {
  return `${h.col},${h.row}`;
}

export function parseHex(key: string): Hex {
  const [c, r] = key.split(",").map(Number);
  return { col: c ?? 0, row: r ?? 0 };
}

export function labelHex(h: Hex): string {
  return `${h.col + 1},${h.row + 1}`;
}

export function neighbors(h: Hex): Hex[] {
  const dirs = (h.row & 1) === 0 ? EVEN : ODD;
  return dirs.map(([dc, dr]) => ({ col: h.col + dc, row: h.row + dr }));
}

function toCube(h: Hex): { x: number; y: number; z: number } {
  const x = h.col - (h.row - (h.row & 1)) / 2;
  const z = h.row;
  const y = -x - z;
  return { x, y, z };
}

function cubeRound(x: number, y: number, z: number): { x: number; y: number; z: number } {
  let rx = Math.round(x);
  let ry = Math.round(y);
  let rz = Math.round(z);
  const dx = Math.abs(rx - x);
  const dy = Math.abs(ry - y);
  const dz = Math.abs(rz - z);
  if (dx > dy && dx > dz) rx = -ry - rz;
  else if (dy > dz) ry = -rx - rz;
  else rz = -rx - ry;
  return { x: rx, y: ry, z: rz };
}

function cubeToHex(x: number, y: number, z: number): Hex {
  void y;
  const row = z;
  const col = x + (row - (row & 1)) / 2;
  return { col, row };
}

export function distance(a: Hex, b: Hex): number {
  const A = toCube(a);
  const B = toCube(b);
  return Math.max(Math.abs(A.x - B.x), Math.abs(A.y - B.y), Math.abs(A.z - B.z));
}

export function line(a: Hex, b: Hex): Hex[] {
  const n = distance(a, b);
  if (n === 0) return [a];
  const A = toCube(a);
  const B = toCube(b);
  const out: Hex[] = [];
  let prev = "";
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const c = cubeRound(A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t, A.z + (B.z - A.z) * t);
    const h = cubeToHex(c.x, c.y, c.z);
    const k = hexKey(h);
    if (k !== prev) {
      out.push(h);
      prev = k;
    }
  }
  return out;
}

export function nextRng(state: number): { state: number; value: number } {
  let a = state | 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { state: a >>> 0, value };
}

export function rollD6(rng: number): { rng: number; face: number } {
  const n = nextRng(rng);
  return { rng: n.state, face: 1 + Math.floor(n.value * 6) };
}

export function shuffle<T>(list: T[], rng: number): { list: T[]; rng: number } {
  const arr = [...list];
  let state = rng;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const n = nextRng(state);
    state = n.state;
    const j = Math.floor(n.value * (i + 1));
    const tmp = arr[i] as T;
    arr[i] = arr[j] as T;
    arr[j] = tmp;
  }
  return { list: arr, rng: state };
}
