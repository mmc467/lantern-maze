// Maze generation and solving for Lantern Maze.
// A maze is a grid of cells; each cell knows which of its four walls stand.
// Generation: randomized depth-first carving, then a few walls are knocked
// down ("braiding") so loops exist and a wrong turn is a choice, not a trap.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opp: 's' },
  { dx: 1, dy: 0, wall: 'e', opp: 'w' },
  { dx: 0, dy: 1, wall: 's', opp: 'n' },
  { dx: -1, dy: 0, wall: 'w', opp: 'e' },
];

export function generateMaze(cols, rows, rng, braidChance) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const stack = [at(0, rows - 1)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map(d => ({ d, cell: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter(o => o.cell && !o.cell.seen);
    if (!options.length) { stack.pop(); continue; }
    const { d, cell } = options[Math.floor(rng() * options.length)];
    cur.walls[d.wall] = false;
    cell.walls[d.opp] = false;
    cell.seen = true;
    stack.push(cell);
  }
  // Braid: remove some dead-end walls so the maze has loops worth choosing.
  for (const cell of cells) {
    const standing = DIRS.filter(d => cell.walls[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
    const open = 4 - DIRS.filter(d => cell.walls[d.wall]).length;
    if (open === 1 && standing.length && rng() < braidChance) {
      const d = standing[Math.floor(rng() * standing.length)];
      cell.walls[d.wall] = false;
      at(cell.x + d.dx, cell.y + d.dy).walls[d.opp] = false;
    }
  }
  return { cols, rows, cells, at };
}

export function neighbours(maze, cell) {
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const n = maze.at(cell.x + d.dx, cell.y + d.dy);
    if (n) out.push(n);
  }
  return out;
}

// Breadth-first shortest path from (sx,sy) to (tx,ty); returns cell list or null.
export function solvePath(maze, sx, sy, tx, ty) {
  const start = maze.at(sx, sy), goal = maze.at(tx, ty);
  if (!start || !goal) return null;
  const prev = new Map([[start, null]]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === goal) break;
    for (const n of neighbours(maze, cur)) {
      if (!prev.has(n)) { prev.set(n, cur); queue.push(n); }
    }
  }
  if (!prev.has(goal)) return null;
  const path = [];
  for (let c = goal; c; c = prev.get(c)) path.unshift(c);
  return path;
}

// Distances from a cell to everywhere (used to place the exit far away and
// to scatter moths and oil flasks in interesting corners).
export function distanceField(maze, sx, sy) {
  const dist = new Map();
  const start = maze.at(sx, sy);
  dist.set(start, 0);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of neighbours(maze, cur)) {
      if (!dist.has(n)) { dist.set(n, dist.get(cur) + 1); queue.push(n); }
    }
  }
  return dist;
}

export function farthestCell(maze, sx, sy) {
  const dist = distanceField(maze, sx, sy);
  let best = maze.at(sx, sy), bestD = -1;
  for (const [cell, d] of dist) if (d > bestD) { bestD = d; best = cell; }
  return { cell: best, distance: bestD };
}
