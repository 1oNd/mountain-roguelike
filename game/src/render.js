// Rendering: the ASCII map plus side panels that name the seed, region, quest,
// true clue, gear and the tactical choice — legible at a glance, even shrunk.
import { GEAR, QUESTS, W, H, regionOf } from './world.js';
import { liveFoes, nearestFoe, outcomeReport } from './rules.js';

const TILE_CLASS = {
  '#': 'wall', T: 'tree', o: 'wall', '^': 'wall', '~': 'ice', '*': 'bramble',
  '+': 'door', '>': 'exit', '?': 'clue', '&': 'item', '!': 'altar', '%': 'rubble',
  '.': 'floor', ',': 'path',
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function mapHtml(state) {
  const { world, player } = state;
  const foeMap = new Map(liveFoes(state).map((f) => [`${f.x},${f.y}`, f]));
  const itemMap = new Map(world.items.map((it) => [`${it.x},${it.y}`, it]));
  const rows = [];
  for (let y = 0; y < H; y += 1) {
    let row = '';
    for (let x = 0; x < W; x += 1) {
      const seen = state.explored.has(y * W + x);
      const near = (x - player.x) ** 2 + (y - player.y) ** 2 <= 72;
      if (!seen) { row += ' '; continue; }
      let glyph; let cls;
      if (x === player.x && y === player.y) { glyph = '@'; cls = 'you'; }
      else if (near && foeMap.has(`${x},${y}`)) {
        const foe = foeMap.get(`${x},${y}`);
        glyph = foe.glyph;
        cls = foe.boss ? 'beast' : 'foe';
      } else if (itemMap.has(`${x},${y}`)) {
        glyph = itemMap.get(`${x},${y}`).glyph;
        cls = 'item';
      } else {
        glyph = world.tiles[y * W + x];
        cls = TILE_CLASS[glyph] ?? 'floor';
      }
      row += `<span class="${cls}${near ? '' : ' dim'}">${esc(glyph)}</span>`;
    }
    rows.push(row);
  }
  return rows.join('\n');
}

function dangerText(state) {
  const near = nearestFoe(state);
  if (state.phase === 'return') {
    return `RETURN JOURNEY — the pass changed: ${state.returnChanges.join('; ')}. ` +
      'Reach the trailhead (>) in Region 1.';
  }
  if (!near) {
    return 'No foe near. Explore: passes (+) join the nine regions; ' +
      'ice (~), bramble (*) and the Wind Col punish the ungeared.';
  }
  const { foe, d } = near;
  const incoming = foe.dmg + (state.phase === 'return' ? 1 : 0);
  return `${foe.name} (${foe.glyph}) ${d} step${d === 1 ? '' : 's'} away, ${foe.hp} HP, ` +
    `hits for ${incoming} — ${foe.note}. CHOOSE: bump to attack · F stone (staggers it) · ` +
    `G guard (halves ${incoming}) · E herb (+6, foe still acts) · retreat to break the chase.`;
}

export function render(state, els) {
  const { world, player } = state;
  const region = regionOf(player.x, player.y);
  els.map.innerHTML = mapHtml(state);
  els.seedline.innerHTML =
    `Seed <b>${esc(world.seed)}</b> · Region <b>${region + 1}/9 ${esc(world.names[region])}</b>` +
    ` · Turn <b>${state.turns}</b> · ${state.phase === 'return' ? '<b>RETURN</b>' : 'outbound'}`;
  els.questText.textContent =
    `${QUESTS[world.questKind].title} — ${QUESTS[world.questKind].goal}`;
  els.clueText.textContent = state.clueFound
    ? world.clue
    : 'Not found yet — seek the clue stone (?) in Region 2 or 3. It always tells the truth.';
  els.hpText.textContent =
    `HP ${player.hp}/${player.maxHp}${state.guarding ? ' · GUARDING' : ''} · ` +
    `${state.kills} foes slain · ${state.visited.size}/9 regions seen`;
  els.hpBar.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
  els.packText.textContent =
    `Pack: ${state.stones} stones (F) · ${state.herbs} herbs (E, +6 HP)`;
  const owned = [...state.gear].map((k) => `${GEAR[k].name} (${GEAR[k].glyph})`);
  const missing = Object.keys(GEAR).filter((k) => !state.gear.has(k))
    .map((k) => `${GEAR[k].name} (${GEAR[k].glyph}): ${GEAR[k].gates}`);
  els.gearText.textContent =
    `Carrying: ${owned.join(', ') || 'nothing yet'}.` +
    (missing.length ? ` Still out there — ${missing.join(' · ')}.` : ' Full kit: no danger is gated from you now.');
  els.dangerText.textContent = dangerText(state);
  const last = state.log.slice(-3);
  els.log.innerHTML = last.map((line, i) =>
    `<div class="${i < last.length - 1 ? 'old' : ''}">${esc(line)}</div>`).join('');

  if (state.phase === 'won' || state.phase === 'dead') {
    const report = outcomeReport(state);
    els.overlay.style.display = 'flex';
    els.overlayCard.innerHTML =
      `<h2>${report.won ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU'}</h2>` +
      report.lines.map((line) => `<p>${esc(line)}</p>`).join('') +
      '<p class="keys">Enter — retry this seed · R — a new seed, a new quest</p>';
  } else {
    els.overlay.style.display = 'none';
  }
}
