import { unitDef, type Side } from "@/game/catalog";
import { distance } from "@/game/hex";
import { actorOf, apply, attackNeed, other, reachable, targetsFor, type Command, type MatchState, type UnitState } from "@/game/engine";

function living(state: MatchState, side: Side): UnitState[] {
  return state.units.filter((u) => u.side === side && !u.wreck);
}

function score(state: MatchState, cmd: Command): number {
  const actor = actorOf(state);
  if (!actor) return -999;
  const me = actor.side;
  const foe = other(me);
  const preview = apply(state, cmd, { forcedRoll: 4 });
  if (!preview.ok) return -9999;
  const next = preview.state;
  let value = (next.scores[me] - state.scores[me]) * 10;
  value -= (next.scores[foe] - state.scores[foe]) * 10;
  const hp = (list: UnitState[]) => list.reduce((sum, u) => sum + u.hp, 0);
  value += (hp(living(next, me)) - hp(living(state, me))) * 1.2;
  value += (hp(living(state, foe)) - hp(living(next, foe))) * 1.6;
  const moved = next.units.find((u) => u.key === actor.key);
  if (moved && !moved.wreck) {
    const objs = Object.entries(next.control)
      .filter(([, owner]) => owner !== me)
      .map(([key]) => {
        const [col, row] = key.split(",").map(Number);
        return distance(moved, { col: col ?? 0, row: row ?? 0 });
      });
    if (objs.length) value += Math.max(0, 6 - Math.min(...objs)) * 0.7;
    const enemies = living(next, foe);
    if (enemies.length) {
      const near = Math.min(...enemies.map((e) => distance(moved, e)));
      value += Math.max(0, 5 - near) * (unitDef(actor.defId).weapons.some((w) => w.kind === "melee") ? 0.8 : 0.25);
    }
  }
  if (cmd.type === "pass") value -= 1.5;
  const attack =
    cmd.type === "fire" ? { weaponId: cmd.weaponId, target: cmd.target, from: actor } : cmd.type === "advance" && cmd.attack ? { weaponId: cmd.attack.weaponId, target: cmd.attack.target, from: cmd.dest } : null;
  if (attack) {
    const target = state.units.find((u) => u.key === attack.target);
    if (target) {
      const need = attackNeed(state, actor, attack.from, attack.weaponId, target, cmd.tacticId);
      if (need != null && need >= 5) {
        const weapon = unitDef(actor.defId).weapons.find((w) => w.id === attack.weaponId);
        value += (weapon?.power ?? 2) * 0.55;
      }
    }
  }
  if (state.ai === "veteran" && moved && !moved.wreck) {
    const low = living(next, foe).some((u) => u.hp <= unitDef(u.defId).hp / 2);
    if (low) value += 1.2;
  }
  return value;
}

export function chooseAi(state: MatchState): Command {
  const actor = actorOf(state);
  if (!actor) return { type: "pass" };
  const def = unitDef(actor.defId);
  const tactics = [undefined, ...state.hands[actor.side]];
  const cmds: Command[] = [{ type: "pass" }];
  for (const tacticId of tactics) {
    cmds.push({ type: "brace", tacticId });
    cmds.push({ type: "support", tacticId });
    for (const weapon of def.weapons) {
      for (const target of targetsFor(state, actor, actor, weapon.id, {
        calibrate: tacticId === "calibrate",
        paint: tacticId === "paint",
      })) {
        cmds.push({ type: "fire", weaponId: weapon.id, target: target.key, tacticId });
      }
    }
    const leap = tacticId === "leap" ? 1 : 0;
    const advanceSpots = reachable(state, actor, def.move + leap);
    const dashSpots = reachable(state, actor, def.move + 2 + leap);
    for (const dest of dashSpots) cmds.push({ type: "dash", dest, tacticId });
    for (const dest of advanceSpots) {
      cmds.push({ type: "advance", dest, tacticId });
      const ghost = { ...actor, col: dest.col, row: dest.row };
      for (const weapon of def.weapons) {
        for (const target of targetsFor(state, ghost, dest, weapon.id, {
          calibrate: tacticId === "calibrate",
          paint: tacticId === "paint",
        })) {
          cmds.push({
            type: "advance",
            dest,
            tacticId,
            attack: { weaponId: weapon.id, target: target.key },
          });
        }
      }
    }
  }
  const unique = new Map<string, Command>();
  for (const cmd of cmds) unique.set(JSON.stringify(cmd), cmd);
  const ranked = [...unique.values()]
    .map((cmd) => ({ cmd, value: score(state, cmd) }))
    .filter((row) => row.value > -9000)
    .sort((a, b) => b.value - a.value);
  if (!ranked.length) return { type: "pass" };
  if (state.ai === "rookie") {
    const pool = ranked.slice(0, Math.max(1, Math.ceil(ranked.length * 0.4)));
    return pool[state.rng % pool.length]?.cmd ?? { type: "pass" };
  }
  return ranked[0]?.cmd ?? { type: "pass" };
}
