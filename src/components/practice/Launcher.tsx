import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import {
  SCENARIOS,
  TACTICS,
  UNITS,
  aiLabel,
  scenarioById,
  sideName,
  unitDef,
  type AiLevel,
} from "@/game/catalog";
import { useHex } from "@/game/store";

function makeCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "HF";
  for (let i = 0; i < 4; i += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)] ?? "A";
  return code;
}

export function Launcher() {
  const consent = useHex((s) => s.consent);
  const setConsent = useHex((s) => s.setConsent);
  const openSetup = useHex((s) => s.openSetup);
  const openLobby = useHex((s) => s.openLobby);
  const resume = useHex((s) => s.resume);
  const roomCode = useHex((s) => s.roomCode);
  const name = useHex((s) => s.name);
  const setName = useHex((s) => s.setName);

  return (
    <div className="relative min-h-dvh">
      <img src="/art/launcher.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/85 to-ink/35" />
      <div className="relative z-10 mx-auto flex min-h-dvh max-w-6xl flex-col justify-between gap-4 px-4 py-4">
        <header className="flex items-end justify-between gap-3">
          <div>
            <p className="font-display text-xs tracking-widest text-signal">HEXFRAME</p>
            <h1 className="font-display text-3xl font-semibold text-mist sm:text-5xl">甲陣演習</h1>
            <p className="text-sm text-dim">六角時間軸練習器 · 原創測試版</p>
          </div>
          <p className="hidden text-right text-xs text-dim sm:block">
            蒼律對赤律
            <br />
            先到 8 VP
          </p>
        </header>

        <div>
          {roomCode ? (
            <p className="mb-2 text-sm text-signal">你被邀請加入房間 {roomCode}。同意後入座赤律。</p>
          ) : null}
          <label className="mb-3 flex items-start gap-3 text-xs text-mist sm:text-sm">
            <input
              type="checkbox"
              className="mt-1 size-4 shrink-0 accent-signal"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <span>我明白這是原創練習工具，不是任何商業機甲作品的官方內容，也不會拿去商用或侵權。</span>
          </label>
          <label className="mb-3 block text-xs text-dim" htmlFor="pilot">
            玩家名稱
            <input
              id="pilot"
              className="hf-input mt-1"
              maxLength={24}
              placeholder="可留空"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <div className="grid gap-2 sm:grid-cols-3">
            <button type="button" className="hf-card p-3 text-left disabled:opacity-40" disabled={!consent} onClick={() => openSetup("solo")}>
              <strong className="block">單人練習</strong>
              <small className="text-dim">你執蒼律，赤律由電腦下</small>
            </button>
            <button type="button" className="hf-card p-3 text-left disabled:opacity-40" disabled={!consent} onClick={() => openSetup("local")}>
              <strong className="block">雙人練習</strong>
              <small className="text-dim">同一部機，輪流操作</small>
            </button>
            <button
              type="button"
              className="hf-card p-3 text-left disabled:opacity-40"
              disabled={!consent}
              onClick={() => openLobby(roomCode || makeCode(), roomCode ? "red" : "blue")}
            >
              <strong className="block">{roomCode ? "加入房間" : "線上練習"}</strong>
              <small className="text-dim">{roomCode ? `房間 ${roomCode}` : "建立房間，邀請朋友"}</small>
            </button>
          </div>
          <nav className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="hf-btn" onClick={() => resume()}>
              繼續棋盤
            </button>
            <Link to="/review" className="hf-btn">
              覆盤指南
            </Link>
            <Link to="/screening" className="hf-btn">
              地圖與戰鬥試映
            </Link>
          </nav>
          <p className="mt-4 max-w-2xl text-xs text-dim">
            移動、射程與射線按格距、高地及阻擋計算。戰術卡由你打出，傷害由骰子結算。進度只留在這部瀏覽器。
          </p>
        </div>
      </div>
    </div>
  );
}

export function Setup() {
  const screen = useHex((s) => s.screen);
  const mode = useHex((s) => s.mode);
  const scenarioId = useHex((s) => s.scenarioId);
  const ai = useHex((s) => s.ai);
  const squads = useHex((s) => s.squads);
  const tactics = useHex((s) => s.tactics);
  const editing = useHex((s) => s.editing);
  const query = useHex((s) => s.query);
  const libraryKind = useHex((s) => s.libraryKind);
  const seat = useHex((s) => s.seat);
  const roomCode = useHex((s) => s.roomCode);
  const netStatus = useHex((s) => s.netStatus);
  const peers = useHex((s) => s.peers);
  const backHome = useHex((s) => s.backHome);
  const pickScenario = useHex((s) => s.pickScenario);
  const setAi = useHex((s) => s.setAi);
  const setEditing = useHex((s) => s.setEditing);
  const toggleUnit = useHex((s) => s.toggleUnit);
  const toggleTactic = useHex((s) => s.toggleTactic);
  const clearPicks = useHex((s) => s.clearPicks);
  const setQuery = useHex((s) => s.setQuery);
  const setLibraryKind = useHex((s) => s.setLibraryKind);
  const randomEnemy = useHex((s) => s.randomEnemy);
  const startMatch = useHex((s) => s.startMatch);
  const scenario = scenarioById(scenarioId);
  const guest = screen === "lobby" && seat === "red";
  const q = query.trim();
  const units = UNITS.filter((unit) => unit.side === editing && (!q || `${unit.name}${unit.code}${unit.role}`.includes(q)));

  return (
    <div className="min-h-dvh bg-ink text-mist">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-ink/95 px-4 py-3">
        <button type="button" className="hf-btn" onClick={() => backHome()}>
          <ChevronLeft className="size-4" aria-hidden /> 主選單
        </button>
        <strong className="font-display">{screen === "lobby" ? `房間 ${roomCode}` : "選擇劇本"}</strong>
        <span className="text-xs text-dim">{mode === "solo" ? "單人" : mode === "local" ? "雙人" : "線上"}</span>
      </header>
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-5 lg:grid-cols-[1.2fr_0.8fr]">
        <section>
          <h2 className="font-display text-2xl">地圖</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {SCENARIOS.map((map) => (
              <button
                key={map.id}
                type="button"
                onClick={() => pickScenario(map.id)}
                className={`hf-card overflow-hidden text-left ${map.id === scenarioId ? "border-signal" : ""}`}
              >
                <img src={map.image} alt="" className="h-28 w-full object-cover" />
                <span className="block px-3 py-2">
                  <small className="text-dim">{map.terrainLabel}</small>
                  <strong className="block">{map.name}</strong>
                  <small className="text-dim">{map.setLabel}</small>
                </span>
              </button>
            ))}
          </div>
          <article className="hf-card mt-3 p-4">
            <p className="font-display text-xs text-signal">{scenario.english}</p>
            <h3 className="text-xl">{scenario.name}</h3>
            <p className="mt-2 text-sm text-dim">{scenario.brief}</p>
            <p className="mt-2 text-sm">{scenario.goal}</p>
          </article>
          {mode === "solo" ? (
            <label className="mt-4 block text-sm">
              電腦難度
              <select
                className="hf-input mt-1"
                value={ai}
                onChange={(event) => setAi(event.target.value as AiLevel)}
              >
                {(["rookie", "standard", "veteran"] as const).map((level) => (
                  <option key={level} value={level}>
                    {aiLabel(level)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {screen === "lobby" ? (
            <p className="mt-4 text-sm text-dim">
              {netStatus || "等待訊號。"} 已直接連上 {peers.filter((peer) => peer.connectionState === "connected").length}{" "}
              人。把這個網址交給對手，對方執赤律。若訊號台連不上，回到主選單改玩雙人練習。
            </p>
          ) : null}
        </section>
        <section>
          <h2 className="font-display text-2xl">雙方小隊</h2>
          {guest ? (
            <p className="mt-3 text-sm text-dim">你是赤律。主持編成雙方小隊並按下開始後，棋盤會送到你這邊。</p>
          ) : (
            <>
              <div className="mt-3 flex flex-wrap gap-2">
                {(["blue", "red"] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    className={`hf-btn ${editing === side ? "hf-btn-primary" : ""}`}
                    onClick={() => setEditing(side)}
                  >
                    {sideName(side)} {squads[side].length}/3
                  </button>
                ))}
                {mode === "solo" ? (
                  <button type="button" className="hf-btn" onClick={() => randomEnemy()}>
                    隨機赤律
                  </button>
                ) : null}
              </div>
              <div className="mt-3 flex gap-2">
                <button type="button" className={`hf-btn ${libraryKind === "units" ? "hf-btn-primary" : ""}`} onClick={() => setLibraryKind("units")}>
                  機體
                </button>
                <button
                  type="button"
                  className={`hf-btn ${libraryKind === "tactics" ? "hf-btn-primary" : ""}`}
                  onClick={() => setLibraryKind("tactics")}
                >
                  戰術卡
                </button>
                <button type="button" className="hf-btn" onClick={() => clearPicks()}>
                  清空此分類
                </button>
              </div>
              <input
                className="hf-input mt-3"
                value={query}
                placeholder="搜尋名稱"
                onChange={(event) => setQuery(event.target.value)}
              />
              <div className="mt-3 grid gap-2">
                {libraryKind === "units"
                  ? units.map((unit) => {
                      const on = squads[editing].includes(unit.id);
                      return (
                        <button
                          key={unit.id}
                          type="button"
                          onClick={() => toggleUnit(unit.id)}
                          className={`hf-card p-3 text-left ${on ? "border-signal" : ""}`}
                        >
                          <strong>
                            {unit.code} {unit.name}
                          </strong>
                          <span className="ml-2 text-xs text-dim">{unit.role}</span>
                          <p className="text-sm text-dim">{unit.blurb}</p>
                          <p className="text-xs text-dim">
                            HP {unit.hp} · 甲 {unit.armor} · 移動 {unit.move} · 時標 {unit.speed} · {unit.vp} VP
                          </p>
                        </button>
                      );
                    })
                  : TACTICS.filter((card) => !q || card.name.includes(q) || card.text.includes(q)).map((card) => {
                      const selected = (tactics[editing] ?? []).includes(card.id);
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => toggleTactic(editing, card.id)}
                          className={`hf-card p-3 text-left ${selected ? "border-signal" : ""}`}
                        >
                          <strong>{card.name}</strong>
                          <p className="text-sm text-dim">{card.text}</p>
                        </button>
                      );
                    })}
              </div>
              <p className="mt-3 text-xs text-dim">
                蒼律：{squads.blue.map((id) => unitDef(id).name).join("、") || "未選"} · 赤律：
                {squads.red.map((id) => unitDef(id).name).join("、") || "未選"}
              </p>
            </>
          )}
          {guest ? null : (
            <button type="button" className="hf-btn hf-btn-primary mt-4 w-full" onClick={() => startMatch()}>
              確認設定並開始對局
            </button>
          )}
        </section>
      </main>
    </div>
  );
}
