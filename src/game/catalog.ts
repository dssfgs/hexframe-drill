import type { Hex } from "@/game/hex";

export type Side = "red" | "blue";
export type Terrain = "open" | "cover" | "ridge" | "void" | "objective" | "pad";
export type Mode = "solo" | "local" | "online";
export type AiLevel = "rookie" | "standard" | "veteran";

export interface Weapon {
  id: string;
  name: string;
  min: number;
  max: number;
  power: number;
  hit: number;
  kind: "shot" | "melee";
}

export interface UnitDef {
  id: string;
  side: Side;
  name: string;
  code: string;
  role: string;
  hp: number;
  armor: number;
  move: number;
  speed: number;
  vp: number;
  blurb: string;
  weapons: Weapon[];
}

export interface TacticDef {
  id: string;
  name: string;
  text: string;
}

export interface Scenario {
  id: string;
  name: string;
  english: string;
  setLabel: string;
  terrainLabel: string;
  image: string;
  brief: string;
  goal: string;
  cols: number;
  rows: number;
  lines: string[];
}

export const WIN_VP = 8;
export const TURN_CAP = 36;

export const TACTICS: TacticDef[] = [
  { id: "leap", name: "急躍", text: "本動前進或衝刺的移動力 +1。" },
  { id: "calibrate", name: "校準", text: "本次攻擊的命中門檻 −1。" },
  { id: "gel", name: "裝甲膠", text: "立即回復 2 HP。" },
  { id: "smoke", name: "煙幕", text: "獲得煙幕。被射擊時防禦 +1，直到你下次開始行動。" },
  { id: "paint", name: "標定", text: "本次攻擊忽略掩體、高地與煙幕。" },
  { id: "over", name: "過載", text: "本次攻擊傷害 +1，結算後這部機自損 1。" },
];

export const UNITS: UnitDef[] = [
  {
    id: "lv01",
    side: "blue",
    name: "晨哨",
    code: "LV-01",
    role: "線列",
    hp: 8,
    armor: 1,
    move: 2,
    speed: 4,
    vp: 2,
    blurb: "蒼律標準機。步槍壓制中距離，短刃收拾貼身的敵人。",
    weapons: [
      { id: "rifle", name: "步槍", min: 2, max: 4, power: 2, hit: 4, kind: "shot" },
      { id: "knife", name: "短刃", min: 1, max: 1, power: 3, hit: 3, kind: "melee" },
    ],
  },
  {
    id: "lv02",
    side: "blue",
    name: "折光",
    code: "LV-02",
    role: "狙擊",
    hp: 6,
    armor: 0,
    move: 2,
    speed: 3,
    vp: 2,
    blurb: "長銃專打遠線。貼身幾乎沒有還手，要靠隊友擋路。",
    weapons: [{ id: "long", name: "長銃", min: 3, max: 6, power: 3, hit: 4, kind: "shot" }],
  },
  {
    id: "lv03",
    side: "blue",
    name: "堤岸",
    code: "LV-03",
    role: "重裝",
    hp: 11,
    armor: 2,
    move: 1,
    speed: 5,
    vp: 3,
    blurb: "厚甲慢步。加農在中距離最穩，高地會讓它更難被打穿。",
    weapons: [
      { id: "cannon", name: "加農", min: 2, max: 3, power: 3, hit: 4, kind: "shot" },
      { id: "ram", name: "盾擊", min: 1, max: 1, power: 2, hit: 3, kind: "melee" },
    ],
  },
  {
    id: "lv04",
    side: "blue",
    name: "遊標",
    code: "LV-04",
    role: "游騎",
    hp: 7,
    armor: 0,
    move: 3,
    speed: 3,
    vp: 2,
    blurb: "三格移動，機槍覆蓋近中距。適合搶據點，不適合硬吃火力。",
    weapons: [{ id: "mg", name: "機槍", min: 1, max: 3, power: 2, hit: 3, kind: "shot" }],
  },
  {
    id: "cr01",
    side: "red",
    name: "燎原",
    code: "CR-01",
    role: "突擊",
    hp: 8,
    armor: 1,
    move: 2,
    speed: 4,
    vp: 2,
    blurb: "赤律近戰手。熱斧很痛，手槍只是逼對方離開掩體。",
    weapons: [
      { id: "axe", name: "熱斧", min: 1, max: 1, power: 4, hit: 3, kind: "melee" },
      { id: "pistol", name: "手槍", min: 1, max: 2, power: 2, hit: 4, kind: "shot" },
    ],
  },
  {
    id: "cr02",
    side: "red",
    name: "夜鉤",
    code: "CR-02",
    role: "突襲",
    hp: 6,
    armor: 0,
    move: 3,
    speed: 3,
    vp: 2,
    blurb: "先手機。鉤槍在一兩格最準，被長銃盯上就要一直移動。",
    weapons: [{ id: "hook", name: "鉤槍", min: 1, max: 2, power: 3, hit: 3, kind: "shot" }],
  },
  {
    id: "cr03",
    side: "red",
    name: "熔城",
    code: "CR-03",
    role: "炮擊",
    hp: 10,
    armor: 2,
    move: 1,
    speed: 5,
    vp: 3,
    blurb: "火箭射程遠、準度差。命中就很痛，落空就把回合交出去。",
    weapons: [{ id: "rocket", name: "火箭", min: 3, max: 5, power: 4, hit: 5, kind: "shot" }],
  },
  {
    id: "cr04",
    side: "red",
    name: "赤針",
    code: "CR-04",
    role: "射手",
    hp: 7,
    armor: 1,
    move: 2,
    speed: 3,
    vp: 2,
    blurb: "光束穩定，中距離幾乎不失手。用它鎖死想搶據點的人。",
    weapons: [{ id: "beam", name: "光束", min: 2, max: 4, power: 2, hit: 3, kind: "shot" }],
  },
];

const MAPS: Record<string, string> = {
  dunes: `
. . o . . . . . o . .
. + . . ^ . . . + . .
. . . # . *3 . # . . .
+ . . . ^ . ^ . . . +
. . *2 . . . . . *2 . .
+ . . . ^ . ^ . . . +
. . . # . *3 . # . . .
. + . . ^ . . . + . .
. . o . . . . . o . .
`,
  fang: `
. o . + + . + + . o .
+ . + . ^ . ^ . + . +
. + . . . *2 . . . + .
+ . # . + . + . # . +
. . . *3 . . . *3 . . .
+ . # . + . + . # . +
. + . . . *2 . . . + .
+ . + . ^ . ^ . + . +
. o . + + . + + . o .
`,
  orbit: `
. . o . . . . . o . .
. . . # # . # # . . .
o . . . . *3 . . . . o
. # . *2 . . . *2 . # .
. . . # . . . # . . .
. # . *2 . . . *2 . # .
o . . . . *3 . . . . o
. . . # # . # # . . .
. . o . . . . . o . .
`,
  grave: `
. . o ^ . . . ^ o . .
. # . . . *2 . . . # .
. . ^ . # . # . ^ . .
o . . *2 . . . *2 . . o
. . . . ^ *4 ^ . . . .
o . . *2 . . . *2 . . o
. . ^ . # . # . ^ . .
. # . . . *2 . . . # .
. . o ^ . . . ^ o . .
`,
};

function linesOf(block: string): string[] {
  return block
    .trim()
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export const SCENARIOS: Scenario[] = [
  {
    id: "dunes",
    name: "沉沙堡壘",
    english: "Bastion of Dunes",
    setLabel: "STARTER 01",
    terrainLabel: "DESERT · 沙海",
    image: "/art/desert.jpg",
    brief: "沙堤與斷口把棋盤切成三條走廊。中線兩座高價值據點，兩翼各有一個較小的標。",
    goal: "先到 8 VP，或擊破對方全部機體。佔領據點、擊破機體都計分。",
    cols: 11,
    rows: 9,
    lines: linesOf(MAPS.dunes ?? ""),
  },
  {
    id: "fang",
    name: "蒼林獠牙",
    english: "Azure Fang",
    setLabel: "STARTER 02",
    terrainLabel: "FOREST · 林溝",
    image: "/art/forest.jpg",
    brief: "密林掩體很多，射線很短。中央兩座 3 分據點要穿過林隙才看得到。",
    goal: "先到 8 VP，或擊破對方全部機體。林格與高地都會提高命中門檻。",
    cols: 11,
    rows: 9,
    lines: linesOf(MAPS.fang ?? ""),
  },
  {
    id: "orbit",
    name: "軌道封鎖",
    english: "Orbit Lock",
    setLabel: "DELUXE 01",
    terrainLabel: "VOID · 軌道",
    image: "/art/orbit.jpg",
    brief: "艙板之間是空洞。遠射要找對縫，近戰可以沿著艙壁貼上去。",
    goal: "先到 8 VP，或擊破對方全部機體。空洞擋移動，也擋射線。",
    cols: 11,
    rows: 9,
    lines: linesOf(MAPS.orbit ?? ""),
  },
  {
    id: "grave",
    name: "墓標碎帶",
    english: "Graven Ring",
    setLabel: "DELUXE 02",
    terrainLabel: "DEBRIS · 碎帶",
    image: "/art/debris.jpg",
    brief: "高地環繞中央 4 分墓標。誰站上去誰就領先，但四面都有射線。",
    goal: "先到 8 VP，或擊破對方全部機體。中央據點值 4 分，只在易主時計一次。",
    cols: 11,
    rows: 9,
    lines: linesOf(MAPS.grave ?? ""),
  },
];

export function scenarioById(id: string): Scenario {
  return SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0]!;
}

export function unitDef(id: string): UnitDef {
  const found = UNITS.find((u) => u.id === id);
  if (!found) throw new Error(`未知機體 ${id}`);
  return found;
}

export function tacticDef(id: string): TacticDef | undefined {
  return TACTICS.find((t) => t.id === id);
}

export interface Cell {
  terrain: Terrain;
  value: number;
}

export function cellAt(sc: Scenario, col: number, row: number): Cell | null {
  if (col < 0 || row < 0 || col >= sc.cols || row >= sc.rows) return null;
  const token = sc.lines[row]?.split(/\s+/)[col];
  if (!token) return null;
  if (token === ".") return { terrain: "open", value: 0 };
  if (token === "+") return { terrain: "cover", value: 0 };
  if (token === "^") return { terrain: "ridge", value: 0 };
  if (token === "#") return { terrain: "void", value: 0 };
  if (token === "o") return { terrain: "pad", value: 0 };
  if (token.startsWith("*")) {
    const value = Number(token.slice(1)) || 2;
    return { terrain: "objective", value };
  }
  return { terrain: "open", value: 0 };
}

export function inMap(sc: Scenario, h: Hex): boolean {
  return cellAt(sc, h.col, h.row) != null;
}

for (const sc of SCENARIOS) {
  if (sc.lines.length !== sc.rows) {
    throw new Error(`${sc.id} 列數 ${sc.lines.length}`);
  }
  for (const line of sc.lines) {
    const n = line.split(/\s+/).length;
    if (n !== sc.cols) throw new Error(`${sc.id} 欄數 ${n}: ${line}`);
  }
}

export const DEFAULT_SQUADS: Record<Side, string[]> = {
  blue: ["lv01", "lv02", "lv03"],
  red: ["cr01", "cr02", "cr03"],
};

export function sideName(side: Side): string {
  return side === "blue" ? "蒼律" : "赤律";
}

export function aiLabel(level: AiLevel): string {
  if (level === "rookie") return "入門";
  if (level === "veteran") return "老練";
  return "標準";
}
