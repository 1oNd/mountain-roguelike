// World generation: a seeded mountain pass of nine connected regions (3 x 3),
// one quest per seed, one true clue, and gear placed before the danger it gates.
import { makeRng } from './random.js';

export const W = 66;            // 3 regions across, 22 tiles each
export const H = 27;            // 3 regions down, 9 tiles each
export const REGION_W = 22;
export const REGION_H = 9;

export const regionOf = (x, y) =>
  Math.floor(y / REGION_H) * 3 + Math.floor(x / REGION_W); // 0..8, shown as 1..9

const MIDDLE_NAMES = [
  'Pine Shelf', 'Wind Col', 'Frozen Tarn', 'Goat Meadow',
  'Ruined Watch', 'Crystal Mouth', 'Scree Slope',
];

// Gear: each piece is found in an early region and gates a named danger later.
export const GEAR = {
  crampons: { glyph: 'c', name: 'Crampons', gates: 'ice (~) no longer cuts or slips you' },
  cloak: { glyph: 'k', name: 'Storm Cloak', gates: 'the Wind Col cannot drain you' },
  pick: { glyph: 'p', name: 'Iron Pick', gates: 'breaks boulders (%) and golem armour' },
};

const FOE_KINDS = [
  { glyph: 'w', name: 'pass wolf', hp: 6, dmg: 2, note: 'lunges at adjacent prey' },
  { glyph: 'c', name: 'crag crow', hp: 4, dmg: 1, note: 'darts in, then flutters off' },
  { glyph: 'b', name: 'toll bandit', hp: 9, dmg: 3, note: 'hits hard, hates thrown stones' },
  { glyph: 's', name: 'snow serpent', hp: 7, dmg: 3, note: 'coils on ice, strikes from it' },
  { glyph: 'G', name: 'scree golem', hp: 14, dmg: 4, note: 'armoured: bare hands do 1, a pick does full' },
];

export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    goal: 'Take the Sun Relic (&) from Region 9, then return to the trailhead (>).',
  },
  curse: {
    title: 'Break the Summit Curse',
    goal: 'Stand by the cursed altar (!) in Region 9 and press X three times, then return to (>).',
  },
  beast: {
    title: 'Drive Out the Pass Beast',
    goal: 'Slay the Pass Beast (B) in Region 9, then return to the trailhead (>).',
  },
};

const idx = (x, y) => y * W + x;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export const isSolid = (tile) => tile === '#' || tile === 'T' || tile === 'o' || tile === '%';

/** Breadth-first reachability over non-solid tiles; used to keep the pass connected. */
export function reachable(tiles, from, to) {
  if (!inBounds(to.x, to.y) || isSolid(tiles[idx(to.x, to.y)])) return false;
  const seen = new Set([idx(from.x, from.y)]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.pop();
    if (cur.x === to.x && cur.y === to.y) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx; const ny = cur.y + dy;
      if (!inBounds(nx, ny) || seen.has(idx(nx, ny)) || isSolid(tiles[idx(nx, ny)])) continue;
      seen.add(idx(nx, ny));
      queue.push({ x: nx, y: ny });
    }
  }
  return false;
}

function regionCentre(r) {
  return { x: (r % 3) * REGION_W + 11, y: Math.floor(r / 3) * REGION_H + 4 };
}

/** A random open tile inside region r, away from the given points. */
function openTile(rng, tiles, r, avoid = []) {
  for (let tries = 0; tries < 300; tries += 1) {
    const x = (r % 3) * REGION_W + rng.int(2, REGION_W - 3);
    const y = Math.floor(r / 3) * REGION_H + rng.int(1, REGION_H - 2);
    if (tiles[idx(x, y)] !== '.') continue;
    if (avoid.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) < 4)) continue;
    return { x, y };
  }
  return regionCentre(r);
}

/**
 * Build the whole pass for a seed. Region 1 (top-left) holds the trailhead,
 * Region 9 (bottom-right) holds the quest; ridges between regions have passes (+).
 */
export function buildWorld(seed) {
  const rng = makeRng(seed);
  const tiles = new Array(W * H).fill('.');
  const names = ['Trailhead Pines', ...rng.shuffle(MIDDLE_NAMES), 'Summit Gate'];
  const windRegion = names.indexOf('Wind Col');

  // Outer rim and the ridges that divide the nine regions, each with two passes.
  for (let x = 0; x < W; x += 1) { tiles[idx(x, 0)] = '#'; tiles[idx(x, H - 1)] = '#'; }
  for (let y = 0; y < H; y += 1) { tiles[idx(0, y)] = '#'; tiles[idx(W - 1, y)] = '#'; }
  for (const rx of [REGION_W - 1, REGION_W * 2 - 1]) {
    for (let y = 1; y < H - 1; y += 1) tiles[idx(rx, y)] = '#';
    for (let band = 0; band < 3; band += 1) {
      for (let n = 0; n < 2; n += 1) {
        tiles[idx(rx, band * REGION_H + rng.int(2, REGION_H - 3))] = '+';
      }
    }
  }
  for (const ry of [REGION_H - 1, REGION_H * 2 - 1]) {
    for (let x = 1; x < W - 1; x += 1) if (tiles[idx(x, ry)] === '.') tiles[idx(x, ry)] = '#';
    for (let band = 0; band < 3; band += 1) {
      for (let n = 0; n < 2; n += 1) {
        tiles[idx(band * REGION_W + rng.int(3, REGION_W - 4), ry)] = '+';
      }
    }
  }

  // Theme dressing per region: pines low down, scree and ice up high.
  for (let r = 0; r < 9; r += 1) {
    const scatter = (glyph, count) => {
      for (let n = 0; n < count; n += 1) {
        const p = openTile(rng, tiles, r);
        tiles[idx(p.x, p.y)] = glyph;
      }
    };
    if (r < 3) scatter('T', rng.int(7, 11));
    else if (r < 6) { scatter('T', rng.int(2, 5)); scatter('o', rng.int(4, 7)); }
    else { scatter('o', rng.int(6, 10)); scatter('^', rng.int(3, 6)); }
    if (names[r] === 'Goat Meadow') scatter('*', rng.int(6, 9));   // bramble: 1 dmg a step
    if (names[r] === 'Frozen Tarn') scatter('~', rng.int(10, 14)); // ice before the summit
  }
  // The summit approach is an ice field: crampons, found earlier, gate it.
  for (let n = 0; n < 26; n += 1) {
    const p = openTile(rng, tiles, 8);
    tiles[idx(p.x, p.y)] = '~';
  }
  for (let n = 0; n < 12; n += 1) {
    const p = openTile(rng, tiles, 7);
    tiles[idx(p.x, p.y)] = '~';
  }
  // A boulder-choked shortcut in the middle: only the iron pick opens it.
  const boulder = openTile(rng, tiles, 4);
  tiles[idx(boulder.x, boulder.y)] = '%';
  tiles[idx(boulder.x + 1, boulder.y)] = '%';

  const start = { x: 3, y: 4 };
  const exit = { x: 2, y: 4 };
  tiles[idx(start.x, start.y)] = '.';
  tiles[idx(exit.x, exit.y)] = '>';

  // Exactly one quest per seed, always in Region 9, always beyond the ice.
  const questKind = rng.pick(['relic', 'curse', 'beast']);
  const questAt = { x: W - 6, y: H - 5 };
  for (let dy = -2; dy <= 2; dy += 1) {
    for (let dx = -2; dx <= 2; dx += 1) tiles[idx(questAt.x + dx, questAt.y + dy)] = '.';
  }
  if (questKind === 'relic') tiles[idx(questAt.x, questAt.y)] = '&';
  if (questKind === 'curse') tiles[idx(questAt.x, questAt.y)] = '!';

  // Gear before danger: cloak near the start, crampons mid-pass, pick before golems.
  const gearSpots = [
    { kind: 'cloak', region: rng.pick([1, 2]) },
    { kind: 'crampons', region: rng.pick([3, 4]) },
    { kind: 'pick', region: rng.pick([4, 5]) },
  ];
  const items = gearSpots.map(({ kind, region }) => ({
    kind, glyph: GEAR[kind].glyph, ...openTile(rng, tiles, region, [start]),
  }));
  // Consumables scattered for the tactical choices: stones to throw, herbs to eat.
  for (let n = 0; n < 7; n += 1) {
    items.push({ kind: 'stone', glyph: ':', ...openTile(rng, tiles, rng.int(0, 7)) });
  }
  for (let n = 0; n < 6; n += 1) {
    items.push({ kind: 'herb', glyph: 'v', ...openTile(rng, tiles, rng.int(0, 7)) });
  }

  // The true clue: carved on a stone in Region 2 or 3, it names real places.
  const clueRegion = rng.pick([1, 2]);
  const clueAt = openTile(rng, tiles, clueRegion, [start]);
  tiles[idx(clueAt.x, clueAt.y)] = '?';
  const cramponRegion = gearSpots[1].region + 1;
  const clue = {
    relic: `“The Sun Relic (&) rests in Region 9, ${names[8]}, past the ice. ` +
      `Crampons lie in Region ${cramponRegion}. Take it, then come home — the pass will not sit still.”`,
    curse: `“The cursed altar (!) stands in Region 9, ${names[8]}, past the ice. ` +
      `Crampons lie in Region ${cramponRegion}. Press X thrice beside it; shades will come.”`,
    beast: `“The Pass Beast (B) lairs in Region 9, ${names[8]}, past the ice. ` +
      `Crampons lie in Region ${cramponRegion}; an iron pick bites its hide, stones stagger it.”`,
  }[questKind];

  // Foes scale with altitude; none in the trailhead region.
  const foes = [];
  for (let r = 1; r < 9; r += 1) {
    const count = r === 8 ? 1 : rng.int(1, r < 5 ? 2 : 3);
    for (let n = 0; n < count; n += 1) {
      const kind = FOE_KINDS[Math.min(FOE_KINDS.length - 1, Math.floor(r / 2) + rng.int(0, 1))];
      foes.push({ ...kind, maxHp: kind.hp, ...openTile(rng, tiles, r, [questAt]), stunned: 0 });
    }
  }
  if (questKind === 'beast') {
    foes.push({
      glyph: 'B', name: 'the Pass Beast', hp: 16, maxHp: 16, dmg: 4,
      note: 'armoured hide: a pick or a stone bites, bare hands glance off',
      x: questAt.x, y: questAt.y, stunned: 0, boss: true,
    });
  }

  // Guarantee the route: clear dressing until every key place is reachable.
  const keys = [exit, clueAt, questAt, ...items.map(({ x, y }) => ({ x, y }))];
  for (let guard = 0; guard < 400; guard += 1) {
    const blocked = keys.find((p) => !reachable(tiles, start, p));
    if (!blocked) break;
    // Knock out a random solid tile near the blocked point until a path opens.
    const x = Math.max(1, Math.min(W - 2, blocked.x + rng.int(-6, 6)));
    const y = Math.max(1, Math.min(H - 2, blocked.y + rng.int(-4, 4)));
    if (tiles[idx(x, y)] === '#' || tiles[idx(x, y)] === 'T' || tiles[idx(x, y)] === 'o') {
      tiles[idx(x, y)] = '.';
    }
  }

  return {
    seed: String(seed), tiles, names, windRegion, start, exit,
    questKind, questAt, clue, clueAt, items, foes, rng,
  };
}
