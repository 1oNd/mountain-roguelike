// Entry point: read the seed (and screenshot scene) from the URL, build the pass,
// wire keyboard turns, and render after every action. No network, no libraries.
import { buildWorld } from './world.js';
import { newRun, move, wait, throwStone, eatHerb, toggleGuard, useAltar } from './rules.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') ?? String(Math.floor(Math.random() * 9000) + 1000);
const state = newRun(buildWorld(seed));
if (params.get('shot')) stageShot(params.get('shot'), state);

const els = {
  map: document.getElementById('map'),
  seedline: document.getElementById('seedline'),
  questText: document.getElementById('questText'),
  clueText: document.getElementById('clueText'),
  hpText: document.getElementById('hpText'),
  hpBar: document.getElementById('hpBar'),
  packText: document.getElementById('packText'),
  gearText: document.getElementById('gearText'),
  dangerText: document.getElementById('dangerText'),
  log: document.getElementById('log'),
  overlay: document.getElementById('overlay'),
  overlayCard: document.getElementById('overlayCard'),
};
const draw = () => render(state, els);
draw();

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};

document.addEventListener('keydown', (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (state.phase === 'won' || state.phase === 'dead') {
    if (key === 'Enter') location.search = `?seed=${encodeURIComponent(seed)}`;
    if (key === 'r') location.search = `?seed=${Math.floor(Math.random() * 9000) + 1000}`;
    return;
  }
  if (MOVES[key]) {
    event.preventDefault();
    move(state, MOVES[key][0], MOVES[key][1]);
  } else if (key === '.' || key === ' ') {
    event.preventDefault();
    wait(state);
  } else if (key === 'f') throwStone(state);
  else if (key === 'e') eatHerb(state);
  else if (key === 'g') toggleGuard(state);
  else if (key === 'x') useAltar(state);
  else return;
  draw();
});
