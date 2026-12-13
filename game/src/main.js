// Lantern Maze — game state, input, movement and scoring.
// You are the keeper of a night garden. Each level is a fresh stone maze:
// gather moon-moths to unseal the moon gate (the way out), keep your
// lantern oil topped up, and watch the map fill in as you explore.
// Every run is timed and every step counted; par earns up to 3 stars.

import { makeRng, generateMaze, solvePath, distanceField, farthestCell, neighbours } from './maze.js';
import { drawGame, buttonRects, cellCenter, mazeOrigin, LAYOUT, LEVEL_NAMES } from './render.js';
import { LanternAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new LanternAudio();
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot'); // start | play | deep | end (screenshot staging)
const baseSeed = parseInt(params.get('seed') || '0', 10) || 0;

const st = {
  screen: 'title', level: 1, maze: null, explored: new Set(), trail: new Set(),
  player: { x: 0, y: 0, px: 0, py: 0, face: 1, moving: false },
  exit: { x: 0, y: 0 }, moths: [], flasks: [], mothsGot: 0, mothsNeed: 3,
  gateOpen: false, time: 0, steps: 0, score: 0, carry: 0, oil: 100,
  hintPath: null, hintUntil: 0, hintsUsed: 0, particles: [], floaters: [],
  toast: '', toastUntil: 0, hoverButton: null, soundOn: true,
  parSteps: 0, parTime: 0, stars: 0, seed: 1,
};

let heldDirs = [];
let walkPath = [];        // queued cells from a mouse click
let moveTarget = null;    // cell currently being stepped into
let lastFrame = performance.now();
let oilWarned = false;

function levelShape(level) {
  return {
    cols: Math.min(15 + (level - 1) * 2, 29),
    rows: Math.min(11 + (level - 1), 17),
    moths: level <= 2 ? 3 : level <= 4 ? 4 : 5,
    flasks: 2 + Math.min(2, Math.floor(level / 2)),
    braid: Math.min(0.18 + level * 0.05, 0.5),
  };
}

// Scatter pickups in far corners, spread apart from each other.
function scatter(maze, dist, count, rng, taken) {
  const pool = maze.cells
    .filter(c => dist.get(c) >= 6 && !taken.has(c.x + ',' + c.y))
    .sort((a, b) => dist.get(b) - dist.get(a));
  const picks = [];
  for (const cell of pool) {
    if (picks.length >= count) break;
    const farEnough = picks.every(p => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) >= 5);
    if (farEnough && rng() < 0.85) picks.push(cell);
  }
  while (picks.length < count && pool.length) picks.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return picks;
}

function greedyRoute(maze, from, stops, exit) {
  const route = [];
  let cur = from;
  const remaining = stops.slice();
  while (remaining.length) {
    let best = null, bestPath = null;
    for (const stop of remaining) {
      const path = solvePath(maze, cur.x, cur.y, stop.x, stop.y);
      if (path && (!bestPath || path.length < bestPath.length)) { best = stop; bestPath = path; }
    }
    route.push(...bestPath.slice(1));
    cur = best;
    remaining.splice(remaining.indexOf(best), 1);
  }
  const home = solvePath(maze, cur.x, cur.y, exit.x, exit.y);
  route.push(...home.slice(1));
  return route;
}

function setupLevel(level, seed) {
  const shape = levelShape(level);
  const rng = makeRng(seed);
  st.level = level;
  st.seed = seed;
  st.maze = generateMaze(shape.cols, shape.rows, rng, shape.braid);
  const start = { x: 0, y: shape.rows - 1 };
  const far = farthestCell(st.maze, start.x, start.y);
  st.exit = { x: far.cell.x, y: far.cell.y };
  const dist = distanceField(st.maze, start.x, start.y);
  const taken = new Set([start.x + ',' + start.y, st.exit.x + ',' + st.exit.y]);
  st.moths = scatter(st.maze, dist, shape.moths, rng, taken)
    .map((c, i) => ({ x: c.x, y: c.y, taken: false, phase: i * 1.7 }));
  st.moths.forEach(m => taken.add(m.x + ',' + m.y));
  st.flasks = scatter(st.maze, dist, shape.flasks, rng, taken)
    .map(c => ({ x: c.x, y: c.y, taken: false }));
  st.mothsNeed = shape.moths;
  st.mothsGot = 0;
  st.gateOpen = false;
  st.player = { x: start.x, y: start.y, px: start.x, py: start.y, face: 1, moving: false };
  st.explored = new Set();
  st.trail = new Set([start.x + ',' + start.y]);
  st.time = 0; st.steps = 0; st.oil = 100; st.hintsUsed = 0;
  st.hintPath = null; st.particles = []; st.floaters = [];
  walkPath = []; moveTarget = null; heldDirs = []; oilWarned = false;
  const route = greedyRoute(st.maze, start, st.moths, st.exit);
  st.parSteps = Math.round(route.length * 1.15);
  st.parTime = Math.round(st.parSteps * 0.42 + 18);
  reveal(start.x, start.y);
  updateScore();
}

function reveal(x, y) {
  // Lantern light spills one corridor deep: the map fills as you go.
  const start = st.maze.at(x, y);
  const seen = new Map([[start, 0]]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    st.explored.add(cur.x + ',' + cur.y);
    if (seen.get(cur) >= 1) continue;
    for (const n of neighbours(st.maze, cur)) {
      if (!seen.has(n)) { seen.set(n, seen.get(cur) + 1); queue.push(n); }
    }
  }
}

function updateScore() {
  const levelScore = 1000 + st.mothsGot * 250 + Math.floor(st.explored.size * 1.5)
    - st.steps * 2 - Math.floor(st.time) * 3 - st.hintsUsed * 150;
  st.score = st.carry + Math.max(0, levelScore);
}

function toast(text, ms) {
  st.toast = text;
  st.toastUntil = performance.now() + (ms || 2600);
}

function burst(x, y, color, n) {
  const { px, py, s } = cellCenter(st.maze, x, y);
  for (let i = 0; i < (n || 22); i++) {
    const a = Math.random() * Math.PI * 2, v = (0.4 + Math.random()) * s * 1.6;
    st.particles.push({
      x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - s * 0.7,
      r: 1.6 + Math.random() * 2.6, life: 1, color,
    });
  }
}
function floater(x, y, text, color, size) {
  const { px, py, s } = cellCenter(st.maze, x, y);
  st.floaters.push({ x: px, y: py - s * 0.7, text, color, size: size || 19, life: 1 });
}

function arriveAt(cell) {
  st.player.x = cell.x; st.player.y = cell.y;
  st.steps++;
  st.trail.add(cell.x + ',' + cell.y);
  reveal(cell.x, cell.y);
  audio.step();
  for (const m of st.moths) {
    if (!m.taken && m.x === cell.x && m.y === cell.y) {
      m.taken = true; st.mothsGot++;
      burst(cell.x, cell.y, 'rgba(255,233,168,A)', 26);
      floater(cell.x, cell.y, '+250  moon-moth ' + st.mothsGot + '/' + st.mothsNeed, 'rgba(255,233,168,A)');
      audio.moth();
      if (st.mothsGot >= st.mothsNeed && !st.gateOpen) {
        st.gateOpen = true;
        burst(st.exit.x, st.exit.y, 'rgba(125,255,200,A)', 40);
        toast('The moon gate is open — follow the mint light!', 3400);
        audio.gateOpen();
      }
    }
  }
  for (const f of st.flasks) {
    if (!f.taken && f.x === cell.x && f.y === cell.y) {
      f.taken = true;
      st.oil = Math.min(100, st.oil + 38);
      burst(cell.x, cell.y, 'rgba(255,157,69,A)', 18);
      floater(cell.x, cell.y, '+oil', 'rgba(255,196,107,A)');
      audio.oil();
    }
  }
  if (cell.x === st.exit.x && cell.y === st.exit.y) {
    if (st.gateOpen) winLevel();
    else {
      floater(cell.x, cell.y, 'Sealed — gather ' + (st.mothsNeed - st.mothsGot) + ' more moth(s)', 'rgba(125,255,200,A)', 17);
      audio.bump();
    }
  }
  updateScore();
}

function winLevel() {
  st.screen = 'win';
  const stepRatio = st.steps / Math.max(1, st.parSteps);
  const timeRatio = st.time / Math.max(1, st.parTime);
  st.stars = (stepRatio <= 1.05 && timeRatio <= 1.1) ? 3 : (stepRatio <= 1.5 && timeRatio <= 1.6) ? 2 : 1;
  st.score += st.stars * 200 + Math.round(st.oil) * 2;
  burst(st.exit.x, st.exit.y, 'rgba(125,255,200,A)', 60);
  burst(st.exit.x, st.exit.y, 'rgba(255,217,122,A)', 40);
  audio.win();
}

function tryStep(dx, dy) {
  const cell = st.maze.at(st.player.x, st.player.y);
  const wall = dy === -1 ? 'n' : dy === 1 ? 's' : dx === 1 ? 'e' : 'w';
  if (cell.walls[wall]) { audio.bump(); return false; }
  const next = st.maze.at(st.player.x + dx, st.player.y + dy);
  if (!next) return false;
  if (dx !== 0) st.player.face = dx;
  moveTarget = next;
  return true;
}

function update(dt, now) {
  // Particles and floaters always drift.
  for (const p of st.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.life -= dt * 0.9;
  }
  st.particles = st.particles.filter(p => p.life > 0);
  for (const f of st.floaters) { f.y -= 34 * dt; f.life -= dt * 0.55; }
  st.floaters = st.floaters.filter(f => f.life > 0);
  if (st.screen !== 'play' || shotMode) return;

  st.time += dt;
  const drain = 100 / (78 + st.level * 16);
  st.oil = Math.max(0, st.oil - drain * dt);
  if (st.oil < 25 && !oilWarned) {
    oilWarned = true;
    toast('Your lantern is sputtering — find an oil flask!', 3000);
    audio.sputter();
  }
  if (st.oil <= 0) st.score = Math.max(st.carry, st.score - dt * 12);

  const speed = st.oil > 0 ? 5.4 : 3.6; // cells per second
  let budget = speed * dt;
  while (budget > 0) {
    if (!moveTarget) {
      if (walkPath.length) {
        const next = walkPath[0];
        if (tryStep(next.x - st.player.x, next.y - st.player.y)) walkPath.shift();
        else walkPath = [];
      } else if (heldDirs.length) {
        const d = heldDirs[heldDirs.length - 1];
        if (!tryStep(d.dx, d.dy)) break;
      } else break;
      if (!moveTarget) break;
    }
    const dx = moveTarget.x - st.player.px, dy = moveTarget.y - st.player.py;
    const distLeft = Math.hypot(dx, dy);
    if (distLeft <= budget) {
      st.player.px = moveTarget.x; st.player.py = moveTarget.y;
      budget -= distLeft;
      const arrived = moveTarget;
      moveTarget = null;
      arriveAt(arrived);
      if (st.screen !== 'play') break;
    } else {
      st.player.px += dx / distLeft * budget;
      st.player.py += dy / distLeft * budget;
      budget = 0;
    }
  }
  st.player.moving = !!moveTarget;
  updateScore();
}

function useHint() {
  if (st.screen !== 'play') return;
  const target = st.gateOpen ? st.exit
    : st.moths.filter(m => !m.taken)
        .sort((a, b) => (Math.abs(a.x - st.player.x) + Math.abs(a.y - st.player.y))
          - (Math.abs(b.x - st.player.x) + Math.abs(b.y - st.player.y)))[0] || st.exit;
  st.hintPath = solvePath(st.maze, st.player.x, st.player.y, target.x, target.y);
  st.hintUntil = performance.now() + 3600;
  st.hintsUsed++;
  floater(st.player.x, st.player.y, 'hint −150', 'rgba(125,255,200,A)', 16);
  audio.hint();
  updateScore();
}

function startRun(level) {
  audio.ensureStarted();
  setupLevel(level, baseSeed ? baseSeed + level * 7919 : (Date.now() % 100000) + level * 7919);
  st.screen = 'play';
  toast('Level ' + level + ' — ' + LEVEL_NAMES[Math.min(level - 1, LEVEL_NAMES.length - 1)], 2600);
}

// ---- input: keyboard and mouse ----
const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
};
window.addEventListener('keydown', e => {
  if (KEY_DIRS[e.code]) {
    e.preventDefault();
    walkPath = [];
    if (!heldDirs.some(d => d.code === e.code)) heldDirs.push({ ...KEY_DIRS[e.code], code: e.code });
    if (st.screen === 'title') startRun(1);
  } else if (e.code === 'Enter' || e.code === 'Space') {
    e.preventDefault();
    if (st.screen === 'title') startRun(1);
    else if (st.screen === 'win') { st.carry = st.score; startRun(st.level + 1); }
  } else if (e.code === 'KeyH') useHint();
  else if (e.code === 'KeyR' && st.screen === 'play') startRun(st.level);
  else if (e.code === 'KeyN' && st.screen === 'play') startRun(st.level + 1);
  else if (e.code === 'KeyM') st.soundOn = audio.toggle();
});
window.addEventListener('keyup', e => {
  heldDirs = heldDirs.filter(d => d.code !== e.code);
});

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * LAYOUT.W / r.width,
    y: (e.clientY - r.top) * LAYOUT.H / r.height,
  };
}
canvas.addEventListener('mousemove', e => {
  const p = canvasPos(e);
  const hit = buttonRects(st).find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  st.hoverButton = hit ? hit.id : null;
});
canvas.addEventListener('click', e => {
  audio.ensureStarted();
  const p = canvasPos(e);
  if (st.screen === 'title') { startRun(1); return; }
  if (st.screen === 'win') { st.carry = st.score; startRun(st.level + 1); return; }
  const hit = buttonRects(st).find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) {
    if (hit.id === 'hint') useHint();
    else if (hit.id === 'restart') startRun(st.level);
    else if (hit.id === 'next') startRun(st.level + 1);
    else if (hit.id === 'sound') st.soundOn = audio.toggle();
    return;
  }
  // Click any tile: stroll there along the corridors.
  const { s, ox, oy } = mazeOrigin(st.maze);
  const cx = Math.floor((p.x - ox) / s), cy = Math.floor((p.y - oy) / s);
  if (cx >= 0 && cy >= 0 && cx < st.maze.cols && cy < st.maze.rows) {
    const path = solvePath(st.maze, st.player.x, st.player.y, cx, cy);
    if (path && path.length > 1) walkPath = path.slice(1);
  }
});

function fitCanvas() {
  const scale = Math.min(window.innerWidth / LAYOUT.W, window.innerHeight / LAYOUT.H);
  canvas.style.width = Math.floor(LAYOUT.W * scale) + 'px';
  canvas.style.height = Math.floor(LAYOUT.H * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ---- screenshot staging: ?shot=start|play|deep|end&seed=N ----
// Walks a real route through the maze so screenshots show genuine play:
// explored map, collected moths, a ticking timer and counted steps.
function stageWalk(cells) {
  for (const cell of cells) {
    st.player.x = cell.x; st.player.y = cell.y;
    st.player.px = cell.x; st.player.py = cell.y;
    st.steps++;
    st.trail.add(cell.x + ',' + cell.y);
    reveal(cell.x, cell.y);
    for (const m of st.moths) {
      if (!m.taken && m.x === cell.x && m.y === cell.y) { m.taken = true; st.mothsGot++; }
    }
    for (const f of st.flasks) if (f.x === cell.x && f.y === cell.y) f.taken = true;
  }
  st.gateOpen = st.mothsGot >= st.mothsNeed;
}

function stageShot(mode) {
  const seed = (baseSeed || 7);
  if (mode === 'start') {
    setupLevel(1, seed + 7919);
    st.screen = 'title';
  } else if (mode === 'play') {
    setupLevel(2, seed + 2 * 7919);
    st.screen = 'play';
    const start = { x: st.player.x, y: st.player.y };
    // Walk to the two nearest moths, then part-way toward the third, so the
    // shot lands mid-errand: 2/3 moths, map partly filled, gate still sealed.
    const byDist = st.moths.slice().sort((a, b) =>
      (solvePath(st.maze, start.x, start.y, a.x, a.y)?.length || 999)
      - (solvePath(st.maze, start.x, start.y, b.x, b.y)?.length || 999));
    let cur = start;
    for (const moth of byDist.slice(0, 2)) {
      stageWalk(solvePath(st.maze, cur.x, cur.y, moth.x, moth.y).slice(1));
      cur = moth;
    }
    const onward = solvePath(st.maze, cur.x, cur.y, byDist[2].x, byDist[2].y).slice(1);
    stageWalk(onward.slice(0, Math.max(3, Math.floor(onward.length * 0.38))));
    st.time = Math.round(st.steps * 6.2) / 10; st.oil = 63;
    burst(st.player.x, st.player.y, 'rgba(255,233,168,A)', 14);
  } else if (mode === 'deep') {
    setupLevel(3, seed + 3 * 7919);
    st.screen = 'play';
    const start = { x: st.player.x, y: st.player.y };
    const route = greedyRoute(st.maze, start, st.moths, st.exit);
    stageWalk(route.slice(0, route.length - 7));
    st.time = 96.4; st.oil = 41; st.hintsUsed = 1;
    st.hintPath = solvePath(st.maze, st.player.x, st.player.y, st.exit.x, st.exit.y);
    st.hintUntil = performance.now() + 600000;
    toast('The moon gate is open — follow the mint light!', 600000);
    burst(st.exit.x, st.exit.y, 'rgba(125,255,200,A)', 30);
  } else if (mode === 'end') {
    setupLevel(2, seed + 2 * 7919);
    const start = { x: st.player.x, y: st.player.y };
    const route = greedyRoute(st.maze, start, st.moths, st.exit);
    stageWalk(route);
    st.time = st.parTime * 0.86; st.oil = 58;
    updateScore();
    winLevel();
  }
  updateScore();
  if (mode === 'end') st.score += 0; // winLevel already added star/oil bonus
}

if (shotMode) stageShot(shotMode);
else setupLevel(1, baseSeed ? baseSeed + 7919 : (Date.now() % 100000) + 7919);

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  update(dt, now);
  drawGame(ctx, st, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__lantern = st; // handy for play-testing in the console
