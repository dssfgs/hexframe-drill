import { useEffect, useRef } from "react";
import { Launcher, Setup } from "@/components/practice/Launcher";
import { Table } from "@/components/practice/Table";
import type { Command, MatchState } from "@/game/engine";
import { runAiIfNeeded, useHex } from "@/game/store";
import type { P2PRoom } from "@/lib/multiplayer";

function peerId(): string {
  const key = "hexframe.peer";
  let id = sessionStorage.getItem(key) ?? "";
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id)) {
    id = `p${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(key, id);
  }
  return id;
}

function useOnline() {
  const onlineOn = useHex((s) => s.onlineOn);
  const roomCode = useHex((s) => s.roomCode);
  const roomRef = useRef<P2PRoom | null>(null);

  useEffect(() => {
    if (!onlineOn || !roomCode) return;
    let dead = false;
    const self = peerId();
    const pilot = useHex.getState().name;
    void import("@/lib/multiplayer").then(({ P2PRoom }) => {
      if (dead) return;
      const room = new P2PRoom({
        room: roomCode,
        selfId: self,
        name: pilot || "練習員",
        onConnected: () => {
          if (!dead) useHex.getState().setNet({ netStatus: "已連上訊號台。" });
        },
        onPeersChanged: (peers) => {
          if (dead) return;
          useHex.getState().setNet({
            peers: peers.map((peer) => ({ id: peer.id, name: peer.name, connectionState: peer.connectionState })),
          });
          const state = useHex.getState();
          if (state.seat === "blue" && state.match) room.send({ t: "snapshot", state: state.match });
        },
        onMessage: (_from, data) => {
          if (dead || !data || typeof data !== "object") return;
          const msg = data as { t?: string; state?: MatchState; cmd?: Command };
          const seat = useHex.getState().seat;
          if (msg.t === "snapshot" && msg.state && seat !== "blue") useHex.getState().adopt(msg.state);
          if (msg.t === "intent" && msg.cmd && seat === "blue") useHex.getState().commit(msg.cmd, { remote: true });
        },
      });
      roomRef.current = room;
      useHex.getState().setNet({
        sendIntent: (cmd) => room.send({ t: "intent", cmd }),
      });
      void room.join().catch(() => {
        if (!dead) useHex.getState().setNet({ netStatus: "訊號台暫時連不上，可改玩本機雙人。" });
      });
    });
    const pulse = window.setInterval(() => {
      const state = useHex.getState();
      if (state.seat === "blue" && state.match?.mode === "online") {
        roomRef.current?.send({ t: "snapshot", state: state.match });
      }
    }, 2000);
    return () => {
      dead = true;
      window.clearInterval(pulse);
      roomRef.current?.close();
      roomRef.current = null;
      useHex.getState().setNet({ sendIntent: null, peers: [] });
    };
  }, [onlineOn, roomCode]);
}

function useAi() {
  const token = useHex((s) => (s.match ? `${s.match.id}:${s.match.turnCount}:${s.match.status}:${s.match.mode}` : ""));
  useEffect(() => {
    if (!token.includes(":solo") && !token.endsWith(":solo")) {
      const mode = useHex.getState().match?.mode;
      if (mode !== "solo") return;
    }
    const mode = useHex.getState().match?.mode;
    if (mode !== "solo") return;
    const timer = window.setTimeout(() => runAiIfNeeded(), 700);
    return () => window.clearTimeout(timer);
  }, [token]);
}

export function PracticeApp() {
  const screen = useHex((s) => s.screen);
  const toast = useHex((s) => s.toast);
  const boot = useHex((s) => s.boot);
  useEffect(() => {
    boot();
  }, [boot]);
  useOnline();
  useAi();

  return (
    <>
      {screen === "table" ? <Table /> : screen === "launcher" ? <Launcher /> : <Setup />}
      {toast ? (
        <p className="fixed bottom-4 left-1/2 z-40 max-w-md -translate-x-1/2 hf-card px-4 py-2 text-sm" role="status">
          {toast}
        </p>
      ) : null}
    </>
  );
}
