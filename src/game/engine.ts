import {
  TACTICS,
  TURN_CAP,
  WIN_VP,
  cellAt,
  scenarioById,
  tacticDef,
  unitDef,
  type AiLevel,
  type Mode,
  type Scenario,
  type Side,
  type UnitDef,
} from "@/game/catalog";
import { distance, hexKey, labelHex, line, neighbors, rollD6, shuffle, type Hex } from "@/game/hex";

export interface UnitState {
  key: string;
  defId: string;
  side: Side;
  hp: number;
  col: number;
  row: number;
  tick: number;
  smoke: boolean;
  wreck: boolean;
  look: Hex;
}

export interface Beacon {
  side: Side;
  col: number;
  row: number;
  used: boolean;
}

export interface LogLine {
  id: number;
  text: string;
  tone: "red" | "blue" | "neutral";
}

export interface DiceFlash {
  face: number;
  line: string;
}

export interface MatchState {
  v: 1;
  id: string;
  mode: Mode;
  ai: AiLevel;
  scenarioId: string;
  units: UnitState[];
  beacons: Beacon[];
  control: Record<string, Side | null>;
  scores: Record<Side, number>;
  hands: Record<Side, string[]>;
  decks: Record<Side, string[]>;
  discards: Record<Side, string[]>;
  log: LogLine[];
  logSeq: number;
  turnCount: number;
  status: "active" | "red" | "blue" | "draw";
  rng: number;
  winNote: string;
  lastDice: DiceFlash | null;
}

export type Command =
  | { type: "advance"; dest: Hex; attack?: { weaponId: string; target: string }; tacticId?: string }
  | { type: "dash"; dest: Hex; tacticId?: string }
  | { type: "fire"; weaponId: string; target: string; tacticId?: string }
  | { type: "brace"; tacticId?: string }
  | { type: "support"; tacticId?: string }
  | { type: "pass"; tacticId?: string };

export interface ApplyResult {
  ok: boolean;
  state: MatchState;
  dice: number | null;
  headline: string;
}

const COST: Record<Command["type"], number> = {
  advance: 4,
  dash: 3,
  fire: 4,
  brace: 3,
  support: 3,
  pass: 5,
};

export function other(side: Side): Side {
  return side === "blue" ? "red" : "blue";
}

export function actorOf(state: MatchState): UnitState | null {
  if (state.status !== "active") return null;
  const living = state.units.filter((u) => !u.wreck);
  living.sort((a, b) => a.tick - b.tick || a.key.localeCompare(b.key));
  return living[0] ?? null;
}

export function phaseLabel(state: MatchState): string {
  const actor = actorOf(state);
  const tick = actor?.tick ?? 0;
  return `PHASE ${1 + Math.floor(tick / 8)}`;
}

function pushLog(state: MatchState, text: string, tone: LogLine["tone"] = "neutral") {
  state.logSeq += 1;
  state.log.push({ id: state.logSeq, text, tone });
  if (state.log.length > 80) state.log.splice(0, state.log.length - 80);
}

function occupied(state: MatchState, h: Hex, ignoreKey?: string): boolean {
  return state.units.some((u) => !u.wreck && u.key !== ignoreKey && u.col === h.col && u.row === h.row);
}

export function reachable(state: MatchState, unit: UnitState, budget: number): Hex[] {
  const sc = scenarioById(state.scenarioId);
  const best = new Map<string, number>([[hexKey(unit), 0]]);
  const queue: { h: Hex; c: number }[] = [{ h: unit, c: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.c - b.c);
    const cur = queue.shift();
    if (!cur) break;
    const prev = best.get(hexKey(cur.h));
    if (prev == null || cur.c > prev) continue;
    for (const n of neighbors(cur.h)) {
      const cell = cellAt(sc, n.col, n.row);
      if (!cell || cell.terrain === "void") continue;
      if (occupied(state, n, unit.key)) continue;
      const step = cell.terrain === "ridge" ? 2 : 1;
      const cost = cur.c + step;
      if (cost > budget) continue;
      const k = hexKey(n);
      const old = best.get(k);
      if (old == null || cost < old) {
        best.set(k, cost);
        queue.push({ h: n, c: cost });
      }
    }
  }
  best.delete(hexKey(unit));
  return [...best.keys()].map((k) => {
    const [col, row] = k.split(",").map(Number);
    return { col: col ?? 0, row: row ?? 0 };
  });
}

function moveBudget(def: UnitDef, kind: "advance" | "dash", tacticId?: string): number {
  const leap = tacticId === "leap" ? 1 : 0;
  return def.move + leap + (kind === "dash" ? 2 : 0);
}

function losClear(state: MatchState, from: Hex, to: Hex, ignoreKey?: string): boolean {
  const sc = scenarioById(state.scenarioId);
  const path = line(from, to);
  for (const h of path.slice(1, -1)) {
    const cell = cellAt(sc, h.col, h.row);
    if (!cell || cell.terrain === "void" || cell.terrain === "ridge") return false;
    if (occupied(state, h, ignoreKey)) return false;
  }
  return true;
}

function livingEnemies(state: MatchState, side: Side): UnitState[] {
  return state.units.filter((u) => u.side !== side && !u.wreck);
}

export function targetsFor(
  state: MatchState,
  attacker: UnitState,
  from: Hex,
  weaponId: string,
  flags: { calibrate: boolean; paint: boolean },
): UnitState[] {
  const def = unitDef(attacker.defId);
  const weapon = def.weapons.find((w) => w.id === weaponId);
  if (!weapon) return [];
  return livingEnemies(state, attacker.side).filter((enemy) => {
    const dist = distance(from, enemy);
    if (dist < weapon.min || dist > weapon.max) return false;
    if (weapon.kind === "shot" && !losClear(state, from, enemy, attacker.key)) return false;
    void flags;
    return true;
  });
}

function tacticFits(cmd: Command): boolean {
  const id = cmd.tacticId;
  if (!id) return true;
  const attacks =
    cmd.type === "fire" || (cmd.type === "advance" && cmd.attack != null);
  if (id === "leap") return cmd.type === "advance" || cmd.type === "dash";
  if (id === "calibrate" || id === "paint" || id === "over") return attacks;
  return true;
}

function collectRow(sc: Scenario, row: number): Hex[] {
  const hexes: Hex[] = [];
  for (let col = 0; col < sc.cols; col += 1) {
    const cell = cellAt(sc, col, row);
    if (cell && (cell.terrain === "open" || cell.terrain === "cover")) hexes.push({ col, row });
  }
  return hexes;
}

function deploy(sc: Scenario, side: Side, ids: string[]): UnitState[] {
  const rows = side === "red" ? [0, 1] : [sc.rows - 1, sc.rows - 2];
  const front = collectRow(sc, rows[0] ?? 0);
  const hexes = front.length >= ids.length ? front : [...front, ...collectRow(sc, rows[1] ?? 0)];
  if (hexes.length < ids.length) throw new Error(`${sc.id} 部署格不足`);
  const picked: Hex[] = [];
  const used = new Set<string>();
  for (let i = 0; i < ids.length; i += 1) {
    let idx = hexes.length <= 1 ? 0 : Math.round((i * (hexes.length - 1)) / Math.max(1, ids.length - 1));
    let guard = 0;
    while (used.has(hexKey(hexes[idx] ?? { col: 0, row: 0 })) && guard < hexes.length) {
      idx = (idx + 1) % hexes.length;
      guard += 1;
    }
    const h = hexes[idx];
    if (!h) throw new Error(`${sc.id} 部署格不足`);
    used.add(hexKey(h));
    picked.push(h);
  }
  return ids.map((id, index) => {
    const def = unitDef(id);
    if (def.side !== side) throw new Error(`${def.name} 不屬於${side === "blue" ? "蒼律" : "赤律"}`);
    const h = picked[index] ?? { col: 0, row: 0 };
    const look =
      side === "red" ? { col: h.col, row: Math.min(sc.rows - 1, h.row + 3) } : { col: h.col, row: Math.max(0, h.row - 3) };
    return {
      key: `${side}:${index}`,
      defId: id,
      side,
      hp: def.hp,
      col: h.col,
      row: h.row,
      tick: def.speed,
      smoke: false,
      wreck: false,
      look,
    };
  });
}

function placeBeacons(sc: Scenario): Beacon[] {
  const pads: Hex[] = [];
  for (let row = 0; row < sc.rows; row += 1) {
    for (let col = 0; col < sc.cols; col += 1) {
      if (cellAt(sc, col, row)?.terrain === "pad") pads.push({ col, row });
    }
  }
  const red = pads.find((p) => p.row <= 2) ?? pads[0];
  const blue = [...pads].reverse().find((p) => p.row >= sc.rows - 3) ?? pads[pads.length - 1];
  const out: Beacon[] = [];
  if (red) out.push({ side: "red", col: red.col, row: red.row, used: false });
  if (blue) out.push({ side: "blue", col: blue.col, row: blue.row, used: false });
  return out;
}

export interface CreateOpts {
  scenarioId: string;
  mode: Mode;
  ai: AiLevel;
  blue: string[];
  red: string[];
  blueTactics?: string[];
  redTactics?: string[];
  seed?: number;
}

export function createMatch(opts: CreateOpts): MatchState {
  if (opts.blue.length !== 3 || opts.red.length !== 3) throw new Error("每方需要 3 部機體");
  const sc = scenarioById(opts.scenarioId);
  let rng = opts.seed ?? (Math.floor(Math.random() * 0x7fffffff) || 1);
  const pack = (ids?: string[]) => {
    const chosen = (ids ?? []).filter((id) => TACTICS.some((t) => t.id === id));
    const list = chosen.length ? chosen : TACTICS.map((t) => t.id);
    const shuffled = shuffle(list, rng);
    rng = shuffled.rng;
    return shuffled.list;
  };
  const blueDeck = pack(opts.blueTactics);
  const redDeck = pack(opts.redTactics);
  const hands: Record<Side, string[]> = { blue: [], red: [] };
  const decks: Record<Side, string[]> = { blue: [...blueDeck], red: [...redDeck] };
  (["blue", "red"] as const).forEach((side) => {
    hands[side] = decks[side].splice(0, 2);
  });
  const idRoll = rollD6(rng);
  rng = idRoll.rng;
  const state: MatchState = {
    v: 1,
    id: `HX-${sc.id}-${idRoll.face}${rng % 1000}`,
    mode: opts.mode,
    ai: opts.ai,
    scenarioId: sc.id,
    units: [...deploy(sc, "red", opts.red), ...deploy(sc, "blue", opts.blue)],
    beacons: placeBeacons(sc),
    control: {},
    scores: { red: 0, blue: 0 },
    hands,
    decks,
    discards: { red: [], blue: [] },
    log: [],
    logSeq: 0,
    turnCount: 0,
    status: "active",
    rng,
    winNote: "",
    lastDice: null,
  };
  for (let row = 0; row < sc.rows; row += 1) {
    for (let col = 0; col < sc.cols; col += 1) {
      const cell = cellAt(sc, col, row);
      if (cell?.terrain === "objective") state.control[hexKey({ col, row })] = null;
    }
  }
  const first = actorOf(state);
  pushLog(
    state,
    `演習展開 · ${sc.name}。先動 ${first ? unitDef(first.defId).name : "—"}。先到 ${WIN_VP} VP，或全滅對方。`,
  );
  return state;
}

function drawCard(state: MatchState, side: Side) {
  if (state.hands[side].length >= 2) return;
  if (state.decks[side].length === 0) {
    if (state.discards[side].length === 0) return;
    const shuffled = shuffle(state.discards[side], state.rng);
    state.rng = shuffled.rng;
    state.decks[side] = shuffled.list;
    state.discards[side] = [];
  }
  const card = state.decks[side].shift();
  if (card) state.hands[side].push(card);
}

function wreck(state: MatchState, unit: UnitState, beneficiary: Side, reason: string) {
  if (unit.wreck || unit.hp > 0) return;
  const def = unitDef(unit.defId);
  unit.wreck = true;
  unit.hp = 0;
  state.scores[beneficiary] += def.vp;
  pushLog(state, `${def.name} ${reason} · ${beneficiary === "blue" ? "蒼律" : "赤律"} ＋${def.vp} VP`, beneficiary);
}

function hitNeed(
  state: MatchState,
  from: Hex,
  weapon: { min: number; max: number; hit: number },
  defender: UnitState,
  flags: { calibrate: boolean; paint: boolean },
): number {
  const sc = scenarioById(state.scenarioId);
  const dist = distance(from, defender);
  let need = weapon.hit;
  if (dist === weapon.max && weapon.max > weapon.min) need += 1;
  if (!flags.paint) {
    const cell = cellAt(sc, defender.col, defender.row);
    if (cell && (cell.terrain === "cover" || cell.terrain === "ridge")) need += 1;
    if (defender.smoke) need += 1;
  }
  if (flags.calibrate) need -= 1;
  return Math.min(6, Math.max(2, need));
}

function strike(
  state: MatchState,
  attacker: UnitState,
  from: Hex,
  weaponId: string,
  targetKey: string,
  flags: { calibrate: boolean; paint: boolean; overload: boolean },
  forcedRoll?: number,
): { dice: number | null; headline: string; ok: boolean; reason?: string } {
  const def = unitDef(attacker.defId);
  const weapon = def.weapons.find((w) => w.id === weaponId);
  const target = state.units.find((u) => u.key === targetKey);
  if (!weapon || !target || target.wreck || target.side === attacker.side) {
    return { dice: null, headline: "沒有合法目標", ok: false, reason: "沒有合法目標" };
  }
  const dist = distance(from, target);
  if (dist < weapon.min || dist > weapon.max) {
    return { dice: null, headline: "目標不在射程", ok: false, reason: "目標不在射程" };
  }
  if (weapon.kind === "shot" && !losClear(state, from, target, attacker.key)) {
    return { dice: null, headline: "射線被擋住", ok: false, reason: "射線被擋住" };
  }
  const need = hitNeed(state, from, weapon, target, flags);
  let face: number;
  if (forcedRoll != null) face = forcedRoll;
  else {
    const rolled = rollD6(state.rng);
    state.rng = rolled.rng;
    face = rolled.face;
  }
  attacker.look = { col: target.col, row: target.row };
  const tdef = unitDef(target.defId);
  let power = weapon.power + (flags.overload ? 1 : 0);
  if (tdef.armor >= 2) power = Math.max(1, power - 1);
  const hit = face >= need;
  const crit = hit && face === 6;
  const damage = hit ? power + (crit ? 1 : 0) : 0;
  if (damage) target.hp -= damage;
  const headline = `${def.name} ${weapon.name} → ${tdef.name}：擲 ${face}／需 ${need}，${
    hit ? `命中 ${damage} 傷害（剩 ${Math.max(0, target.hp)}）` : "落空"
  }${crit ? " · 臨界" : ""}`;
  pushLog(state, headline, attacker.side);
  if (target.hp <= 0) wreck(state, target, attacker.side, "被擊破");
  return { dice: face, headline, ok: true };
}

function capture(state: MatchState, unit: UnitState) {
  if (unit.wreck || unit.hp <= 0) return;
  const sc = scenarioById(state.scenarioId);
  const cell = cellAt(sc, unit.col, unit.row);
  if (cell?.terrain !== "objective") return;
  const k = hexKey(unit);
  if (state.control[k] === unit.side) return;
  state.control[k] = unit.side;
  state.scores[unit.side] += cell.value;
  pushLog(
    state,
    `${unitDef(unit.defId).name} 佔領據點 ${labelHex(unit)} · ＋${cell.value} VP`,
    unit.side,
  );
}

function finish(state: MatchState) {
  const blue = state.units.some((u) => u.side === "blue" && !u.wreck);
  const red = state.units.some((u) => u.side === "red" && !u.wreck);
  if (!blue && !red) {
    state.status = "draw";
    state.winNote = "雙方同時失去最後機體。";
    return;
  }
  if (!red) {
    state.status = "blue";
    state.winNote = "赤律機體全滅。蒼律取勝。";
    return;
  }
  if (!blue) {
    state.status = "red";
    state.winNote = "蒼律機體全滅。赤律取勝。";
    return;
  }
  const ahead =
    state.scores.blue >= WIN_VP || state.scores.red >= WIN_VP || state.turnCount >= TURN_CAP;
  if (!ahead) return;
  if (state.scores.blue === state.scores.red) {
    if (state.turnCount >= TURN_CAP) {
      state.status = "draw";
      state.winNote = "時限到，雙方 VP 相同。";
    }
    return;
  }
  if (state.scores.blue > state.scores.red && (state.scores.blue >= WIN_VP || state.turnCount >= TURN_CAP)) {
    state.status = "blue";
    state.winNote = state.turnCount >= TURN_CAP ? "時限到，蒼律 VP 領先。" : `蒼律先達到 ${WIN_VP} VP。`;
    return;
  }
  if (state.scores.red > state.scores.blue && (state.scores.red >= WIN_VP || state.turnCount >= TURN_CAP)) {
    state.status = "red";
    state.winNote = state.turnCount >= TURN_CAP ? "時限到，赤律 VP 領先。" : `赤律先達到 ${WIN_VP} VP。`;
  }
}

export function apply(state: MatchState, cmd: Command, opts?: { forcedRoll?: number }): ApplyResult {
  if (state.status !== "active") return { ok: false, state, dice: null, headline: "對局已結束" };
  const actor = actorOf(state);
  if (!actor) return { ok: false, state, dice: null, headline: "沒有可行動的機體" };
  if (!tacticFits(cmd)) return { ok: false, state, dice: null, headline: "這張戰術卡不能這樣用" };
  if (cmd.tacticId && !state.hands[actor.side].includes(cmd.tacticId)) {
    return { ok: false, state, dice: null, headline: "手牌裡沒有這張卡" };
  }
  const next = structuredClone(state);
  const unit = actorOf(next);
  if (!unit) return { ok: false, state, dice: null, headline: "沒有可行動的機體" };
  const def = unitDef(unit.defId);
  unit.smoke = false;
  drawCard(next, unit.side);

  const flags = {
    calibrate: cmd.tacticId === "calibrate",
    paint: cmd.tacticId === "paint",
    overload: cmd.tacticId === "over",
  };
  if (cmd.tacticId) {
    next.hands[unit.side] = next.hands[unit.side].filter((id) => id !== cmd.tacticId);
    next.discards[unit.side].push(cmd.tacticId);
    const card = tacticDef(cmd.tacticId);
    pushLog(next, `${def.name} 打出 ${card?.name ?? "戰術卡"}`, unit.side);
    if (cmd.tacticId === "gel") {
      const before = unit.hp;
      unit.hp = Math.min(def.hp, unit.hp + 2);
      pushLog(next, `${def.name} 裝甲膠 ＋${unit.hp - before} HP`, unit.side);
    }
    if (cmd.tacticId === "smoke") unit.smoke = true;
  }

  let dice: number | null = null;
  let headline = `${def.name} 待命`;

  if (cmd.type === "advance" || cmd.type === "dash") {
    const budget = moveBudget(def, cmd.type, cmd.tacticId);
    const spots = reachable(next, unit, budget);
    if (!spots.some((h) => h.col === cmd.dest.col && h.row === cmd.dest.row)) {
      return { ok: false, state, dice: null, headline: "走不到那一格" };
    }
    unit.look = { ...cmd.dest };
    unit.col = cmd.dest.col;
    unit.row = cmd.dest.row;
    headline = `${def.name} ${cmd.type === "dash" ? "衝刺" : "前進"}至 ${labelHex(cmd.dest)}`;
    pushLog(next, headline, unit.side);
    if (cmd.type === "advance" && cmd.attack) {
      const hit = strike(next, unit, unit, cmd.attack.weaponId, cmd.attack.target, flags, opts?.forcedRoll);
      if (!hit.ok) return { ok: false, state, dice: null, headline: hit.reason ?? "不能攻擊" };
      dice = hit.dice;
      headline = hit.headline;
    }
  } else if (cmd.type === "fire") {
    const hit = strike(next, unit, unit, cmd.weaponId, cmd.target, flags, opts?.forcedRoll);
    if (!hit.ok) return { ok: false, state, dice: null, headline: hit.reason ?? "不能攻擊" };
    dice = hit.dice;
    headline = hit.headline;
  } else if (cmd.type === "brace") {
    const before = unit.hp;
    unit.hp = Math.min(def.hp, unit.hp + 1);
    headline = `${def.name} 防禦，回復 ${unit.hp - before} HP`;
    pushLog(next, headline, unit.side);
  } else if (cmd.type === "support") {
    const beacon = next.beacons.find((b) => b.side === unit.side && !b.used && distance(unit, b) <= 1);
    if (!beacon) return { ok: false, state, dice: null, headline: "附近沒有未使用的支援信標" };
    beacon.used = true;
    const before = unit.hp;
    unit.hp = Math.min(def.hp, unit.hp + 2);
    headline = `${def.name} 呼叫支援 ＋${unit.hp - before} HP`;
    pushLog(next, headline, unit.side);
  } else {
    headline = `${def.name} 跳過本動`;
    pushLog(next, headline, unit.side);
  }

  if (flags.overload && (cmd.type === "fire" || (cmd.type === "advance" && cmd.attack))) {
    unit.hp -= 1;
    pushLog(next, `${def.name} 過載自損 1（剩 ${Math.max(0, unit.hp)}）`, unit.side);
    if (unit.hp <= 0) wreck(next, unit, other(unit.side), "過載解體");
  }

  capture(next, unit);
  unit.tick += COST[cmd.type];
  next.turnCount += 1;
  finish(next);
  if (next.status !== "active" && next.winNote) pushLog(next, next.winNote, next.status === "draw" ? "neutral" : next.status);
  return { ok: true, state: next, dice, headline };
}

export function adjustScore(state: MatchState, side: Side, delta: number): MatchState {
  if (state.status !== "active") return state;
  const next = structuredClone(state);
  next.scores[side] = Math.max(0, next.scores[side] + delta);
  pushLog(next, `手動調整 ${side === "blue" ? "蒼律" : "赤律"} VP ${delta > 0 ? "＋" : ""}${delta}`, side);
  finish(next);
  if (next.status !== "active" && next.winNote) pushLog(next, next.winNote, next.status === "draw" ? "neutral" : next.status);
  return next;
}

export function attackNeed(
  state: MatchState,
  attacker: UnitState,
  from: Hex,
  weaponId: string,
  target: UnitState,
  tacticId?: string,
): number | null {
  const weapon = unitDef(attacker.defId).weapons.find((w) => w.id === weaponId);
  if (!weapon) return null;
  return hitNeed(state, from, weapon, target, {
    calibrate: tacticId === "calibrate",
    paint: tacticId === "paint",
  });
}

export function isRecord(value: unknown): value is MatchState {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<MatchState>;
  return v.v === 1 && typeof v.scenarioId === "string" && Array.isArray(v.units);
}
