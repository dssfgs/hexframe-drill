import { Link } from "@tanstack/react-router";
import { BookOpen, CircleHelp, Minus, Plus, Settings, Undo2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Board } from "@/components/practice/Board";
import { TACTICS, UNITS, scenarioById, sideName, tacticDef, unitDef, type Side } from "@/game/catalog";
import { actorOf, attackNeed, phaseLabel, reachable, targetsFor, type Command, type UnitState } from "@/game/engine";
import { labelHex, type Hex } from "@/game/hex";
import { useHex, type Draft } from "@/game/store";

function same(a: Hex, b: Hex): boolean {
  return a.col === b.col && a.row === b.row;
}

export function Table() {
  const match = useHex((s) => s.match);
  const draft = useHex((s) => s.draft);
  const settings = useHex((s) => s.settings);
  const dialog = useHex((s) => s.dialog);
  const seat = useHex((s) => s.seat);
  const pendingIntent = useHex((s) => s.pendingIntent);
  const guideOpen = useHex((s) => s.guideOpen);
  const setDraft = useHex((s) => s.setDraft);
  const commit = useHex((s) => s.commit);
  const undo = useHex((s) => s.undo);
  const nudge = useHex((s) => s.nudge);
  const setDialog = useHex((s) => s.setDialog);
  const setSettings = useHex((s) => s.setSettings);
  const resetBoard = useHex((s) => s.resetBoard);
  const viewReset = useHex((s) => s.viewReset);
  const backHome = useHex((s) => s.backHome);
  const openSetup = useHex((s) => s.openSetup);
  const exportMatch = useHex((s) => s.exportMatch);
  const importMatch = useHex((s) => s.importMatch);
  const query = useHex((s) => s.query);
  const setQuery = useHex((s) => s.setQuery);
  const [infoKey, setInfoKey] = useState<string | null>(null);

  const actor = match ? actorOf(match) : null;
  const mine = useMemo(() => {
    if (!match || !actor || match.status !== "active") return false;
    if (match.mode === "solo" && actor.side !== "blue") return false;
    if (match.mode === "online" && (seat !== actor.side || pendingIntent)) return false;
    return true;
  }, [match, actor, seat, pendingIntent]);

  const spots = useMemo(() => {
    if (!match || !actor || draft.kind !== "move") return [];
    const def = unitDef(actor.defId);
    const leap = draft.tacticId === "leap" ? 1 : 0;
    return reachable(match, actor, def.move + leap + (draft.mode === "dash" ? 2 : 0));
  }, [match, actor, draft]);

  if (!match || !actor && match?.status === "active") {
    return (
      <div className="grid min-h-dvh place-items-center">
        <button type="button" className="hf-btn" onClick={() => backHome()}>
          返回主選單
        </button>
      </div>
    );
  }
  if (!match) return null;

  const scenario = scenarioById(match.scenarioId);
  const handSide: Side = match.mode === "local" ? (actor?.side ?? "blue") : match.mode === "online" && seat !== "spec" ? seat : "blue";
  const hand = match.hands[handSide];
  const shots: Hex[] = [];
  if (actor && draft.kind === "aim" && draft.weaponId) {
    for (const target of targetsFor(match, actor, actor, draft.weaponId, {
      calibrate: draft.tacticId === "calibrate",
      paint: draft.tacticId === "paint",
    })) {
      shots.push(target);
    }
  }
  if (actor && draft.kind === "move" && draft.dest && draft.mode === "advance") {
    const from = draft.dest;
    const ghost = { ...actor, col: from.col, row: from.row };
    for (const weapon of unitDef(actor.defId).weapons) {
      for (const target of targetsFor(match, ghost, from, weapon.id, {
        calibrate: draft.tacticId === "calibrate",
        paint: draft.tacticId === "paint",
      })) {
        if (!shots.some((hex) => same(hex, target))) shots.push(target);
      }
    }
  }

  const onHex = (hex: Hex) => {
    const unit = match.units.find((item) => !item.wreck && item.col === hex.col && item.row === hex.row);
    if (unit) setInfoKey(unit.key);
    if (!mine || !actor) return;
    if (draft.kind === "move" && spots.some((spot) => same(spot, hex))) {
      if (draft.mode === "dash") commit({ type: "dash", dest: hex, tacticId: draft.tacticId });
      else setDraft({ ...draft, dest: hex });
      return;
    }
    if (draft.kind === "aim" && draft.weaponId && actor) {
      const target = targetsFor(match, actor, actor, draft.weaponId, {
        calibrate: draft.tacticId === "calibrate",
        paint: draft.tacticId === "paint",
      }).find((item) => item.col === hex.col && item.row === hex.row);
      if (target) commit({ type: "fire", weaponId: draft.weaponId, target: target.key, tacticId: draft.tacticId });
    }
  };

  const play = (cmd: Command) => {
    if (!mine) return;
    commit(cmd);
  };

  const info = match.units.find((unit) => unit.key === infoKey) ?? actor;
  const infoDef = info ? unitDef(info.defId) : null;
  const waiting =
    match.status !== "active"
      ? "對局已結束"
      : !mine && match.mode === "solo"
        ? "赤律正在計算。"
        : !mine && match.mode === "online"
          ? pendingIntent
            ? "指令已送出。"
            : "等待對手行動。"
          : draft.kind === "move"
            ? draft.dest
              ? "可以射擊，或結束這一步移動。"
              : "點亮起的格子。"
            : draft.kind === "aim"
              ? "選武器，再點紅色範圍裡的敵機。"
              : actor
                ? `${unitDef(actor.defId).name} 可以前進、衝刺、射擊、防禦或呼叫支援。`
                : "";

  return (
    <div className="relative flex h-dvh flex-col bg-ink">
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-dim">{scenario.setLabel}</p>
          <strong className="block truncate">{scenario.name}</strong>
        </div>
        <Score side="red" value={match.scores.red} onNudge={(delta) => nudge("red", delta)} />
        <Score side="blue" value={match.scores.blue} onNudge={(delta) => nudge("blue", delta)} />
        <button type="button" className="hf-btn" onClick={() => resetBoard()}>
          全景
        </button>
        <button type="button" className="hf-btn" onClick={() => useHex.setState({ guideOpen: !guideOpen })}>
          燈標
        </button>
        <button type="button" className="hf-btn" aria-label="設定" onClick={() => setDialog("settings")}>
          <Settings className="size-4" />
        </button>
      </header>
      <div className="relative min-h-0 flex-1">
        <Board
          match={match}
          moves={draft.kind === "move" && !draft.dest ? spots : []}
          shots={shots}
          tilt={settings.tilt}
          resetSignal={viewReset}
          onHex={onHex}
        />
        {match.lastDice && settings.cinema ? (
          <div className="pointer-events-none absolute left-3 top-3 hf-card px-3 py-2">
            <p className="font-display text-3xl text-signal">{match.lastDice.face}</p>
            <p className="max-w-xs text-xs text-dim">{match.lastDice.line}</p>
          </div>
        ) : null}
      </div>
      <footer className="max-h-[46dvh] overflow-auto border-t border-line bg-panel">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2">
          <span className="font-display text-xs text-signal">{phaseLabel(match)}</span>
          <span className="text-sm">{actor ? `${sideName(actor.side)} · ${unitDef(actor.defId).name}` : "終局"}</span>
          <span className="ml-auto flex gap-2">
            <button type="button" className="hf-btn" onClick={() => setDialog("log")}>
              紀錄 {match.log.length}
            </button>
            <button type="button" className="hf-btn" onClick={() => setDialog("hp")}>
              雙方 HP
            </button>
            <button type="button" className="hf-btn" onClick={() => undo()}>
              <Undo2 className="size-4" /> 退回
            </button>
          </span>
        </div>
        <div className="flex gap-2 overflow-auto px-3 pb-2">
          {hand.map((id) => {
            const card = tacticDef(id);
            const on = draft.tacticId === id;
            return (
              <button
                key={id}
                type="button"
                className={`hf-btn shrink-0 ${on ? "hf-btn-primary" : ""}`}
                onClick={() => setDraft({ ...draft, tacticId: on ? undefined : id } as Draft)}
              >
                {card?.name}
              </button>
            );
          })}
          <span className="self-center text-xs text-dim">
            牌庫 {match.decks[handSide].length} · 棄 {match.discards[handSide].length}
          </span>
        </div>
        <div className="flex flex-wrap gap-2 px-3 pb-2">
          <button type="button" className="hf-btn" disabled={!mine} onClick={() => setDraft({ kind: "move", mode: "advance", tacticId: draft.tacticId })}>
            前進
          </button>
          <button type="button" className="hf-btn" disabled={!mine} onClick={() => setDraft({ kind: "move", mode: "dash", tacticId: draft.tacticId })}>
            衝刺
          </button>
          <button type="button" className="hf-btn" disabled={!mine} onClick={() => setDraft({ kind: "aim", mode: "advance", tacticId: draft.tacticId })}>
            射擊
          </button>
          <button type="button" className="hf-btn" disabled={!mine} onClick={() => play({ type: "brace", tacticId: draft.tacticId })}>
            防禦
          </button>
          <button type="button" className="hf-btn" disabled={!mine} onClick={() => play({ type: "support", tacticId: draft.tacticId })}>
            呼叫支援
          </button>
          <button type="button" className="hf-btn" disabled={!mine} onClick={() => play({ type: "pass", tacticId: draft.tacticId })}>
            跳過
          </button>
          {draft.kind !== "idle" ? (
            <button type="button" className="hf-btn" onClick={() => setDraft({ kind: "idle", mode: "advance" })}>
              取消
            </button>
          ) : null}
          {draft.kind === "move" && draft.dest && draft.mode === "advance" ? (
            <button type="button" className="hf-btn hf-btn-primary" onClick={() => play({ type: "advance", dest: draft.dest!, tacticId: draft.tacticId })}>
              結束移動
            </button>
          ) : null}
        </div>
        {draft.kind === "move" && !draft.dest ? (
          <div className="flex gap-2 overflow-auto px-3 pb-2">
            {spots.slice(0, 8).map((hex) => (
              <button key={labelHex(hex)} type="button" className="hf-btn shrink-0" onClick={() => onHex(hex)}>
                {labelHex(hex)}
              </button>
            ))}
          </div>
        ) : null}
        {draft.kind === "aim" && actor ? (
          <div className="flex flex-wrap gap-2 px-3 pb-2">
            {unitDef(actor.defId).weapons.map((weapon) => (
              <button
                key={weapon.id}
                type="button"
                className={`hf-btn ${draft.weaponId === weapon.id ? "hf-btn-primary" : ""}`}
                onClick={() => setDraft({ ...draft, weaponId: weapon.id })}
              >
                {weapon.name} {weapon.min}-{weapon.max}
              </button>
            ))}
            {draft.weaponId
              ? targetsFor(match, actor, actor, draft.weaponId, {
                  calibrate: draft.tacticId === "calibrate",
                  paint: draft.tacticId === "paint",
                }).map((target) => (
                  <button
                    key={target.key}
                    type="button"
                    className="hf-btn"
                    onClick={() => play({ type: "fire", weaponId: draft.weaponId!, target: target.key, tacticId: draft.tacticId })}
                  >
                    {unitDef(target.defId).name}
                    {attackNeed(match, actor, actor, draft.weaponId!, target, draft.tacticId) != null
                      ? ` · 需 ${attackNeed(match, actor, actor, draft.weaponId!, target, draft.tacticId)}`
                      : ""}
                  </button>
                ))
              : null}
          </div>
        ) : null}
        {draft.kind === "move" && draft.dest && actor && draft.mode === "advance" ? (
          <div className="flex flex-wrap gap-2 px-3 pb-2">
            {unitDef(actor.defId).weapons.flatMap((weapon) => {
              const ghost = { ...actor, col: draft.dest!.col, row: draft.dest!.row };
              return targetsFor(match, ghost, draft.dest!, weapon.id, {
                calibrate: draft.tacticId === "calibrate",
                paint: draft.tacticId === "paint",
              }).map((target) => (
                <button
                  key={`${weapon.id}-${target.key}`}
                  type="button"
                  className="hf-btn"
                  onClick={() =>
                    play({
                      type: "advance",
                      dest: draft.dest!,
                      tacticId: draft.tacticId,
                      attack: { weaponId: weapon.id, target: target.key },
                    })
                  }
                >
                  {weapon.name} → {unitDef(target.defId).name}
                </button>
              ));
            })}
          </div>
        ) : null}
        <div className="grid grid-cols-[4.5rem_1fr] gap-y-1 px-3 pb-3 text-xs">
          <span className="text-cinnabar">赤律</span>
          <Track units={match.units.filter((unit) => unit.side === "red")} />
          <span className="text-steel">蒼律</span>
          <Track units={match.units.filter((unit) => unit.side === "blue")} />
        </div>
      </footer>
      {info && infoDef ? (
        <aside className="border-t border-line bg-ink-2 px-3 py-2 text-sm">
          <button type="button" className="text-left" onClick={() => setInfoKey(info.key === infoKey ? null : info.key)}>
            <strong>
              {infoDef.code} {infoDef.name}
            </strong>
            <span className="ml-2 text-dim">
              HP {info.hp}/{infoDef.hp} · 甲 {infoDef.armor} · {info.wreck ? "擊破" : `時標 ${info.tick}`}
              {info.smoke ? " · 煙幕" : ""}
            </span>
          </button>
        </aside>
      ) : null}
      {guideOpen ? (
        <aside className="absolute right-3 top-28 z-20 w-72 hf-card p-3 text-sm">
          <strong>燈標</strong>
          <p className="mt-2 text-dim">{waiting || "先選一個行動。掩體與高地會提高被射中的門檻。高地和空洞擋住射線。"}</p>
          <p className="mt-2 text-dim">據點只在易主時得分。支援信標是地圖上的方塊，走到旁邊可以呼叫支援。</p>
        </aside>
      ) : null}
      {dialog ? (
        <div className="fixed inset-0 z-30 grid place-items-center bg-ink/80 p-4" role="dialog">
          <div className="hf-card max-h-[85dvh] w-full max-w-lg overflow-auto p-4">
            <div className="mb-3 flex items-center justify-between">
              <strong>
                {dialog === "settings"
                  ? "本機設定"
                  : dialog === "log"
                    ? "戰鬥紀錄"
                    : dialog === "hp"
                      ? "雙方機體"
                      : dialog === "library"
                        ? "卡牌資料"
                        : dialog === "help"
                          ? "操作說明"
                          : "演習結束"}
              </strong>
      <button type="button" className="hf-btn" aria-label="關閉" onClick={() => setDialog(null)}>
                {dialog === "victory" ? "留在棋盤" : <X className="size-4" />}
              </button>
            </div>
            {dialog === "log" ? (
              <ol className="space-y-1 text-sm">
                {match.log.map((line) => (
                  <li key={line.id} className={line.tone === "red" ? "text-cinnabar" : line.tone === "blue" ? "text-steel" : "text-dim"}>
                    {line.text}
                  </li>
                ))}
              </ol>
            ) : null}
            {dialog === "hp" ? (
              <ul className="space-y-2">
                {match.units.map((unit) => {
                  const def = unitDef(unit.defId);
                  return (
                    <li key={unit.key} className="text-sm">
                      <span className={unit.side === "blue" ? "text-steel" : "text-cinnabar"}>{sideName(unit.side)}</span> {def.name}{" "}
                      {unit.wreck ? "擊破" : `${unit.hp}/${def.hp}`}
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {dialog === "help" ? (
              <dl className="space-y-2 text-sm text-dim">
                <div>
                  <dt className="text-mist">棋盤</dt>
                  <dd>拖動空白處移動，滾輪縮放，全景回到整張圖。</dd>
                </div>
                <div>
                  <dt className="text-mist">時間軸</dt>
                  <dd>時標最低的機體行動。行動後時標增加，快的機會再動。</dd>
                </div>
                <div>
                  <dt className="text-mist">攻擊</dt>
                  <dd>擲一粒六面骰，大於或等於門檻即命中。擲 6 額外 +1 傷害。甲 2 以上會減少 1 點傷害。</dd>
                </div>
              </dl>
            ) : null}
            {dialog === "library" ? (
              <div>
                <input className="hf-input mb-3" value={query} placeholder="搜尋" onChange={(event) => setQuery(event.target.value)} />
                <ul className="space-y-2 text-sm">
                  {UNITS.filter((unit) => `${unit.name}${unit.code}`.includes(query.trim())).map((unit) => (
                    <li key={unit.id}>
                      <strong>
                        {unit.code} {unit.name}
                      </strong>
                      <p className="text-dim">{unit.blurb}</p>
                    </li>
                  ))}
                  {TACTICS.filter((card) => card.name.includes(query.trim()) || card.text.includes(query.trim())).map((card) => (
                    <li key={card.id}>
                      <strong>{card.name}</strong>
                      <p className="text-dim">{card.text}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {dialog === "settings" ? (
              <div className="flex flex-col gap-2">
                <button type="button" className="hf-btn" onClick={() => setSettings({ cinema: !settings.cinema })}>
                  戰鬥動畫 {settings.cinema ? "開" : "關"}
                </button>
                <button type="button" className="hf-btn" onClick={() => setSettings({ sound: !settings.sound })}>
                  音效 {settings.sound ? "開" : "關"}
                </button>
                <button type="button" className="hf-btn" onClick={() => setSettings({ tilt: !settings.tilt })}>
                  {settings.tilt ? "斜角 · 切換俯視" : "俯視 · 切換斜角"}
                </button>
                <button type="button" className="hf-btn" onClick={() => setSettings({ rewind: !settings.rewind })}>
                  悔棋 {settings.rewind ? "允許" : "關閉"}
                </button>
                <button type="button" className="hf-btn hf-btn-primary" onClick={() => openSetup(match.mode === "online" ? "local" : match.mode)}>
                  新對局
                </button>
                <button type="button" className="hf-btn" onClick={() => setDialog("library")}>
                  <BookOpen className="size-4" /> 查卡
                </button>
                <button type="button" className="hf-btn" onClick={() => setDialog("help")}>
                  <CircleHelp className="size-4" /> 說明
                </button>
                <button type="button" className="hf-btn" onClick={() => exportMatch()}>
                  匯出對局
                </button>
                <label className="hf-btn">
                  匯入存檔
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      void file.text().then((raw) => importMatch(raw));
                    }}
                  />
                </label>
                <Link to="/review" className="hf-btn">
                  覆盤
                </Link>
                <button type="button" className="hf-btn hf-btn-danger" onClick={() => backHome()}>
                  離開棋盤
                </button>
              </div>
            ) : null}
            {dialog === "victory" ? (
              <div>
                <p className="text-lg">{match.winNote}</p>
                <p className="mt-2 text-sm text-dim">
                  赤律 {match.scores.red} · 蒼律 {match.scores.blue}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="hf-btn hf-btn-primary" onClick={() => openSetup(match.mode === "online" ? "solo" : match.mode)}>
                    開始新對局
                  </button>
                  <Link to="/review" className="hf-btn">
                    看覆盤
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Score({ side, value, onNudge }: { side: Side; value: number; onNudge: (delta: number) => void }) {
  return (
    <div className={`flex items-center gap-1 text-sm ${side === "red" ? "text-cinnabar" : "text-steel"}`}>
      <span>{side === "red" ? "赤" : "蒼"}</span>
      <button type="button" className="hf-btn px-2" aria-label="減分" onClick={() => onNudge(-1)}>
        <Minus className="size-3" />
      </button>
      <strong className="w-6 text-center font-display text-lg text-mist">{value}</strong>
      <button type="button" className="hf-btn px-2" aria-label="加分" onClick={() => onNudge(1)}>
        <Plus className="size-3" />
      </button>
    </div>
  );
}

function Track({ units }: { units: UnitState[] }) {
  const ordered = [...units].sort((a, b) => a.tick - b.tick);
  return (
    <div className="flex gap-1 overflow-auto">
      {ordered.map((unit) => (
        <span key={unit.key} className={`hf-card shrink-0 px-2 py-1 ${unit.wreck ? "opacity-40" : ""}`}>
          {unitDef(unit.defId).name} · {unit.wreck ? "×" : unit.tick}
        </span>
      ))}
    </div>
  );
}
