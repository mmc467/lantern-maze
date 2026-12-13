// All drawing for Lantern Maze: the night garden, stone walls, lantern
// glow, the moon gate, the filling map, HUD chips and title / win screens.
// Pure canvas, no images: every sprite is paths and gradients.

export const LAYOUT = {
  W: 1240, H: 760,
  hud: { x: 0, y: 0, w: 1240, h: 72 },
  maze: { x: 24, y: 88, w: 872, h: 648 },
  panel: { x: 916, y: 88, w: 300, h: 648 },
};

export const LEVEL_NAMES = [
  'The Garden Gate', 'The Hedge Rows', 'The Sunken Court', 'The Owl Steps',
  'The Long Dark', 'The Star Terrace', 'The Deep Garden', 'The Last Lantern',
];

const C = {
  ink: '#eaf2ff', dim: '#9db4d8', faint: '#63779e',
  floorA: '#1c2c50', floorB: '#182747', floorLitA: '#2c4472', floorLitB: '#263c68',
  wall: '#35708a', wallDark: '#1d4258', wallTop: '#8fd8c4',
  amber: '#ffc46b', amberDeep: '#ff9d45', mint: '#7dffc8', rose: '#ff8fab',
  panel: '#111d3a', panelEdge: 'rgba(143,216,196,.28)',
};

export function cellSize(maze) {
  return Math.floor(Math.min(LAYOUT.maze.w / maze.cols, LAYOUT.maze.h / maze.rows));
}
export function mazeOrigin(maze) {
  const s = cellSize(maze);
  return {
    s,
    ox: LAYOUT.maze.x + (LAYOUT.maze.w - s * maze.cols) / 2,
    oy: LAYOUT.maze.y + (LAYOUT.maze.h - s * maze.rows) / 2,
  };
}
export function cellCenter(maze, x, y) {
  const { s, ox, oy } = mazeOrigin(maze);
  return { px: ox + (x + 0.5) * s, py: oy + (y + 0.5) * s, s };
}

function hash(x, y, k) {
  let h = (x * 374761393 + y * 668265263 + k * 1442695041) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function formatTime(sec) {
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return String(m).padStart(2, '0') + ':' + s.toFixed(1).padStart(4, '0');
}

function drawBackdrop(ctx, now) {
  const g = ctx.createLinearGradient(0, 0, 0, LAYOUT.H);
  g.addColorStop(0, '#14234a'); g.addColorStop(0.6, '#0c1633'); g.addColorStop(1, '#070e24');
  ctx.fillStyle = g; ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
  for (let i = 0; i < 90; i++) {
    const x = hash(i, 7, 1) * LAYOUT.W, y = hash(i, 13, 2) * LAYOUT.H;
    const tw = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(now / 700 + i * 1.7));
    ctx.fillStyle = 'rgba(220,235,255,' + (tw * 0.5).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(x, y, hash(i, 3, 3) * 1.4 + 0.4, 0, 7); ctx.fill();
  }
  // Moon, top right behind the panel edge.
  const mg = ctx.createRadialGradient(1185, 42, 4, 1185, 42, 60);
  mg.addColorStop(0, 'rgba(255,244,205,.9)'); mg.addColorStop(0.35, 'rgba(255,230,170,.25)');
  mg.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(1185, 42, 60, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(1185, 42, 17, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(210,190,140,.5)';
  ctx.beginPath(); ctx.arc(1179, 37, 3.4, 0, 7); ctx.arc(1191, 48, 2.4, 0, 7); ctx.fill();
}

function drawFloor(ctx, st) {
  const { maze, explored } = st;
  const { s, ox, oy } = mazeOrigin(maze);
  roundRect(ctx, ox - 14, oy - 14, s * maze.cols + 28, s * maze.rows + 28, 20);
  ctx.fillStyle = '#0a142e'; ctx.fill();
  ctx.strokeStyle = 'rgba(143,216,196,.35)'; ctx.lineWidth = 2; ctx.stroke();
  for (const cell of maze.cells) {
    const lit = explored.has(cell.x + ',' + cell.y);
    const checker = (cell.x + cell.y) % 2 === 0;
    ctx.fillStyle = lit ? (checker ? C.floorLitA : C.floorLitB) : (checker ? C.floorA : C.floorB);
    ctx.fillRect(ox + cell.x * s, oy + cell.y * s, s, s);
    // Garden dressing: grass tufts, tiny flowers, pebbles (seeded by cell).
    const cx = ox + (cell.x + 0.5) * s, cy = oy + (cell.y + 0.5) * s;
    const r1 = hash(cell.x, cell.y, 11), r2 = hash(cell.x, cell.y, 23);
    ctx.strokeStyle = lit ? 'rgba(120,220,170,.34)' : 'rgba(90,150,140,.18)';
    ctx.lineWidth = Math.max(1, s * 0.03);
    for (let i = 0; i < 4; i++) {
      const gx = cx + (hash(cell.x, cell.y, 30 + i) - 0.5) * s * 0.72;
      const gy = cy + s * 0.34;
      const lean = (hash(cell.x, cell.y, 50 + i) - 0.5) * s * 0.16;
      ctx.beginPath(); ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + lean * 0.4, gy - s * 0.09, gx + lean, gy - s * (0.13 + hash(cell.x, cell.y, 60 + i) * 0.07));
      ctx.stroke();
    }
    if (r1 < 0.08) {
      ctx.fillStyle = lit ? C.rose : 'rgba(255,143,171,.4)';
      const fx = cx + (r2 - 0.5) * s * 0.6, fy = cy - s * 0.22;
      for (let p = 0; p < 5; p++) {
        const a = p / 5 * Math.PI * 2;
        ctx.beginPath(); ctx.arc(fx + Math.cos(a) * s * 0.07, fy + Math.sin(a) * s * 0.07, s * 0.055, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(fx, fy, s * 0.045, 0, 7); ctx.fill();
    }
    if (st.trail.has(cell.x + ',' + cell.y)) {
      ctx.fillStyle = 'rgba(255,196,107,.35)';
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, s * 0.07), 0, 7); ctx.fill();
    }
  }
}

function wallSegments(maze) {
  const segs = [];
  for (const cell of maze.cells) {
    if (cell.walls.n) segs.push([cell.x, cell.y, cell.x + 1, cell.y]);
    if (cell.walls.w) segs.push([cell.x, cell.y, cell.x, cell.y + 1]);
    if (cell.y === maze.rows - 1 && cell.walls.s) segs.push([cell.x, cell.y + 1, cell.x + 1, cell.y + 1]);
    if (cell.x === maze.cols - 1 && cell.walls.e) segs.push([cell.x + 1, cell.y, cell.x + 1, cell.y + 1]);
  }
  return segs;
}

function drawWalls(ctx, st) {
  const { s, ox, oy } = mazeOrigin(st.maze);
  const segs = wallSegments(st.maze);
  const passes = [
    { w: s * 0.34, color: 'rgba(4,10,26,.55)', dy: s * 0.07 },
    { w: s * 0.3, color: C.wallDark, dy: 0 },
    { w: s * 0.22, color: C.wall, dy: -s * 0.03 },
    { w: s * 0.07, color: C.wallTop, dy: -s * 0.1 },
  ];
  ctx.lineCap = 'round';
  for (const pass of passes) {
    ctx.strokeStyle = pass.color; ctx.lineWidth = Math.max(2, pass.w);
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segs) {
      ctx.moveTo(ox + x1 * s, oy + y1 * s + pass.dy);
      ctx.lineTo(ox + x2 * s, oy + y2 * s + pass.dy);
    }
    ctx.stroke();
  }
  // Ivy dots along some walls.
  for (const [x1, y1, x2, y2] of segs) {
    if (hash(x1 * 3 + x2, y1 * 5 + y2, 41) < 0.72) continue;
    const mx = ox + (x1 + x2) / 2 * s, my = oy + (y1 + y2) / 2 * s - s * 0.1;
    ctx.fillStyle = 'rgba(110,230,170,.75)';
    ctx.beginPath(); ctx.arc(mx, my, s * 0.06, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + s * 0.1, my + s * 0.05, s * 0.045, 0, 7); ctx.fill();
  }
}

function drawHintPath(ctx, st, now) {
  if (!st.hintPath || now > st.hintUntil) return;
  const { s } = mazeOrigin(st.maze);
  ctx.save();
  ctx.strokeStyle = 'rgba(125,255,200,.85)';
  ctx.lineWidth = Math.max(3, s * 0.13);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.setLineDash([s * 0.28, s * 0.22]);
  ctx.lineDashOffset = -now / 28;
  ctx.shadowColor = C.mint; ctx.shadowBlur = 12;
  ctx.beginPath();
  st.hintPath.forEach((cell, i) => {
    const { px, py } = cellCenter(st.maze, cell.x, cell.y);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.restore();
}

function drawGate(ctx, st, now) {
  const { px, py, s } = cellCenter(st.maze, st.exit.x, st.exit.y);
  const open = st.gateOpen;
  const pulse = 0.5 + 0.5 * Math.sin(now / 420);
  // Light pillar so the way out is findable across the garden.
  const beam = ctx.createLinearGradient(px, py - s * 2.6, px, py);
  beam.addColorStop(0, 'rgba(125,255,200,0)');
  beam.addColorStop(1, open ? 'rgba(125,255,200,.4)' : 'rgba(125,255,200,.16)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(px - s * 0.16, py); ctx.lineTo(px - s * 0.42, py - s * 2.6);
  ctx.lineTo(px + s * 0.42, py - s * 2.6); ctx.lineTo(px + s * 0.16, py);
  ctx.closePath(); ctx.fill();
  const glow = ctx.createRadialGradient(px, py, 2, px, py, s * (1.1 + pulse * 0.25));
  glow.addColorStop(0, open ? 'rgba(180,255,225,.75)' : 'rgba(125,255,200,.35)');
  glow.addColorStop(1, 'rgba(125,255,200,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py, s * 1.35, 0, 7); ctx.fill();
  // Stone arch with a crescent keystone.
  ctx.strokeStyle = open ? '#b8ffe0' : '#6fae9c';
  ctx.lineWidth = Math.max(3, s * 0.13); ctx.lineCap = 'round';
  ctx.shadowColor = C.mint; ctx.shadowBlur = open ? 18 : 7;
  ctx.beginPath();
  ctx.moveTo(px - s * 0.34, py + s * 0.42);
  ctx.lineTo(px - s * 0.34, py - s * 0.08);
  ctx.arc(px, py - s * 0.08, s * 0.34, Math.PI, 0);
  ctx.lineTo(px + s * 0.34, py + s * 0.42);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eafff4';
  ctx.beginPath(); ctx.arc(px, py - s * 0.42, s * 0.11, 0, 7); ctx.fill();
  ctx.fillStyle = '#173a4a';
  ctx.beginPath(); ctx.arc(px + s * 0.05, py - s * 0.46, s * 0.095, 0, 7); ctx.fill();
  if (!open) {
    // Sealed: crossed vines and the moth toll.
    ctx.strokeStyle = 'rgba(90,200,150,.9)'; ctx.lineWidth = Math.max(2, s * 0.06);
    ctx.beginPath();
    ctx.moveTo(px - s * 0.3, py + s * 0.38); ctx.quadraticCurveTo(px, py, px + s * 0.3, py - s * 0.3);
    ctx.moveTo(px + s * 0.3, py + s * 0.38); ctx.quadraticCurveTo(px, py + s * 0.05, px - s * 0.3, py - s * 0.3);
    ctx.stroke();
  }
  // Label pill: the way out, named.
  const label = open ? 'WAY OUT — OPEN' : 'WAY OUT · ' + st.mothsGot + '/' + st.mothsNeed + ' MOTHS';
  ctx.font = 'bold ' + Math.max(11, s * 0.3) + 'px Georgia, serif';
  const w = ctx.measureText(label).width + 18;
  const lx = Math.min(Math.max(px - w / 2, LAYOUT.maze.x), LAYOUT.maze.x + LAYOUT.maze.w - w);
  const ly = Math.max(py - s * 1.28, LAYOUT.maze.y + 2);
  roundRect(ctx, lx, ly, w, 24, 12);
  ctx.fillStyle = open ? 'rgba(18,80,58,.92)' : 'rgba(10,34,44,.92)'; ctx.fill();
  ctx.strokeStyle = C.mint; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#d9ffee'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, lx + w / 2, ly + 13);
}

function drawMoth(ctx, x, y, s, now, phase) {
  const flap = Math.sin(now / 90 + phase) * 0.7;
  const bob = Math.sin(now / 380 + phase) * s * 0.08;
  const glow = ctx.createRadialGradient(x, y + bob, 1, x, y + bob, s * 0.55);
  glow.addColorStop(0, 'rgba(255,233,168,.8)'); glow.addColorStop(1, 'rgba(255,233,168,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y + bob, s * 0.55, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,190,.95)';
  for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(x, y + bob); ctx.rotate(side * (0.5 + flap * 0.45));
    ctx.beginPath(); ctx.ellipse(side * s * 0.17, 0, s * 0.19, s * 0.1, side * 0.4, 0, 7); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath(); ctx.ellipse(x, y + bob, s * 0.055, s * 0.14, 0, 0, 7); ctx.fill();
}

function drawFlask(ctx, x, y, s, now) {
  const bob = Math.sin(now / 500 + x) * s * 0.04;
  const glow = ctx.createRadialGradient(x, y + bob, 1, x, y + bob, s * 0.5);
  glow.addColorStop(0, 'rgba(255,157,69,.55)'); glow.addColorStop(1, 'rgba(255,157,69,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y + bob, s * 0.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#ff9d45';
  roundRect(ctx, x - s * 0.13, y - s * 0.05 + bob, s * 0.26, s * 0.34, s * 0.09); ctx.fill();
  ctx.fillStyle = '#c96a1e'; ctx.fillRect(x - s * 0.06, y - s * 0.2 + bob, s * 0.12, s * 0.16);
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(x - s * 0.07, y - s * 0.27 + bob, s * 0.14, s * 0.08);
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath(); ctx.ellipse(x - s * 0.05, y + s * 0.08 + bob, s * 0.035, s * 0.1, 0.2, 0, 7); ctx.fill();
}

function drawPickups(ctx, st, now) {
  for (const f of st.flasks) {
    if (f.taken) continue;
    const { px, py, s } = cellCenter(st.maze, f.x, f.y);
    drawFlask(ctx, px, py, s, now);
  }
  for (const m of st.moths) {
    if (m.taken) continue;
    const { px, py, s } = cellCenter(st.maze, m.x, m.y);
    drawMoth(ctx, px, py, s, now, m.phase);
  }
}

function drawKeeper(ctx, st, now) {
  const { px, py, s } = cellCenter(st.maze, st.player.px, st.player.py);
  const bob = st.player.moving ? Math.abs(Math.sin(now / 85)) * s * 0.07 : Math.sin(now / 600) * s * 0.02;
  const face = st.player.face;
  // Lantern light pool.
  const flicker = 0.92 + 0.08 * Math.sin(now / 90) * Math.sin(now / 37);
  const radius = s * (st.oil > 0 ? 2.9 : 1.5) * flicker;
  const light = ctx.createRadialGradient(px, py, s * 0.2, px, py, radius);
  light.addColorStop(0, 'rgba(255,205,120,.34)');
  light.addColorStop(0.55, 'rgba(255,170,80,.14)');
  light.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = light; ctx.beginPath(); ctx.arc(px, py, radius, 0, 7); ctx.fill();
  ctx.restore();
  // Shadow, cloak, hood, face.
  ctx.fillStyle = 'rgba(2,6,18,.5)';
  ctx.beginPath(); ctx.ellipse(px, py + s * 0.4, s * 0.3, s * 0.11, 0, 0, 7); ctx.fill();
  const sway = st.player.moving ? Math.sin(now / 85) * s * 0.03 : 0;
  ctx.fillStyle = '#7a3b5e';
  ctx.beginPath();
  ctx.moveTo(px - s * 0.27, py + s * 0.42);
  ctx.quadraticCurveTo(px - s * 0.3 + sway, py - s * 0.05, px + sway, py - s * 0.34 - bob);
  ctx.quadraticCurveTo(px + s * 0.3 + sway, py - s * 0.05, px + s * 0.27, py + s * 0.42);
  ctx.quadraticCurveTo(px, py + s * 0.32, px - s * 0.27, py + s * 0.42);
  ctx.fill();
  ctx.fillStyle = '#93507a';
  ctx.beginPath(); ctx.arc(px + sway, py - s * 0.3 - bob, s * 0.21, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(px + sway + face * s * 0.03, py - s * 0.27 - bob, s * 0.135, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2430';
  ctx.beginPath();
  ctx.arc(px + sway + face * s * 0.07 - s * 0.045, py - s * 0.29 - bob, s * 0.02, 0, 7);
  ctx.arc(px + sway + face * s * 0.07 + s * 0.045, py - s * 0.29 - bob, s * 0.02, 0, 7);
  ctx.fill();
  ctx.strokeStyle = '#b06a4a'; ctx.lineWidth = Math.max(1.2, s * 0.03);
  ctx.beginPath(); ctx.arc(px + sway + face * s * 0.05, py - s * 0.22 - bob, s * 0.045, 0.15, Math.PI - 0.15); ctx.stroke();
  // Scarf and the lantern itself, swinging ahead.
  ctx.strokeStyle = '#ffc46b'; ctx.lineWidth = s * 0.09; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(px - s * 0.14 + sway, py - s * 0.13 - bob);
  ctx.quadraticCurveTo(px + sway, py - s * 0.05 - bob, px + s * 0.16 + sway, py - s * 0.14 - bob); ctx.stroke();
  const lx = px + face * s * 0.42, ly = py + s * 0.08 - bob + Math.sin(now / 240) * s * 0.03;
  ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = Math.max(1.5, s * 0.04);
  ctx.beginPath(); ctx.moveTo(px + face * s * 0.18, py - s * 0.02 - bob); ctx.lineTo(lx, ly - s * 0.2); ctx.stroke();
  const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, s * 0.42);
  lg.addColorStop(0, 'rgba(255,240,190,.95)'); lg.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, s * 0.42, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2a18'; roundRect(ctx, lx - s * 0.11, ly - s * 0.17, s * 0.22, s * 0.34, s * 0.05); ctx.fill();
  ctx.fillStyle = st.oil > 0 ? '#ffd97a' : '#8a7a55';
  roundRect(ctx, lx - s * 0.075, ly - s * 0.12, s * 0.15, s * 0.24, s * 0.04); ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath(); ctx.ellipse(lx, ly + s * 0.02, s * 0.035, s * 0.07, 0, 0, 7); ctx.fill();
}

function drawParticles(ctx, st) {
  for (const p of st.particles) {
    ctx.fillStyle = p.color.replace('A', String(Math.max(0, p.life).toFixed(3)));
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of st.floaters) {
    ctx.font = 'bold ' + f.size + 'px Georgia, serif';
    ctx.fillStyle = 'rgba(6,12,30,' + (0.65 * f.life).toFixed(3) + ')';
    ctx.fillText(f.text, f.x + 2, f.y + 2);
    ctx.fillStyle = f.color.replace('A', String(Math.max(0, f.life).toFixed(3)));
    ctx.fillText(f.text, f.x, f.y);
  }
}

function chip(ctx, x, y, label, value, accent) {
  ctx.font = 'bold 11px Georgia, serif';
  const lw = ctx.measureText(label).width;
  ctx.font = 'bold 21px Georgia, serif';
  const vw = ctx.measureText(value).width;
  const w = lw + vw + 34;
  roundRect(ctx, x, y, w, 40, 12);
  ctx.fillStyle = 'rgba(13,24,52,.88)'; ctx.fill();
  ctx.strokeStyle = accent || C.panelEdge; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 11px Georgia, serif'; ctx.fillStyle = C.faint;
  ctx.fillText(label, x + 13, y + 21);
  ctx.font = 'bold 21px Georgia, serif'; ctx.fillStyle = C.ink;
  ctx.fillText(value, x + 13 + lw + 8, y + 21);
  return w;
}

function drawHud(ctx, st) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  // Lantern mark + wordmark.
  const lx = 38, ly = 36;
  const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 30);
  lg.addColorStop(0, 'rgba(255,220,150,.85)'); lg.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 30, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2a18'; roundRect(ctx, lx - 8, ly - 13, 16, 26, 4); ctx.fill();
  ctx.fillStyle = '#ffd97a'; roundRect(ctx, lx - 5, ly - 9, 10, 18, 3); ctx.fill();
  ctx.font = 'bold 25px Georgia, serif'; ctx.fillStyle = C.ink;
  ctx.fillText('LANTERN MAZE', 62, 30);
  ctx.font = 'italic 13px Georgia, serif'; ctx.fillStyle = C.dim;
  ctx.fillText('Level ' + st.level + ' · ' + LEVEL_NAMES[Math.min(st.level - 1, LEVEL_NAMES.length - 1)], 63, 53);
  let x = 348;
  x += chip(ctx, x, 16, 'TIME', formatTime(st.time), 'rgba(255,196,107,.55)') + 10;
  x += chip(ctx, x, 16, 'STEPS', String(st.steps)) + 10;
  x += chip(ctx, x, 16, 'MOTHS', st.mothsGot + ' / ' + st.mothsNeed, 'rgba(255,233,168,.55)') + 10;
  x += chip(ctx, x, 16, 'SCORE', String(st.score)) + 10;
  // Oil gauge.
  const ow = 150;
  roundRect(ctx, x, 16, ow, 40, 12);
  ctx.fillStyle = 'rgba(13,24,52,.88)'; ctx.fill();
  ctx.strokeStyle = st.oil < 25 ? 'rgba(255,120,120,.8)' : C.panelEdge; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.font = 'bold 11px Georgia, serif'; ctx.fillStyle = C.faint;
  ctx.fillText('LANTERN OIL', x + 12, 29);
  roundRect(ctx, x + 12, 38, ow - 24, 9, 5);
  ctx.fillStyle = '#22335c'; ctx.fill();
  const frac = Math.max(0, Math.min(1, st.oil / 100));
  if (frac > 0) {
    const og = ctx.createLinearGradient(x, 0, x + ow, 0);
    og.addColorStop(0, '#ff9d45'); og.addColorStop(1, '#ffd97a');
    roundRect(ctx, x + 12, 38, (ow - 24) * frac, 9, 5);
    ctx.fillStyle = st.oil < 25 ? '#ff7a7a' : og; ctx.fill();
  }
}

export function buttonRects(st) {
  const p = LAYOUT.panel;
  return [
    { id: 'hint', x: p.x + 18, y: 596, w: 128, h: 42, label: 'Hint · H', sub: '−150 pts' },
    { id: 'restart', x: p.x + 154, y: 596, w: 128, h: 42, label: 'New maze · R', sub: 'same level' },
    { id: 'sound', x: p.x + 18, y: 648, w: 128, h: 42, label: st.soundOn ? 'Sound on · M' : 'Sound off · M', sub: 'night pad' },
    { id: 'next', x: p.x + 154, y: 648, w: 128, h: 42, label: 'Skip · N', sub: 'next level' },
  ];
}

function drawMinimap(ctx, st, now) {
  const p = LAYOUT.panel;
  roundRect(ctx, p.x, p.y, p.w, p.h, 18);
  ctx.fillStyle = 'rgba(13,24,52,.82)'; ctx.fill();
  ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px Georgia, serif'; ctx.fillStyle = C.ink;
  ctx.fillText('MAP', p.x + 18, p.y + 26);
  ctx.font = 'italic 13px Georgia, serif'; ctx.fillStyle = C.dim;
  ctx.fillText('fills in as you explore', p.x + 62, p.y + 27);
  const pct = Math.round(100 * st.explored.size / (st.maze.cols * st.maze.rows));
  ctx.textAlign = 'right'; ctx.font = 'bold 16px Georgia, serif'; ctx.fillStyle = C.amber;
  ctx.fillText(pct + '%', p.x + p.w - 18, p.y + 26);
  ctx.textAlign = 'left';
  // The map itself: explored ground lights up, the rest stays night.
  const mw = p.w - 36, mh = 252;
  const ms = Math.min(mw / st.maze.cols, mh / st.maze.rows);
  const mox = p.x + (p.w - ms * st.maze.cols) / 2, moy = p.y + 46;
  roundRect(ctx, mox - 7, moy - 7, ms * st.maze.cols + 14, ms * st.maze.rows + 14, 12);
  ctx.fillStyle = '#081126'; ctx.fill();
  ctx.strokeStyle = 'rgba(143,216,196,.3)'; ctx.lineWidth = 1.2; ctx.stroke();
  for (const cell of st.maze.cells) {
    const seen = st.explored.has(cell.x + ',' + cell.y);
    ctx.fillStyle = seen ? ((cell.x + cell.y) % 2 ? '#2e5f73' : '#35708a') : '#101c3a';
    ctx.fillRect(mox + cell.x * ms + 0.5, moy + cell.y * ms + 0.5, ms - 1, ms - 1);
    if (seen) {
      ctx.strokeStyle = 'rgba(190,255,235,.75)';
      ctx.lineWidth = Math.max(1, ms * 0.16);
      ctx.beginPath();
      if (cell.walls.n) { ctx.moveTo(mox + cell.x * ms, moy + cell.y * ms); ctx.lineTo(mox + (cell.x + 1) * ms, moy + cell.y * ms); }
      if (cell.walls.w) { ctx.moveTo(mox + cell.x * ms, moy + cell.y * ms); ctx.lineTo(mox + cell.x * ms, moy + (cell.y + 1) * ms); }
      ctx.stroke();
    }
  }
  for (const m of st.moths) {
    if (m.taken || !st.explored.has(m.x + ',' + m.y)) continue;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(mox + (m.x + 0.5) * ms, moy + (m.y + 0.5) * ms, Math.max(2.4, ms * 0.2), 0, 7); ctx.fill();
  }
  if (st.explored.has(st.exit.x + ',' + st.exit.y)) {
    const ex = mox + (st.exit.x + 0.5) * ms, ey = moy + (st.exit.y + 0.5) * ms;
    ctx.fillStyle = C.mint; ctx.shadowColor = C.mint; ctx.shadowBlur = 9;
    ctx.beginPath(); ctx.arc(ex, ey, Math.max(3.4, ms * 0.3), 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
  }
  const pulse = 1 + 0.3 * Math.sin(now / 260);
  ctx.fillStyle = C.amber; ctx.shadowColor = C.amber; ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(mox + (st.player.px + 0.5) * ms, moy + (st.player.py + 0.5) * ms, Math.max(3.2, ms * 0.26) * pulse, 0, 7);
  ctx.fill(); ctx.shadowBlur = 0;
  // Objective card.
  const oy = moy + ms * st.maze.rows + 24;
  roundRect(ctx, p.x + 18, oy, p.w - 36, 86, 14);
  ctx.fillStyle = 'rgba(255,196,107,.09)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,107,.4)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.font = 'bold 14px Georgia, serif'; ctx.fillStyle = C.amber;
  ctx.fillText(st.gateOpen ? 'THE WAY OUT IS OPEN' : 'TONIGHT’S ERRAND', p.x + 32, oy + 20);
  ctx.font = '14.5px Georgia, serif'; ctx.fillStyle = C.ink;
  const lines = st.gateOpen
    ? ['Follow the mint light to the', 'moon gate and step through.']
    : ['Gather ' + st.mothsNeed + ' moon-moths to unseal', 'the way out. Oil burns as you walk.'];
  lines.forEach((t, i) => ctx.fillText(t, p.x + 32, oy + 44 + i * 21));
  // Legend + controls.
  const ly = oy + 108;
  ctx.font = '13.5px Georgia, serif'; ctx.fillStyle = C.dim;
  const legend = [
    [C.amber, 'you, with the lantern'],
    ['#ffe9a8', 'moon-moth — opens the gate'],
    ['#ff9d45', 'oil flask — refills the light'],
    [C.mint, 'the way out'],
  ];
  legend.forEach(([color, text], i) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(p.x + 30, ly + i * 23, 5, 0, 7); ctx.fill();
    ctx.fillStyle = C.dim; ctx.fillText(text, p.x + 46, ly + i * 23 + 1);
  });
  ctx.font = 'italic 13px Georgia, serif'; ctx.fillStyle = C.faint;
  ctx.fillText('WASD / arrows walk · click a tile to stroll there', p.x + 18, 578);
  // Buttons.
  for (const b of buttonRects(st)) {
    const hover = st.hoverButton === b.id;
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = hover ? 'rgba(53,112,138,.95)' : 'rgba(24,42,80,.95)'; ctx.fill();
    ctx.strokeStyle = hover ? C.wallTop : C.panelEdge; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 14.5px Georgia, serif'; ctx.fillStyle = C.ink;
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 16);
    ctx.font = 'italic 11.5px Georgia, serif'; ctx.fillStyle = C.dim;
    ctx.fillText(b.sub, b.x + b.w / 2, b.y + 32);
    ctx.textAlign = 'left';
  }
}

function drawTitle(ctx, st, now) {
  ctx.fillStyle = 'rgba(5,9,24,.45)';
  ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
  const bx = 150, by = 168, bw = 620, bh = 424;
  roundRect(ctx, bx, by, bw, bh, 26);
  const g = ctx.createLinearGradient(bx, by, bx, by + bh);
  g.addColorStop(0, 'rgba(20,36,78,.96)'); g.addColorStop(1, 'rgba(10,18,44,.96)');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,107,.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  drawMoth(ctx, bx + 56, by + 66, 44, now, 1.3);
  drawMoth(ctx, bx + bw - 56, by + 66, 44, now, 4.1);
  ctx.font = 'bold 58px Georgia, serif'; ctx.fillStyle = C.ink;
  ctx.shadowColor = 'rgba(255,180,80,.55)'; ctx.shadowBlur = 22;
  ctx.fillText('LANTERN MAZE', bx + bw / 2, by + 76);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 19px Georgia, serif'; ctx.fillStyle = C.amber;
  ctx.fillText('carry the light home, one garden at a time', bx + bw / 2, by + 120);
  ctx.font = '17px Georgia, serif'; ctx.fillStyle = C.dim;
  const how = [
    'The moon gate — your way out — is sealed with vines.',
    'Gather the moon-moths scattered through the maze to unseal it,',
    'mind your lantern oil, and watch the map fill in as you explore.',
    'Every run is timed and every step is counted. Beat par for 3 stars.',
  ];
  how.forEach((t, i) => ctx.fillText(t, bx + bw / 2, by + 168 + i * 27));
  ctx.font = 'bold 16px Georgia, serif'; ctx.fillStyle = C.ink;
  ctx.fillText('WASD / arrow keys to walk · click any tile to stroll there', bx + bw / 2, by + 292);
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = C.dim;
  ctx.fillText('H hint (−150) · R new maze · M sound · N skip level', bx + bw / 2, by + 320);
  const pulse = 0.75 + 0.25 * Math.sin(now / 380);
  roundRect(ctx, bx + bw / 2 - 170, by + 344, 340, 52, 26);
  ctx.fillStyle = 'rgba(255,157,69,' + pulse.toFixed(3) + ')'; ctx.fill();
  ctx.font = 'bold 21px Georgia, serif'; ctx.fillStyle = '#2a1602';
  ctx.fillText('▶  BEGIN — LEVEL 1', bx + bw / 2, by + 371);
}

function drawWin(ctx, st, now) {
  ctx.fillStyle = 'rgba(5,9,24,.5)';
  ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
  const bx = 250, by = 150, bw = 560, bh = 460;
  roundRect(ctx, bx, by, bw, bh, 26);
  const g = ctx.createLinearGradient(bx, by, bx, by + bh);
  g.addColorStop(0, 'rgba(16,58,52,.97)'); g.addColorStop(1, 'rgba(9,26,44,.97)');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = C.mint; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 40px Georgia, serif'; ctx.fillStyle = '#eafff4';
  ctx.shadowColor = 'rgba(125,255,200,.6)'; ctx.shadowBlur = 18;
  ctx.fillText('You carried the light home!', bx + bw / 2, by + 58);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 17px Georgia, serif'; ctx.fillStyle = C.dim;
  ctx.fillText('Level ' + st.level + ' · ' + LEVEL_NAMES[Math.min(st.level - 1, LEVEL_NAMES.length - 1)] + ' — cleared', bx + bw / 2, by + 94);
  // Stars.
  for (let i = 0; i < 3; i++) {
    const sx = bx + bw / 2 + (i - 1) * 84, sy = by + 152;
    const lit = i < st.stars;
    ctx.font = '54px Georgia, serif';
    ctx.fillStyle = lit ? '#ffd97a' : 'rgba(140,160,200,.35)';
    if (lit) { ctx.shadowColor = '#ffc46b'; ctx.shadowBlur = 18; }
    ctx.fillText('★', sx, sy);
    ctx.shadowBlur = 0;
  }
  const rows = [
    ['TIME', formatTime(st.time), 'par ' + formatTime(st.parTime)],
    ['STEPS', String(st.steps), 'par ' + st.parSteps + ' steps'],
    ['MOTHS', st.mothsGot + ' / ' + st.mothsNeed, 'gate unsealed'],
    ['MAP FILLED', Math.round(100 * st.explored.size / (st.maze.cols * st.maze.rows)) + '%', 'of the garden'],
    ['SCORE', String(st.score), st.hintsUsed ? st.hintsUsed + ' hint(s) used' : 'no hints — pure nose'],
  ];
  rows.forEach(([label, value, note], i) => {
    const y = by + 214 + i * 38;
    ctx.textAlign = 'left'; ctx.font = 'bold 13px Georgia, serif'; ctx.fillStyle = C.faint;
    ctx.fillText(label, bx + 90, y);
    ctx.font = 'bold 23px Georgia, serif'; ctx.fillStyle = C.ink;
    ctx.fillText(value, bx + 230, y);
    ctx.font = 'italic 14px Georgia, serif'; ctx.fillStyle = C.dim;
    ctx.fillText(note, bx + 350, y);
  });
  ctx.textAlign = 'center';
  const pulse = 0.78 + 0.22 * Math.sin(now / 380);
  roundRect(ctx, bx + bw / 2 - 190, by + bh - 72, 380, 50, 25);
  ctx.fillStyle = 'rgba(125,255,200,' + pulse.toFixed(3) + ')'; ctx.fill();
  ctx.font = 'bold 20px Georgia, serif'; ctx.fillStyle = '#06301f';
  ctx.fillText('▶  NEXT GARDEN — LEVEL ' + (st.level + 1), bx + bw / 2, by + bh - 46);
}

export function drawGame(ctx, st, now) {
  drawBackdrop(ctx, now);
  drawFloor(ctx, st);
  drawHintPath(ctx, st, now);
  drawPickups(ctx, st, now);
  drawWalls(ctx, st);
  drawGate(ctx, st, now);
  drawKeeper(ctx, st, now);
  drawParticles(ctx, st);
  drawMinimap(ctx, st, now);
  drawHud(ctx, st);
  if (st.toast && now < st.toastUntil) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'italic bold 26px Georgia, serif';
    ctx.fillStyle = 'rgba(6,12,30,.75)';
    const w = ctx.measureText(st.toast).width + 44;
    roundRect(ctx, LAYOUT.maze.x + LAYOUT.maze.w / 2 - w / 2, 104, w, 44, 22); ctx.fill();
    ctx.fillStyle = C.amber;
    ctx.fillText(st.toast, LAYOUT.maze.x + LAYOUT.maze.w / 2, 127);
  }
  if (st.screen === 'title') drawTitle(ctx, st, now);
  if (st.screen === 'win') drawWin(ctx, st, now);
}
