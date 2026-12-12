// Turn rules: keyboard moves, bump combat with real choices (guard, stone, herb,
// retreat), gear gating hazards, the changed return journey, and death's report.
import { GEAR, QUESTS, W, H, isSolid, reachable, regionOf } from './world.js';

const idx = (x, y) => y * W + x;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function newRun(world) {
  const state = {
    world,
    player: { x: world.start.x, y: world.start.y, hp: 24, maxHp: 24 },
    gear: new Set(),
    stones: 2,
    herbs: 1,
    guarding: false,
    turns: 0,
    waits: 0,
    kills: 0,
    phase: 'out',            // out -> return -> won | dead
    clueFound: false,
    altarPresses: 0,
    visited: new Set([0]),
    explored: new Set(),
    log: [],
    outcome: null,
    returnChanges: [],
  };
  say(state, `The mountain calls. Quest: ${QUESTS[world.questKind].title}. ` +
    'Find the clue stone (?) — it never lies.');
  reveal(state);
  return state;
}

export function say(state, text) {
  state.log.push(text);
  if (state.log.length > 30) state.log.shift();
}

/** Field of view: radius 8, remembered once seen (drawn dim). */
export function reveal(state) {
  const { x, y } = state.player;
  for (let dy = -8; dy <= 8; dy += 1) {
    for (let dx = -8; dx <= 8; dx += 1) {
      if (dx * dx + dy * dy > 72) continue;
      const nx = x + dx; const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H) state.explored.add(idx(nx, ny));
    }
  }
  state.visited.add(regionOf(x, y));
}

const foeAt = (state, x, y) => state.world.foes.find((f) => f.hp > 0 && f.x === x && f.y === y);
export const liveFoes = (state) => state.world.foes.filter((f) => f.hp > 0);

/** The nearest foe that matters right now, for the encounter panel. */
export function nearestFoe(state) {
  const near = liveFoes(state)
    .map((foe) => ({ foe, d: dist(foe, state.player) }))
    .filter(({ d }) => d <= 6)
    .sort((a, b) => a.d - b.d);
  return near.length ? near[0] : null;
}

function hurt(state, amount, cause) {
  state.player.hp -= amount;
  if (state.player.hp <= 0 && state.phase !== 'dead') {
    state.player.hp = 0;
    state.phase = 'dead';
    state.outcome = { won: false, cause };
    say(state, `You fall: ${cause}. The mountain keeps the pass.`);
  }
}

function completeObjective(state) {
  if (state.phase !== 'out') return;
  state.phase = 'return';
  changeThePass(state);
  say(state, 'Objective done! Now return to the trailhead (>) in Region 1.');
}

/**
 * Backtracking shows the pass changed: an avalanche seals a pass, meltwater floods
 * low ground, fresh foes den in regions you cleared, and the wind rises everywhere.
 * Every change is checked so a route home always survives.
 */
export function changeThePass(state) {
  const { world } = state;
  const changes = [];
  const doors = [];
  for (let y = 1; y < H - 1; y += 1) {
    for (let x = 1; x < W - 1; x += 1) {
      if (world.tiles[idx(x, y)] === '+') doors.push({ x, y });
    }
  }
  for (const door of world.rng.shuffle(doors)) {
    if (dist(door, state.player) < 5) continue;
    world.tiles[idx(door.x, door.y)] = '%';
    if (reachable(world.tiles, state.player, world.exit)) {
      changes.push(`avalanche rubble (%) seals a pass in Region ${regionOf(door.x, door.y) + 1}`);
      break;
    }
    world.tiles[idx(door.x, door.y)] = '+';
  }
  let flooded = 0;
  for (let tries = 0; tries < 200 && flooded < 14; tries += 1) {
    const x = world.rng.int(2, W - 3);
    const y = world.rng.int(10, H - 3);
    if (world.tiles[idx(x, y)] !== '.' || dist({ x, y }, state.player) < 4) continue;
    world.tiles[idx(x, y)] = '~';
    if (reachable(world.tiles, state.player, world.exit)) flooded += 1;
    else world.tiles[idx(x, y)] = '.';
  }
  if (flooded) changes.push(`meltwater floods ${flooded} low tiles with ice-water (~)`);
  const dens = [2, 4, 5].filter((r) => state.visited.has(r));
  for (const r of dens) {
    world.foes.push({
      glyph: 'w', name: 'return-journey wolf', hp: 7, maxHp: 7, dmg: 3,
      note: 'denned in a region you already cleared',
      x: (r % 3) * 22 + world.rng.int(4, 17),
      y: Math.floor(r / 3) * 9 + world.rng.int(2, 6),
      stunned: 0,
    });
  }
  if (dens.length) changes.push(`new wolves den in cleared Regions ${dens.map((r) => r + 1).join(', ')}`);
  changes.push('the wind rises over the whole pass');
  state.returnChanges = changes;
  say(state, `The pass has changed: ${changes.join('; ')}.`);
}

function pickup(state) {
  const { world, player } = state;
  const at = world.items.findIndex((it) => it.x === player.x && it.y === player.y);
  if (at === -1) return;
  const [item] = world.items.splice(at, 1);
  if (item.kind === 'stone') { state.stones += 1; say(state, 'Picked up a throwing stone (:). Press F to throw.'); }
  else if (item.kind === 'herb') { state.herbs += 1; say(state, 'Picked up a bitter herb (v). Press E to eat (+6 HP).'); }
  else {
    state.gear.add(item.kind);
    say(state, `Gear found: ${GEAR[item.kind].name} — ${GEAR[item.kind].gates}.`);
  }
}

function hazard(state) {
  const { world, player } = state;
  const tile = world.tiles[idx(player.x, player.y)];
  if (tile === '~' && !state.gear.has('crampons')) {
    say(state, 'Ice (~) without crampons: it cuts and slips you for 2. Find crampons first!');
    hurt(state, 2, 'bled out on summit ice without crampons');
  } else if (tile === '*') {
    say(state, 'Bramble (*) tears at you for 1.');
    hurt(state, 1, 'torn down by bramble');
  }
  if (regionOf(player.x, player.y) === world.windRegion && !state.gear.has('cloak')
      && state.turns % 3 === 0) {
    say(state, 'The Wind Col drains you for 1 — a storm cloak would stop this.');
    hurt(state, 1, 'drained by the Wind Col without a storm cloak');
  }
  if (state.phase === 'return' && !state.gear.has('cloak') && state.turns % 6 === 0) {
    say(state, 'The risen wind bites for 1 on the way home.');
    hurt(state, 1, 'worn down by the risen wind on the return');
  }
}

function foeTurn(state) {
  const { world, player } = state;
  for (const foe of liveFoes(state)) {
    if (state.phase === 'dead') return;
    if (foe.stunned > 0) { foe.stunned -= 1; continue; }
    const d = dist(foe, player);
    if (d === 1) {
      let dmg = foe.dmg + (state.phase === 'return' ? 1 : 0);
      if (state.guarding) dmg = Math.max(1, Math.floor(dmg / 2));
      say(state, `The ${foe.name} hits you for ${dmg}${state.guarding ? ' (guard halved it)' : ''}.`);
      hurt(state, dmg, `slain by ${foe.name} in Region ${regionOf(player.x, player.y) + 1}`);
    } else if (d <= 6 && regionOf(foe.x, foe.y) === regionOf(player.x, player.y)) {
      // Step toward the player if the way is open; terrain is a real defence.
      const steps = [[Math.sign(player.x - foe.x), 0], [0, Math.sign(player.y - foe.y)]]
        .filter(([dx, dy]) => dx || dy);
      for (const [dx, dy] of steps) {
        const nx = foe.x + dx; const ny = foe.y + dy;
        if (!isSolid(world.tiles[idx(nx, ny)]) && !foeAt(state, nx, ny)
            && !(nx === player.x && ny === player.y)) {
          foe.x = nx; foe.y = ny;
          break;
        }
      }
    }
  }
}

function endTurn(state) {
  if (state.phase === 'won' || state.phase === 'dead') return;
  state.turns += 1;
  pickup(state);
  hazard(state);
  if (state.phase !== 'dead') foeTurn(state);
  reveal(state);
  const { world, player } = state;
  if (player.x === world.exit.x && player.y === world.exit.y) {
    if (state.phase === 'return') {
      state.phase = 'won';
      state.outcome = { won: true, cause: 'came home over the changed pass' };
      say(state, 'You reach the trailhead. The mountain lets you go — this time.');
    } else {
      say(state, 'The trailhead (>). Not yet: the quest is unfinished.');
    }
  }
}

/** One keyboard turn of movement, or a bump-attack / boulder-break. */
export function move(state, dx, dy) {
  if (state.phase === 'won' || state.phase === 'dead') return;
  const { world, player } = state;
  const nx = player.x + dx; const ny = player.y + dy;
  const tile = world.tiles[idx(nx, ny)];
  const foe = foeAt(state, nx, ny);
  if (foe) {
    const armoured = foe.glyph === 'G' || foe.boss;
    let dmg = world.rng.int(2, 4) + (state.gear.has('pick') ? 2 : 0) - (state.guarding ? 1 : 0);
    if (armoured && !state.gear.has('pick')) dmg = 1;
    foe.hp -= Math.max(1, dmg);
    if (foe.hp <= 0) {
      state.kills += 1;
      say(state, `You slay the ${foe.name}.`);
      if (foe.boss) completeObjective(state);
    } else {
      say(state, `You hit the ${foe.name} for ${Math.max(1, dmg)} (it has ${foe.hp} HP left).`);
    }
    endTurn(state);
    return;
  }
  if (tile === '%' && state.gear.has('pick')) {
    world.tiles[idx(nx, ny)] = '.';
    say(state, 'Your iron pick breaks the boulder (%) open.');
    endTurn(state);
    return;
  }
  if (isSolid(tile)) {
    say(state, tile === '%'
      ? 'A boulder (%) blocks you — an iron pick would break it.'
      : 'Rock and pine block that way.');
    return; // bumping scenery is free; only real turns advance the world
  }
  player.x = nx; player.y = ny;
  if (tile === '?' && !state.clueFound) {
    state.clueFound = true;
    say(state, `Clue stone: ${world.clue}`);
  }
  if (tile === '&') {
    world.tiles[idx(nx, ny)] = '.';
    say(state, 'You take the Sun Relic (&). It is warm as a held coal.');
    completeObjective(state);
  }
  endTurn(state);
}

/** Wait a turn: mend 1 HP every third wait while no foe is adjacent. */
export function wait(state) {
  if (state.phase === 'won' || state.phase === 'dead') return;
  state.waits += 1;
  const adjacent = liveFoes(state).some((f) => dist(f, state.player) === 1);
  if (!adjacent && state.waits % 3 === 0 && state.player.hp < state.player.maxHp) {
    state.player.hp += 1;
    say(state, 'You rest a moment and mend 1 HP.');
  } else {
    say(state, adjacent ? 'You hold still — a foe is right beside you!' : 'You wait, listening to the wind.');
  }
  endTurn(state);
}

/** Throw a stone at the nearest foe within 5: 2 damage and it loses its next turn. */
export function throwStone(state) {
  if (state.phase === 'won' || state.phase === 'dead') return;
  const near = nearestFoe(state);
  if (!near || near.d > 5) { say(state, 'No foe within stone range (5).'); return; }
  if (state.stones <= 0) { say(state, 'No stones left — look for (:) on the ground.'); return; }
  state.stones -= 1;
  const foe = near.foe;
  foe.hp -= 2;
  foe.stunned = 1;
  if (foe.hp <= 0) {
    state.kills += 1;
    say(state, `Your stone fells the ${foe.name}.`);
    if (foe.boss) completeObjective(state);
  } else {
    say(state, `Your stone staggers the ${foe.name} (2 dmg, it loses a turn).`);
  }
  endTurn(state);
}

export function eatHerb(state) {
  if (state.phase === 'won' || state.phase === 'dead') return;
  if (state.herbs <= 0) { say(state, 'No herbs left — look for (v) on the ground.'); return; }
  if (state.player.hp >= state.player.maxHp) { say(state, 'You are unhurt; save the herb.'); return; }
  state.herbs -= 1;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 6);
  say(state, 'You eat a bitter herb (+6 HP). The foe still gets its turn!');
  endTurn(state);
}

export function toggleGuard(state) {
  if (state.phase === 'won' || state.phase === 'dead') return;
  state.guarding = !state.guarding;
  say(state, state.guarding
    ? 'Guard stance: incoming damage halved, your hits do 1 less.'
    : 'Guard dropped: full damage both ways.');
  endTurn(state);
}

/** Press X beside the cursed altar; three presses break the curse, shades answer. */
export function useAltar(state) {
  if (state.phase === 'won' || state.phase === 'dead') return;
  const { world, player } = state;
  if (world.questKind !== 'curse' || dist(player, world.questAt) > 1) {
    say(state, 'Nothing here answers to X. (The cursed altar (!) is in Region 9.)');
    return;
  }
  state.altarPresses += 1;
  say(state, `You speak the old word (${state.altarPresses}/3). The altar cracks and sighs.`);
  if (state.altarPresses >= 3) {
    world.tiles[idx(world.questAt.x, world.questAt.y)] = '.';
    say(state, 'The curse breaks like ice on a tarn!');
    completeObjective(state);
  } else {
    world.foes.push({
      glyph: 'h', name: 'curse shade', hp: 5, maxHp: 5, dmg: 2,
      note: 'called by the altar each time you press X',
      x: world.questAt.x + (state.altarPresses === 1 ? -3 : 3), y: world.questAt.y,
      stunned: 0,
    });
    say(state, 'A curse shade (h) peels off the altar!');
  }
  endTurn(state);
}

/** The run's report, shown on death or victory. */
export function outcomeReport(state) {
  const { world } = state;
  const gear = [...state.gear].map((k) => GEAR[k].name).join(', ') || 'none';
  return {
    won: state.outcome?.won ?? false,
    cause: state.outcome?.cause ?? 'the run is still going',
    lines: [
      `Seed ${world.seed} · Quest: ${QUESTS[world.questKind].title}`,
      `Outcome: ${state.outcome?.cause ?? 'unfinished'}`,
      `${state.turns} turns · ${state.visited.size}/9 regions seen · ${state.kills} foes slain`,
      `Gear carried: ${gear} · Clue ${state.clueFound ? 'found and true' : 'never found'}`,
    ],
  };
}
