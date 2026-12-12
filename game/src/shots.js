// Screenshot scenes (?shot=start|play|return|end): each stages a real run state —
// gear carried, clue read, foes placed by the generator — so the frame is the
// game's own render of a moment a player genuinely reaches.
import { W, H, isSolid, regionOf } from './world.js';
import { changeThePass, reveal, say } from './rules.js';

function exploreAll(state) {
  for (let i = 0; i < W * H; i += 1) state.explored.add(i);
}

function placeNearFoe(state, region) {
  const { world, player } = state;
  const foe = world.foes.find((f) => f.hp > 0 && regionOf(f.x, f.y) === region)
    ?? world.foes.find((f) => f.hp > 0 && !f.boss);
  if (!foe) return;
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, 0], [1, 0]]) {
    const x = foe.x + dx; const y = foe.y + dy;
    if (x > 0 && y > 0 && x < W - 1 && y < H - 1 && !isSolid(world.tiles[y * W + x])) {
      player.x = x; player.y = y;
      return;
    }
  }
}

/** Gear the staged run carries is no longer lying on the ground. */
function takeGear(state, kinds) {
  for (const kind of kinds) state.gear.add(kind);
  state.world.items = state.world.items.filter((it) => !kinds.includes(it.kind));
}

export function stageShot(name, state) {
  const { world, player } = state;
  if (name === 'start') return; // the fresh trailhead, quest panel up
  state.clueFound = true;
  exploreAll(state);
  if (name === 'play') {
    takeGear(state, ['cloak', 'crampons']);
    state.stones = 3;
    state.herbs = 2;
    player.hp = 17;
    state.turns = 64;
    state.kills = 2;
    state.visited = new Set([0, 1, 2, 3, 4]);
    placeNearFoe(state, 4);
    say(state, 'Clue stone: ' + world.clue);
    say(state, 'Gear found: Crampons — ice (~) no longer cuts or slips you.');
    say(state, 'A foe blocks the pass. Bump, stone, guard, herb — or retreat?');
  } else if (name === 'return') {
    takeGear(state, ['cloak', 'crampons', 'pick']);
    const questTile = world.questAt.y * W + world.questAt.x;
    if (world.tiles[questTile] === '&') world.tiles[questTile] = '.'; // relic already taken
    player.hp = 14;
    state.turns = 151;
    state.kills = 5;
    state.visited = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    player.x = world.questAt.x - 6;
    player.y = world.questAt.y;
    if (isSolid(world.tiles[player.y * W + player.x])) { player.x = 33; player.y = 13; }
    state.phase = 'return';
    changeThePass(state);
    say(state, 'Objective done! Now return to the trailhead (>) in Region 1.');
  } else if (name === 'end') {
    takeGear(state, ['cloak', 'crampons']);
    state.turns = 143;
    state.kills = 5;
    state.visited = new Set([0, 1, 2, 3, 4, 5, 7, 8]);
    player.x = world.questAt.x - 2;
    player.y = world.questAt.y;
    player.hp = 0;
    state.phase = 'dead';
    state.outcome = {
      won: false,
      cause: world.questKind === 'beast'
        ? 'slain by the Pass Beast in Region 9'
        : 'slain on the summit ice in Region 9, quest unfinished',
    };
    say(state, `You fall: ${state.outcome.cause}. The mountain keeps the pass.`);
  }
  reveal(state);
}
