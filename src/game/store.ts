import { create } from "zustand";
import { chooseAi } from "@/game/ai";
import { blip } from "@/game/audio";
import {
  DEFAULT_SQUADS,
  SCENARIOS,
  TACTICS,
  UNITS,
  scenarioById,
  unitDef,
  type AiLevel,
  type Mode,
  type Side,
} from "@/game/catalog";
import { adjustScore, apply, createMatch, isRecord, type Command, type MatchState } from "@/game/engine";

export type Screen = "launcher" | "setup" | "lobby" | "table";
export type DialogId = "settings" | "library" | "help" | "hp" | "victory" | "log" | null;

export interface Draft {
  kind: "idle" | "move" | "aim";
  mode: "advance" | "dash";
  tacticId?: string;
  dest?: { col: number; row: number };
  weaponId?: string;
}

export interface Settings {
  sound: boolean;
  cinema: boolean;
  tilt: boolean;
  rewind: boolean;
}

export interface Report {
  id: string;
  at: number;
  scenario: string;
  mode: Mode;
  scores: { red: number; blue: number };
  winner: "red" | "blue" | "draw";
  lines: string[];
}

interface Persist {
  v: 1;
  consent: boolean;
  name: string;
  settings: Settings;
  squads: Record<Side, string[]>;
  tactics: Record<Side, string[]>;
  scenarioId: string;
  ai: AiLevel;
  history: Report[];
}

const KEY = "hexframe.v1";

const DEFAULT_SETTINGS: Settings = { sound: true, cinema: true, tilt: true, rewind: true };

function emptyDraft(): Draft {
  return { kind: "idle", mode: "advance" };
}

function load(): Partial<Persist> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<Persist>;
    return parsed?.v === 1 ? parsed : {};
  } catch {
    return {};
  }
}

export interface HexStore {
  booted: boolean;
  screen: Screen;
  consent: boolean;
  name: string;
  settings: Settings;
  squads: Record<Side, string[]>;
  tactics: Record<Side, string[]>;
  scenarioId: string;
  ai: AiLevel;
  mode: Mode;
  history: Report[];
  match: MatchState | null;
  past: MatchState[];
  draft: Draft;
  dialog: DialogId;
  toast: string;
  guideOpen: boolean;
  editing: Side;
  query: string;
  libraryKind: "units" | "tactics";
  seat: Side | "spec";
  roomCode: string;
  onlineOn: boolean;
  netStatus: string;
  peers: { id: string; name: string; connectionState: string }[];
  pendingIntent: boolean;
  sendIntent: ((cmd: Command) => void) | null;
  viewReset: number;
  boot: () => void;
  setConsent: (value: boolean) => void;
  setName: (name: string) => void;
  setSettings: (patch: Partial<Settings>) => void;
  openSetup: (mode: Mode) => void;
  openLobby: (code: string, seat: Side) => void;
  backHome: () => void;
  pickScenario: (id: string) => void;
  setAi: (ai: AiLevel) => void;
  setEditing: (side: Side) => void;
  toggleUnit: (id: string) => void;
  toggleTactic: (side: Side, id: string) => void;
  clearPicks: () => void;
  setQuery: (query: string) => void;
  setLibraryKind: (kind: "units" | "tactics") => void;
  randomEnemy: () => void;
  startMatch: () => void;
  setDraft: (draft: Draft) => void;
  commit: (cmd: Command, opts?: { remote?: boolean }) => void;
  undo: () => void;
  nudge: (side: Side, delta: number) => void;
  setDialog: (dialog: DialogId) => void;
  toastMsg: (text: string) => void;
  resetBoard: () => void;
  adopt: (state: MatchState) => void;
  setNet: (patch: Partial<Pick<HexStore, "netStatus" | "peers" | "pendingIntent" | "sendIntent">>) => void;
  exportMatch: () => void;
  importMatch: (raw: string) => void;
  resume: () => void;
}

function persist(partial: Persist) {
  try {
    localStorage.setItem(KEY, JSON.stringify(partial));
  } catch {
    /* ignore quota */
  }
}

let toastTimer = 0;

export const useHex = create<HexStore>((set, get) => ({
  booted: false,
  screen: "launcher",
  consent: false,
  name: "",
  settings: DEFAULT_SETTINGS,
  squads: {
    blue: [...DEFAULT_SQUADS.blue],
    red: [...DEFAULT_SQUADS.red],
  },
  tactics: {
    blue: TACTICS.map((card) => card.id),
    red: TACTICS.map((card) => card.id),
  },
  scenarioId: "dunes",
  ai: "standard",
  mode: "solo",
  history: [],
  match: null,
  past: [],
  draft: emptyDraft(),
  dialog: null,
  toast: "",
  guideOpen: false,
  editing: "blue",
  query: "",
  libraryKind: "units",
  seat: "blue",
  roomCode: "",
  onlineOn: false,
  netStatus: "",
  peers: [],
  pendingIntent: false,
  sendIntent: null,
  viewReset: 0,
  boot: () => {
    if (get().booted) return;
    const saved = load();
    const room = typeof location !== "undefined" ? new URLSearchParams(location.search).get("room") : null;
    set({
      booted: true,
      consent: Boolean(saved.consent),
      name: saved.name ?? "",
      settings: { ...DEFAULT_SETTINGS, ...saved.settings },
      squads: saved.squads?.blue && saved.squads.red ? saved.squads : get().squads,
      tactics:
        saved.tactics?.blue && saved.tactics.red
          ? saved.tactics
          : { blue: TACTICS.map((card) => card.id), red: TACTICS.map((card) => card.id) },
      scenarioId: saved.scenarioId && SCENARIOS.some((s) => s.id === saved.scenarioId) ? saved.scenarioId : "dunes",
      ai: saved.ai ?? "standard",
      history: saved.history ?? [],
      screen: room ? (saved.consent ? "lobby" : "launcher") : "launcher",
      roomCode: room ?? "",
      seat: room ? "red" : "blue",
      onlineOn: Boolean(room),
      mode: room ? "online" : "solo",
      netStatus: room ? "正在加入房間…" : "",
    });
  },
  setConsent: (consent) => {
    set({ consent });
    snapshot(get());
  },
  setName: (name) => {
    set({ name: name.slice(0, 24) });
    snapshot(get());
  },
  setSettings: (patch) => {
    set({ settings: { ...get().settings, ...patch } });
    snapshot(get());
  },
  openSetup: (mode) => {
    if (!get().consent) {
      get().toastMsg("先勾選下方的使用同意。");
      return;
    }
    set({
      mode,
      screen: "setup",
      onlineOn: false,
      seat: "blue",
      draft: emptyDraft(),
      dialog: null,
    });
  },
  openLobby: (code, seat) => {
    if (!get().consent) {
      get().toastMsg("先勾選下方的使用同意。");
      return;
    }
    const roomCode = code.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32);
    set({
      mode: "online",
      screen: "lobby",
      onlineOn: true,
      roomCode,
      seat,
      netStatus: seat === "blue" ? "房間已建立，等待對手加入。" : "正在加入房間…",
      dialog: null,
    });
    if (typeof history !== "undefined") {
      const url = new URL(location.href);
      url.searchParams.set("room", roomCode);
      history.replaceState(null, "", url);
    }
  },
  backHome: () => set({ screen: "launcher", dialog: null, draft: emptyDraft() }),
  pickScenario: (scenarioId) => {
    set({ scenarioId });
    snapshot(get());
  },
  setAi: (ai) => {
    set({ ai });
    snapshot(get());
  },
  setEditing: (editing) => set({ editing }),
  toggleUnit: (id) => {
    const side = get().editing;
    const def = UNITS.find((u) => u.id === id);
    if (!def || def.side !== side) return;
    const current = get().squads[side];
    const has = current.includes(id);
    if (has) {
      set({ squads: { ...get().squads, [side]: current.filter((x) => x !== id) } });
    } else if (current.length >= 3) {
      get().toastMsg("每方最多 3 部機體。");
      return;
    } else {
      set({ squads: { ...get().squads, [side]: [...current, id] } });
    }
    snapshot(get());
  },
  toggleTactic: (side, id) => {
    const current = get().tactics[side];
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    set({ tactics: { ...get().tactics, [side]: next } });
    snapshot(get());
  },
  clearPicks: () => {
    const side = get().editing;
    if (get().libraryKind === "tactics") {
      set({ tactics: { ...get().tactics, [side]: [] } });
      get().toastMsg("已清空戰術卡。留空會在開局使用全部 6 張。");
    } else {
      set({ squads: { ...get().squads, [side]: [] } });
    }
    snapshot(get());
  },
  setQuery: (query) => set({ query }),
  setLibraryKind: (libraryKind) => set({ libraryKind }),
  randomEnemy: () => {
    const pool = UNITS.filter((u) => u.side === "red").map((u) => u.id);
    const picked: string[] = [];
    const bag = [...pool];
    while (picked.length < 3 && bag.length) {
      const i = Math.floor(Math.random() * bag.length);
      picked.push(bag.splice(i, 1)[0] ?? "cr01");
    }
    set({ squads: { ...get().squads, red: picked } });
    snapshot(get());
  },
  startMatch: () => {
    const s = get();
    if (s.squads.blue.length !== 3 || s.squads.red.length !== 3) {
      s.toastMsg("蒼律與赤律都要編成 3 部機體。");
      return;
    }
    try {
      const match = createMatch({
        scenarioId: s.scenarioId,
        mode: s.mode,
        ai: s.ai,
        blue: s.squads.blue,
        red: s.squads.red,
        blueTactics: s.tactics.blue,
        redTactics: s.tactics.red,
      });
      set({
        match,
        past: [],
        draft: emptyDraft(),
        screen: "table",
        dialog: null,
        pendingIntent: false,
      });
      blip("tick", s.settings.sound);
      snapshot(get());
    } catch (error) {
      s.toastMsg(error instanceof Error ? error.message : "無法展開棋盤");
    }
  },
  setDraft: (draft) => set({ draft }),
  commit: (cmd, opts) => {
    const s = get();
    const match = s.match;
    if (!match) return;
    if (match.mode === "online" && s.seat === "red" && !opts?.remote) {
      const preview = apply(match, cmd);
      if (!preview.ok) {
        s.toastMsg(preview.headline);
        return;
      }
      s.sendIntent?.(cmd);
      set({ pendingIntent: true, draft: emptyDraft(), toast: "指令已送出，等待主持棋盤確認。" });
      return;
    }
    if (match.mode === "online" && opts?.remote) {
      const living = [...match.units].filter((u) => !u.wreck).sort((a, b) => a.tick - b.tick || a.key.localeCompare(b.key));
      if (living[0]?.side !== "red") return;
    }
    const result = apply(match, cmd);
    if (!result.ok) {
      s.toastMsg(result.headline);
      return;
    }
    const next = {
      ...result.state,
      lastDice: result.dice ? { face: result.dice, line: result.headline } : result.state.lastDice,
    };
    const past = s.settings.rewind ? [...s.past, match].slice(-30) : s.past;
    const history = recordIfOver(s.history, next);
    set({ match: next, past, draft: emptyDraft(), history, pendingIntent: false, toast: result.headline });
    if (next.status !== "active") {
      set({ dialog: "victory" });
      blip("win", s.settings.sound);
    } else if (result.dice) blip(result.dice >= 4 ? "hit" : "miss", s.settings.sound);
    else blip("tick", s.settings.sound);
    snapshot(get());
  },
  undo: () => {
    const s = get();
    if (s.draft.kind !== "idle") {
      set({ draft: emptyDraft() });
      return;
    }
    if (!s.settings.rewind) {
      s.toastMsg("這局關閉了悔棋。可在設定裡重新打開。");
      return;
    }
    const prev = s.past[s.past.length - 1];
    if (!prev || !s.match) {
      s.toastMsg("沒有可退回的步驟。");
      return;
    }
    set({ match: prev, past: s.past.slice(0, -1), draft: emptyDraft(), dialog: s.dialog === "victory" ? null : s.dialog });
  },
  nudge: (side, delta) => {
    const match = get().match;
    if (!match) return;
    const next = adjustScore(match, side, delta);
    const history = recordIfOver(get().history, next);
    set({
      match: next,
      past: [...get().past, match].slice(-30),
      history,
      dialog: next.status !== "active" ? "victory" : get().dialog,
    });
    snapshot(get());
  },
  setDialog: (dialog) => set({ dialog }),
  toastMsg: (text) => {
    set({ toast: text });
    if (typeof window !== "undefined") {
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => set({ toast: "" }), 2800);
    }
  },
  resetBoard: () => set({ viewReset: get().viewReset + 1 }),
  adopt: (state) => {
    if (!isRecord(state)) return;
    const cur = get().match;
    if (cur && JSON.stringify(cur) === JSON.stringify(state)) return;
    const history = recordIfOver(get().history, state);
    set({
      match: state,
      screen: "table",
      draft: emptyDraft(),
      pendingIntent: false,
      history,
      dialog: state.status !== "active" ? "victory" : get().dialog === "victory" ? null : get().dialog,
      mode: "online",
    });
    snapshot(get());
  },
  setNet: (patch) => set(patch),
  exportMatch: () => {
    const match = get().match;
    if (!match) return;
    const blob = new Blob([JSON.stringify(match, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${match.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },
  importMatch: (raw) => {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!isRecord(parsed) || !SCENARIOS.some((sc) => sc.id === parsed.scenarioId)) {
        get().toastMsg("這不是甲陣演習的對局檔。");
        return;
      }
      set({ match: parsed, past: [], screen: "table", draft: emptyDraft(), dialog: null, mode: parsed.mode });
    } catch {
      get().toastMsg("讀不到這份 JSON。");
    }
  },
  resume: () => {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(`${KEY}.resume`);
    if (!raw) {
      get().toastMsg("這個瀏覽器沒有未完成的棋盤。");
      return;
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!isRecord(parsed)) throw new Error("bad");
      set({ match: parsed, past: [], screen: "table", draft: emptyDraft(), dialog: null, mode: parsed.mode });
    } catch {
      get().toastMsg("存檔已損壞。");
    }
  },
}));

function snapshot(state: Pick<HexStore, "consent" | "name" | "settings" | "squads" | "tactics" | "scenarioId" | "ai" | "history" | "match">) {
  const data: Persist = {
    v: 1,
    consent: state.consent,
    name: state.name,
    settings: state.settings,
    squads: state.squads,
    tactics: state.tactics,
    scenarioId: state.scenarioId,
    ai: state.ai,
    history: state.history.slice(0, 20),
  };
  persist(data);
  try {
    if (state.match && state.match.status === "active") localStorage.setItem(`${KEY}.resume`, JSON.stringify(state.match));
    else localStorage.removeItem(`${KEY}.resume`);
  } catch {
    /* ignore */
  }
}

function recordIfOver(history: Report[], match: MatchState): Report[] {
  if (match.status === "active") return history;
  const id = `${match.id}:${match.turnCount}:${match.status}`;
  if (history.some((item) => item.id === id)) return history;
  const sc = scenarioById(match.scenarioId);
  const report: Report = {
    id,
    at: Date.now(),
    scenario: sc.name,
    mode: match.mode,
    scores: { ...match.scores },
    winner: match.status,
    lines: match.log.slice(-12).map((line) => line.text),
  };
  return [report, ...history].slice(0, 20);
}

export function runAiIfNeeded() {
  const s = useHex.getState();
  const match = s.match;
  if (!match || match.mode !== "solo" || match.status !== "active") return;
  const actor = match.units.filter((u) => !u.wreck).sort((a, b) => a.tick - b.tick || a.key.localeCompare(b.key))[0];
  if (!actor || actor.side !== "red") return;
  const cmd = chooseAi(match);
  if (!apply(match, cmd).ok) s.commit({ type: "pass" });
  else s.commit(cmd);
}

export function squadReadyLabel(): string {
  const s = useHex.getState();
  const blue = s.squads.blue.map((id) => unitDef(id).name).join("、");
  const red = s.squads.red.map((id) => unitDef(id).name).join("、");
  return `蒼律 ${blue || "未滿"} · 赤律 ${red || "未滿"}`;
}

export function tacticsOf(side: Side): string[] {
  return useHex.getState().tactics[side];
}

export const LIBRARY_UNITS = UNITS;
export const LIBRARY_TACTICS = TACTICS;
