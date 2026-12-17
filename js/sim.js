// Sector Command — pure game simulation (no three.js). Fixed 20 Hz steps.
export const MAP = 264, CELL = 6, N = 88, SQ2 = Math.SQRT2, STEP = 0.05, POPCAP = 90;
export const UT = {
  worker:  { hp: 45,  spd: 10,  cost: [50, 0],    time: 5,  r: 0.8 },
  trooper: { hp: 90,  spd: 9,   cost: [45, 25],   time: 6,  r: 0.8, dmg: 9,  rng: 9,  rof: 1.0, tier: 1 },
  raider:  { hp: 75,  spd: 17,  cost: [50, 40],   time: 7,  r: 1.1, dmg: 8,  rng: 6,  rof: 0.8, tier: 1 },
  mech:    { hp: 250, spd: 7,   cost: [95, 85],   time: 10, r: 1.5, dmg: 16, rng: 10, rof: 1.3, tier: 2 },
  siege:   { hp: 130, spd: 6,   cost: [120, 130], time: 13, r: 1.4, dmg: 45, rng: 22, rof: 3.2, tier: 3, splash: 4 },
};
export const BT = {
  hq:        { hp: 2400, r: 6,   cost: [0, 0],    bt: 1,  dmg: 8,  rng: 14, rof: 1.0 },
  extractor: { hp: 380,  r: 2.6, cost: [75, 0],   bt: 10 },
  factory:   { hp: 850,  r: 4.2, cost: [150, 0],  bt: 16 },
  bunker:    { hp: 750,  r: 2.4, cost: [90, 30],  bt: 12, dmg: 7,  rng: 11, rof: 0.9 },
  turret:    { hp: 480,  r: 2.2, cost: [120, 80], bt: 14, dmg: 17, rng: 17, rof: 1.1, tier: 2 },
  lab:       { hp: 650,  r: 3.2, cost: [150, 100],bt: 16 },
};
const MULT = {
  trooper: { mech: 2, raider: 0.6, siege: 1.3, bld: 0.5 },
  raider:  { trooper: 2, worker: 2.5, siege: 2.5, mech: 0.45, bld: 0.35 },
  mech:    { raider: 2.3, trooper: 0.8, siege: 1.2, bld: 0.8 },
  siege:   { bld: 3.2, raider: 0.35, trooper: 0.7, mech: 0.8, worker: 0.6 },
  turret:  { raider: 1.2 }, bunker: {}, hq: {},
};
export const mult = (a, d) => { const t = MULT[a] || {}; const k = d.kind === 'bld' ? 'bld' : d.type; return t[k] ?? 1; };
export const TIER_COST = { 2: [200, 150, 22], 3: [320, 280, 30] };
export const COUNTER = { mech: 'trooper', trooper: 'raider', raider: 'mech', siege: 'raider', worker: 'raider' };
export const ORDERS = ['rush', 'raid', 'hold', 'push', 'counter'];
export const STANCES = ['boom', 'turtle', 'tech', 'war'];

export function uv(team, u, v) { if (team === 1) { u = -u; v = -v; } return { x: (u + v) / SQ2, z: (v - u) / SQ2 }; }
export function toUV(team, x, z) { let u = (x - z) / SQ2, v = (x + z) / SQ2; if (team === 1) { u = -u; v = -v; } return { u, v }; }
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- terrain grid ----------
export const blocked = new Uint8Array(N * N);
const ci = (x) => Math.max(0, Math.min(N - 1, Math.floor((x + MAP) / CELL)));
export const cellIdx = (x, z) => ci(z) * N + ci(x);
export const cellC = (i) => -MAP + (i + 0.5) * CELL;
// Big map layout in team-0 frame (u: from blue base toward red base, v: across). Everything is mirrored for fairness.
const RIDGES = [[200, 6.5, [[0, 13], [110, 13], [-110, 13]]], [90, 6.5, [[45, 11], [-45, 11], [205, 16], [-205, 16]]]];
const BL = [[0, 32, 10], [0, -32, 10], [-150, 62, 12], [-150, -62, 12], [-40, 112, 14], [-40, -112, 14], [-255, 130, 10], [-255, -130, 10], [-120, 240, 12], [-120, -240, 12], [-292, 78, 8], [-292, -78, 8]];
const mir = (a) => [...a, ...a.map(([u, v, ...r]) => [-u, -v, ...r])];
export const BLOBS = mir(BL);
export const CRATERS = mir([[-110, 0, 16], [-185, 175, 12], [-30, -150, 11], [-268, -20, 8], [-60, 60, 9]]);
export const LANDMARKS = mir([[-200, 30, 0], [-200, -30, 1], [-90, 64, 2], [-90, -64, 0], [0, 50, 1], [0, -50, 2], [-150, 62, 0], [-150, -62, 1]]);
export const RIDGE_INFO = RIDGES;
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = cellC(i), z = cellC(j), u = (x - z) / SQ2, v = (x + z) / SQ2; let b = false;
  if (i === 0 || j === 0 || i === N - 1 || j === N - 1) b = true;
  for (const [ru, hw, gaps] of RIDGES) for (const s of [-1, 1]) if (Math.abs(u - s * ru) < hw) { if (!gaps.some(([gv, gw]) => Math.abs(v - gv) < gw)) b = true; }
  for (const [bu, bv, r] of BLOBS) if (Math.hypot(u - bu, v - bv) < r) b = true;
  blocked[j * N + i] = b ? 1 : 0;
}
export const blockedAt = (x, z) => x < -MAP + 1 || z < -MAP + 1 || x > MAP - 1 || z > MAP - 1 || blocked[cellIdx(x, z)] === 1;
const fcache = new Map(); export const STAT = { fields: 0, steer: 0 };
function freeCell(t) {
  if (!blocked[t]) return t;
  const ti = t % N, tj = (t / N) | 0;
  for (let r = 1; r < 6; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    const i = ti + di, j = tj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; if (!blocked[j * N + i]) return j * N + i;
  }
  return t;
}
const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
function field(t) {
  let f = fcache.get(t); if (f) { fcache.delete(t); fcache.set(t, f); return f; }
  f = new Float64Array(N * N).fill(1e9); f[t] = 0; STAT.fields++;
  const heap = [[0, t]];
  const push = (n) => { heap.push(n); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  while (heap.length) {
    const [d, c] = pop(); if (d > f[c]) continue; const i = c % N, j = (c / N) | 0;
    for (const [di, dj, w] of NB) {
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue; const n = nj * N + ni; if (blocked[n]) continue;
      if (di && dj && (blocked[j * N + ni] || blocked[nj * N + i])) continue;
      const nd = d + w; if (nd < f[n]) { f[n] = nd; push([nd, n]); }
    }
  }
  if (fcache.size > 160) fcache.delete(fcache.keys().next().value);
  fcache.set(t, f); return f;
}
function los(x0, z0, x1, z1) {
  const d = Math.hypot(x1 - x0, z1 - z0); if (d > 110) return false; const n = Math.ceil(d / 3);
  for (let k = 1; k < n; k++) { const f = k / n; if (blockedAt(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f)) return false; }
  return true;
}
function steer(x, z, gx, gz) {
  const d = Math.hypot(gx - x, gz - z); if (d < 0.01) return [0, 0];
  if (los(x, z, gx, gz)) return [(gx - x) / d, (gz - z) / d];
  const gi = Math.min(N - 2, Math.max(1, Math.floor(ci(gx) / 3) * 3 + 1)), gj = Math.min(N - 2, Math.max(1, Math.floor(ci(gz) / 3) * 3 + 1));
  const f = field(freeCell(d < 40 ? cellIdx(gx, gz) : gj * N + gi)); const c = cellIdx(x, z); STAT.steer++; const i = c % N, j = (c / N) | 0;
  let best = -1, bv = f[c];
  for (const [di, dj] of NB) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue; const n = nj * N + ni; if (blocked[n]) continue; if (di && dj && (blocked[j * N + ni] || blocked[nj * N + i])) continue; if (f[n] < bv) { bv = f[n]; best = n; } }
  if (best < 0) return [(gx - x) / d, (gz - z) / d];
  const tx = cellC(best % N), tz = cellC((best / N) | 0); const dd = Math.hypot(tx - x, tz - z) || 1;
  return [(tx - x) / dd, (tz - z) / dd];
}
const angLerp = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };
function moveToward(u, gx, gz, dt, spdMul = 1) {
  u.sT = (u.sT || 0) - dt;
  if (u.sT <= 0 || !u.sd || Math.abs(u.sgx - gx) + Math.abs(u.sgz - gz) > 3) { u.sd = steer(u.x, u.z, gx, gz); u.sT = 0.2 + Math.random() * 0.1; u.sgx = gx; u.sgz = gz; }
  const near = Math.hypot(gx - u.x, gz - u.z); let [dx, dz] = u.sd; if (near < 6) { dx = (gx - u.x) / (near || 1); dz = (gz - u.z) / (near || 1); }
  if (!dx && !dz) return;
  const s = UT[u.type].spd * spdMul * dt; const nx = u.x + dx * s, nz = u.z + dz * s;
  if (!blockedAt(nx, nz)) { u.x = nx; u.z = nz; } else if (!blockedAt(nx, u.z)) u.x = nx; else if (!blockedAt(u.x, nz)) u.z = nz;
  u.face = angLerp(u.face, Math.atan2(dx, dz), 0.25); u.moving = true;
}

// ---------- setup ----------
const PATCHES = [ // team-frame u,v
  { k: 'home', type: 'metal', u: -309, v: 9, n: 5, amt: 600 }, { k: 'home', type: 'energy', u: -309, v: -9, n: 3, amt: 600 },
  { k: 'nat', type: 'metal', u: -262, v: 62, n: 5, amt: 800 }, { k: 'nat', type: 'energy', u: -262, v: -62, n: 4, amt: 800 },
  { k: 'fwd', type: 'metal', u: -168, v: 0, n: 4, amt: 900 },
  { k: 'mid', type: 'metal', u: -150, v: 125, n: 4, amt: 900 }, { k: 'mid', type: 'energy', u: -150, v: -125, n: 4, amt: 900 },
  { k: 'out', type: 'metal', u: -60, v: 232, n: 4, amt: 1000 }, { k: 'out', type: 'energy', u: -60, v: -232, n: 4, amt: 1000 },
  { k: 'front', type: 'energy', u: -55, v: 0, n: 3, amt: 900 },
];
export function newGame(opts = {}) {
  fcache.clear();
  const G = { t: 0, ents: [], nodes: [], patches: [], fx: [], shells: [], over: null, nid: 1, teams: [], intel: { mix: {}, def: 0 },
    stats: { mined: [0, 0], built: [0, 0], shots: [0, 0], dmg: [0, 0], kills: [0, 0], trained: [0, 0] }, opts };
  for (const team of [0, 1]) {
    const T = { id: team, m: 400, e: 200, tier: 1, research: null, stance: 'boom', counterReq: null, govT: 0.5, cmdT: 0, brainT: 1, plan: null, planT: 0, hq: null,
      ai: team === 1 || !!opts.autoPlayer, cmds: [0, 1, 2].map(i => ({ i, order: i === 2 ? 'counter' : 'hold', flag: null, prio: false, stage: 0, n: 0, cen: null, goal: null, seen: {} })) };
    G.teams.push(T);
    for (const p of PATCHES) addPatch(G, p.type, p.k, uv(team, p.u, p.v), p.n, p.amt, team);
  }
  addPatch(G, 'rare', 'center', { x: 0, z: 0 }, 4, 1800, -1);
  addPatch(G, 'rare', 'side', uv(0, 0, 170), 3, 1400, -1);
  addPatch(G, 'rare', 'side', uv(0, 0, -170), 3, 1400, -1);
  for (const team of [0, 1]) {
    const T = G.teams[team]; const p = uv(team, -320, 0);
    const hq = spawnBld(G, team, 'hq', p.x, p.z, true); T.hq = hq;
    for (let k = 0; k < 5; k++) { const a = k * 1.25; spawnUnit(G, team, 'worker', p.x + Math.cos(a) * 8, p.z + Math.sin(a) * 8); }
    for (let k = 0; k < 2; k++) { const q = uv(team, -306, (k - 0.5) * 4); spawnUnit(G, team, 'trooper', q.x, q.z, k); }
  }
  if (opts.enemyPlan) G.teams[1].forcePlan = opts.enemyPlan;
  return G;
}
function addPatch(G, type, k, c, n, amt, home) {
  const P = { id: G.patches.length, type, k, x: c.x, z: c.z, home, nodes: [] };
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4, r = n === 1 ? 0 : (type === 'rare' ? 3.6 : 3);
    const nd = { id: G.nodes.length, patch: P, type, x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, amt, max: amt, r: type === 'rare' ? 1.4 : 1.0, dead: false, rot: Math.random() * 6 };
    P.nodes.push(nd); G.nodes.push(nd);
  }
  G.patches.push(P);
}
export function spawnUnit(G, team, type, x, z, cmd = -1) {
  const T = UT[type]; const up = type !== 'worker' && G.teams[team].tier >= 3 ? 1.2 : 1;
  const e = { id: G.nid++, kind: 'unit', team, type, x, z, px: x, pz: z, hp: T.hp * up, max: T.hp * up, cd: 0, tgt: null, rt: Math.random() * 0.4,
    face: team ? Math.PI * 0.75 : -Math.PI * 0.25, cmd, goal: null, anchor: null, leash: 0, retreat: false, prefW: false, job: null, st: 'idle',
    carry: 0, carryE: 0, mt: 0, flee: 0, lastHit: -9, moving: false, r: T.r, dead: false, born: G.t };
  G.ents.push(e); return e;
}
export function spawnBld(G, team, type, x, z, done) {
  const B = BT[type]; const hq = G.teams[team].hq;
  const face = Math.atan2(-x, -z) + (Math.random() - 0.5) * 0.3;
  const e = { id: G.nid++, kind: 'bld', team, type, x, z, r: B.r, max: B.hp, hp: done ? B.hp : B.hp * 0.1, prog: done ? 1 : 0, done, queue: [], qt: 0, cd: 0, rt: 0, tgt: null,
    face, lastHit: -9, dead: false };
  G.ents.push(e); return e;
}

// ---------- combat ----------
function kill(G, t, a) {
  if (t.dead) return; t.dead = true;
  G.fx.push({ k: 'boom', x: t.x, z: t.z, s: t.kind === 'bld' ? (t.type === 'hq' ? 4 : 2.2) : (t.type === 'mech' ? 1.4 : 0.9), team: t.team, bld: t.kind === 'bld' });
  if (a) G.stats.kills[a.team]++;
  if (t.type === 'hq') G.over = t.team === 0 ? 'lose' : 'win';
}
function damage(G, a, t, amt) {
  if (t.dead) return; const d = amt * mult(a.type, t); t.hp -= d; t.lastHit = G.t; G.stats.dmg[a.team] += d;
  if (t.hp <= 0) kill(G, t, a);
}
const hgt = (e) => e.kind === 'bld' ? ({ hq: 5, turret: 3.2, bunker: 1.9 }[e.type] || 2) : ({ worker: 1.2, trooper: 1.4, raider: 1, mech: 3.3, siege: 2 }[e.type]);
function fire(G, a, t) {
  const S = UT[a.type] || BT[a.type]; const up = G.teams[a.team].tier >= 3 ? 1.2 : 1; G.stats.shots[a.team]++;
  if (a.type === 'siege') {
    const d = dist(a, t);
    G.shells.push({ team: a.team, x0: a.x, z0: a.z, x1: t.x + rnd(-1, 1), z1: t.z + rnd(-1, 1), t: 0, dur: 1 + d / 30, dmg: S.dmg * up, a });
    G.fx.push({ k: 'muzzle', x: a.x, z: a.z, y: 2.4 });
  } else {
    damage(G, a, t, S.dmg * up);
    G.fx.push({ k: 'laser', x0: a.x, z0: a.z, y0: hgt(a), x1: t.x + rnd(-0.4, 0.4), z1: t.z + rnd(-0.4, 0.4), y1: hgt(t) * 0.7, team: a.team, big: a.type === 'mech' || a.type === 'turret' || a.type === 'hq' });
  }
}
function acquire(G, u, sight) {
  let best = null, bs = 1e9;
  for (const e of G.ents) {
    if (e.team === u.team || e.dead) continue;
    const d = dist(u, e) - (e.kind === 'bld' ? e.r : 0); if (d > sight) continue;
    if (u.anchor && dist(e, u.anchor) > u.leash) continue;
    let s = d - 7 * (mult(u.type, e) - 1);
    if (e.kind === 'bld') s += u.type === 'siege' ? -12 : (BT[e.type].dmg ? 4 : 9);
    else if (e.type === 'worker') s += u.prefW ? -9 : 5;
    if (u.type === 'siege' && e.kind === 'unit' && d < 6) s += 10;
    if (s < bs) { bs = s; best = e; }
  }
  return best;
}
function unitCombat(G, u, dt) {
  const S = UT[u.type]; u.cd -= dt; u.rt -= dt; u.moving = false;
  if (u.rt <= 0) { u.rt = 0.35 + Math.random() * 0.1; u.tgt = u.retreat ? null : acquire(G, u, S.rng + 8); const rb = repairAt(G, u); u.nearRep = !!rb && dist(u, rb) < rb.r + 10; }
  if (u.nearRep) u.hp = Math.min(u.max, u.hp + (u.retreat ? 9 : 3) * dt);
  let t = u.tgt && !u.tgt.dead ? u.tgt : null;
  if (t) {
    const d = dist(u, t) - (t.kind === 'bld' ? t.r : 0);
    if (d <= S.rng) { u.face = angLerp(u.face, Math.atan2(t.x - u.x, t.z - u.z), 0.35); if (u.cd <= 0) { u.cd = S.rof * rnd(0.9, 1.1); fire(G, u, t); } return; }
    moveToward(u, t.x, t.z, dt); return;
  }
  if (u.goal && dist(u, u.goal) > 1.5) moveToward(u, u.goal.x, u.goal.z, dt, u.retreat ? 1.15 : 1);
}
const REPAIR = { hq: 1, factory: 1, bunker: 1, turret: 1 };
function repairAt(G, u) { let best = null, bd = 1e9; for (const e of G.ents) if (e.kind === 'bld' && e.team === u.team && e.done && !e.dead && REPAIR[e.type]) { const d = dist(u, e); if (d < bd) { bd = d; best = e; } } return best; }
function nearestDrop(G, u) {
  let best = null, bd = 1e9;
  for (const e of G.ents) if (e.kind === 'bld' && e.team === u.team && e.done && !e.dead && (e.type === 'hq' || e.type === 'extractor')) { const d = dist(u, e); if (d < bd) { bd = d; best = e; } }
  return best;
}
function unitWorker(G, u, dt) {
  const T = G.teams[u.team]; u.moving = false;
  if (u.lastHit > G.t - 0.3 && u.flee <= 0) u.flee = 3;
  if (u.flee > 0) { u.flee -= dt; u.st = 'flee'; if (T.hq && !T.hq.dead) moveToward(u, T.hq.x, T.hq.z, dt, 1.1); return; }
  const j = u.job; if (!j) { u.st = 'idle'; return; }
  if (j.k === 'build') {
    const b = j.b; if (b.dead || b.done) { u.job = null; return; }
    if (dist(u, b) - b.r > 1.4) { u.st = 'toBuild'; moveToward(u, b.x, b.z, dt); return; }
    u.st = 'build'; u.face = angLerp(u.face, Math.atan2(b.x - u.x, b.z - u.z), 0.3);
    const dp = dt / BT[b.type].bt; b.prog = Math.min(1, b.prog + dp); b.hp = Math.min(b.max, b.hp + b.max * 0.9 * dp);
    if (b.prog >= 1) { b.done = true; G.stats.built[u.team]++; G.fx.push({ k: 'built', x: b.x, z: b.z, team: b.team }); u.job = null; }
    return;
  }
  const n = j.n;
  if (u.st === 'toDrop') {
    const dp = nearestDrop(G, u); if (!dp) { u.job = null; return; }
    if (dist(u, dp) - dp.r > 1.3) { moveToward(u, dp.x, dp.z, dt); return; }
    T.m += u.carry; T.e += u.carryE; G.stats.mined[u.team] += u.carry + u.carryE; u.carry = u.carryE = 0; u.st = 'toNode';
    if (n.dead) u.job = null; return;
  }
  if (n.dead) { u.job = null; return; }
  if (dist(u, n) - n.r > 1.2) { u.st = 'toNode'; moveToward(u, n.x, n.z, dt); return; }
  u.st = 'mine'; u.face = angLerp(u.face, Math.atan2(n.x - u.x, n.z - u.z), 0.3); u.mt += dt;
  if (u.mt >= 2.4) {
    u.mt = 0; const take = Math.min(10, n.amt); n.amt -= take;
    if (n.type === 'metal') u.carry = take; else if (n.type === 'energy') u.carryE = take; else { u.carry = take; u.carryE = Math.round(take * 0.8); }
    if (n.amt <= 0) n.dead = true; u.st = 'toDrop';
  }
}
function bldUpdate(G, b, dt) {
  const T = G.teams[b.team]; const B = BT[b.type];
  if (!b.done) return;
  if (G.t - b.lastHit > 8) b.hp = Math.min(b.max, b.hp + 3 * dt);
  if (b.queue.length) {
    b.qt += dt; const ty = b.queue[0];
    if (b.qt >= UT[ty].time) {
      b.qt = 0; b.queue.shift(); const off = b.r + 2;
      const x = b.x + Math.sin(b.face) * off + rnd(-1, 1), z = b.z + Math.cos(b.face) * off + rnd(-1, 1);
      const u = spawnUnit(G, b.team, ty, blockedAt(x, z) ? b.x : x, blockedAt(x, z) ? b.z : z, ty === 'worker' ? -1 : assignCmd(G, T));
      G.stats.trained[b.team]++;
      if (u.cmd >= 0) { const c = T.cmds[u.cmd]; if (c.goal) u.goal = { x: c.goal.x + rnd(-3, 3), z: c.goal.z + rnd(-3, 3) }; }
    }
  }
  if (B.dmg) {
    b.cd -= dt; b.rt -= dt;
    if (b.rt <= 0) { b.rt = 0.4; b.tgt = null; let bd = B.rng; for (const e of G.ents) { if (e.team === b.team || e.dead || e.kind !== 'unit') continue; const d = dist(b, e); if (d < bd) { bd = d; b.tgt = e; } } }
    const t = b.tgt; if (t && !t.dead && dist(b, t) <= B.rng + 1) { if (b.type === 'turret') b.face = angLerp(b.face, Math.atan2(t.x - b.x, t.z - b.z), 0.3); if (b.cd <= 0) { b.cd = B.rof; fire(G, b, t); } }
  }
}
export function assignCmd(G, T) {
  const cnt = [0, 0, 0]; for (const e of G.ents) if (e.kind === 'unit' && e.team === T.id && e.cmd >= 0 && !e.dead) cnt[e.cmd]++;
  const pr = T.cmds.filter(c => c.prio); const pool = pr.length ? pr : T.cmds;
  let best = pool[0]; for (const c of pool) if (cnt[c.i] < cnt[best.i]) best = c; return best.i;
}

// ---------- governor (base & economy AI) ----------
const DEF_SPOTS = [[-212, 0], [-298, 0], [-212, 110], [-212, -110], [-250, 62], [-250, -62], [-180, 0], [-160, 125], [-160, -125]];
function defSpot(G, T) {
  const defs = G.ents.filter(e => e.kind === 'bld' && e.team === T.id && !e.dead && BT[e.type].dmg && e.type !== 'hq'); const pts = [];
  if (T.stance !== 'turtle') pts.push(uv(T.id, -298, 0));
  else {
    const ex = G.ents.filter(e => e.kind === 'bld' && e.team === T.id && !e.dead && e.type === 'extractor' && toUV(T.id, e.x, e.z).u > -290);
    DEF_SPOTS.forEach((d, k) => { pts.push(uv(T.id, d[0], d[1])); if (ex[k]) pts.push({ x: ex[k].x, z: ex[k].z }); }); for (const e of ex.slice(DEF_SPOTS.length)) pts.push({ x: e.x, z: e.z });
  }
  const cnt = (p) => defs.filter(d => Math.hypot(d.x - p.x, d.z - p.z) < 14).length;
  for (const lvl of [0, 1]) for (const p of pts) if (cnt(p) <= lvl) return p;
  return pts[0];
}
function findSpot(G, type, cx, cz, rMin, rMax) {
  const r = BT[type].r;
  for (let k = 0; k < 50; k++) {
    const a = Math.random() * Math.PI * 2, d = rnd(rMin, rMax), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (Math.abs(x) > MAP - 6 || Math.abs(z) > MAP - 6) continue;
    let ok = true;
    for (let dx = -r; dx <= r && ok; dx += r) for (let dz = -r; dz <= r && ok; dz += r) if (blockedAt(x + dx, z + dz)) ok = false;
    if (!ok) continue;
    for (const e of G.ents) if (e.kind === 'bld' && !e.dead && Math.hypot(e.x - x, e.z - z) < e.r + r + 2.2) { ok = false; break; }
    if (!ok) continue;
    for (const n of G.nodes) if (!n.dead && Math.hypot(n.x - x, n.z - z) < r + n.r + 1.6) { ok = false; break; }
    if (ok) return { x, z };
  }
  return null;
}
function served(G, team, n) { for (const e of G.ents) if (e.kind === 'bld' && e.team === team && !e.dead && (e.type === 'hq' || e.type === 'extractor') && Math.hypot(e.x - n.x, e.z - n.z) < 20) return e; return null; }
const EXP_ORDER = ['home', 'nat', 'fwd', 'mid', 'out', 'front', 'side', 'center'];
function nextExtractorSpot(G, T) {
  const hq = T.hq;
  const cands = G.patches.filter(p => p.nodes.some(n => !n.dead) && (p.home === T.id || p.home === -1) && !served(G, T.id, p.nodes.find(n => !n.dead) || p))
    .filter(p => !G.ents.some(e => e.kind === 'bld' && e.team !== T.id && !e.dead && Math.hypot(e.x - p.x, e.z - p.z) < 30))
    .sort((a, b) => (EXP_ORDER.indexOf(a.k) - EXP_ORDER.indexOf(b.k)) * 100 + Math.hypot(a.x - hq.x, a.z - hq.z) - Math.hypot(b.x - hq.x, b.z - hq.z));
  for (const p of cands) {
    const toHq = Math.atan2(hq.z - p.z, hq.x - p.x);
    for (let k = 0; k < 12; k++) { const a = toHq + rnd(-1.2, 1.2), d = rnd(5.5, 8); const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; const s = findSpot(G, 'extractor', x, z, 0, 1.5); if (s) return s; }
  }
  return null;
}
function canPay(T, c) { return T.m >= c[0] && T.e >= c[1]; }
function pay(T, c) { T.m -= c[0]; T.e -= c[1]; }
function tryBuild(G, T, type, my) {
  const B = BT[type]; if (B.tier && T.tier < B.tier) return 'skip'; if (!canPay(T, B.cost)) return 'wait';
  const hq = T.hq; let s = null;
  if (type === 'extractor') s = nextExtractorSpot(G, T);
  else if (type === 'bunker' || type === 'turret') { const p = defSpot(G, T); s = p && findSpot(G, type, p.x, p.z, 2, 9); } else { const back = uv(T.id, -336, 0); const mid = { x: (hq.x * 2 + back.x) / 3, z: (hq.z * 2 + back.z) / 3 }; s = findSpot(G, type, mid.x, mid.z, 10, 24); }
  if (!s) return 'skip';
  pay(T, B.cost); spawnBld(G, T.id, type, s.x, s.z, false); return 'ok';
}
function pickUnit(G, T) {
  const av = ['trooper', 'raider']; if (T.tier >= 2) av.push('mech'); if (T.tier >= 3) av.push('siege');
  if (T.counterReq && av.includes(T.counterReq) && Math.random() < 0.65) return T.counterReq;
  if (T.tier >= 3 && T.cmds.some(c => c.order === 'push') && Math.random() < 0.3) return 'siege';
  if (T.cmds.some(c => c.order === 'raid' || c.order === 'rush') && Math.random() < 0.35) return 'raider';
  const w = av.map(t => ({ trooper: 3, raider: 2, mech: 2.2, siege: 1 }[t])); let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < av.length; i++) { r -= w[i]; if (r <= 0) return av[i]; } return 'trooper';
}
function govTick(G, T) {
  const me = T.id, hq = T.hq; if (!hq || hq.dead) return;
  const mine = G.ents.filter(e => e.team === me && !e.dead);
  const W = mine.filter(e => e.kind === 'unit' && e.type === 'worker'), army = mine.filter(e => e.kind === 'unit' && e.type !== 'worker');
  const blds = mine.filter(e => e.kind === 'bld'); const cnt = (t) => blds.filter(b => b.type === t).length;
  const my = { ext: cnt('extractor'), fac: cnt('factory'), bunk: cnt('bunker'), tur: cnt('turret'), lab: cnt('lab'), def: cnt('bunker') + cnt('turret') };
  const pending = blds.filter(b => !b.done); const S = T.stance; const pop = W.length + army.length;
  const queued = blds.reduce((a, b) => a + b.queue.length, 0);
  // research
  const lab = blds.find(b => b.type === 'lab' && b.done);
  if (T.research) { if (lab) { T.research.t += 1; if (T.research.t >= T.research.dur) { T.tier = T.research.to; T.research = null; G.fx.push({ k: 'tier', team: me, tier: T.tier });
        if (T.tier === 3) for (const u of army) { u.max *= 1.2; u.hp *= 1.2; } } } }
  let saving = false;
  if (lab && !T.research && T.tier < 3) {
    const c = TIER_COST[T.tier + 1]; const want = S === 'tech' || S === 'turtle' && T.tier === 1 || (S === 'boom' && W.length >= 20) || (S === 'war' && my.fac >= 3) || T.m > c[0] + 250;
    if (want) { if (canPay(T, c)) { pay(T, c); T.research = { to: T.tier + 1, t: 0, dur: c[2] }; } else if (S === 'tech') saving = true; }
  }
  // workers
  const wantW = { boom: 32, turtle: 18, tech: 20, war: 16 }[S] + (T.ai ? 4 : 0);
  if (W.length + hq.queue.length < wantW && hq.queue.length < 2 && pop + queued < POPCAP && !(saving && W.length >= 12) && canPay(T, UT.worker.cost)) { pay(T, UT.worker.cost); hq.queue.push('worker'); }
  // buildings
  const capW = G.nodes.reduce((a, n) => a + (!n.dead && served(G, me, n) ? (n.type === 'rare' ? 4 : 3) : 0), 0);
  let expanded = false;
  if (pending.length < 2 && W.length + 2 > capW && !pending.some(b => b.type === 'extractor') && !saving) { const r = tryBuild(G, T, 'extractor', my); expanded = r === 'ok' || r === 'wait'; }
  if (pending.length < 2 && !expanded) {
    const L = {
      boom: [['extractor', 2], ['factory', 1], ['extractor', 4], ['lab', 1, W.length >= 16], ['extractor', 6], ['factory', 2, W.length >= 24], ['extractor', 9], ['bunker', 1]],
      turtle: [['bunker', 2], ['factory', 1], ['extractor', 2], ['lab', 1], ['bunker', 4], ['turret', 4], ['extractor', 4], ['turret', 8], ['bunker', 8], ['factory', 2], ['extractor', 5]],
      tech: [['lab', 1], ['extractor', 2], ['factory', 1], ['turret', 1], ['factory', 2, T.tier >= 2], ['extractor', 3]],
      war: [['factory', 2], ['extractor', 2], ['factory', 3], ['lab', 1], ['factory', 4, T.tier >= 2], ['extractor', 4]],
    }[S];
    const have = { extractor: my.ext, factory: my.fac, bunker: my.bunk, turret: my.tur, lab: my.lab };
    for (const [ty, n, cond] of L) {
      if (cond === false || have[ty] >= n) continue; if (saving && ty !== 'lab') break;
      const r = tryBuild(G, T, ty, my); if (r === 'ok' || r === 'wait') break;
    }
  }
  // units
  const trainOk = S === 'war' || (S === 'boom' && (army.length < 6 || T.m > 450)) || (S === 'turtle' && (army.length < 14 || T.m > 350)) || (S === 'tech' && (army.length < 4 || T.tier >= 3 || (T.tier >= 2 && T.m > 400)));
  if (trainOk && !saving) for (const f of blds) {
    if (f.type !== 'factory' || !f.done || f.queue.length >= 2 || pop + queued >= POPCAP) continue;
    const ty = pickUnit(G, T); if (canPay(T, UT[ty].cost)) { pay(T, UT[ty].cost); f.queue.push(ty); } else if (canPay(T, UT.trooper.cost) && S === 'war') { pay(T, UT.trooper.cost); f.queue.push('trooper'); }
  }
  // jobs
  const idle = W.filter(w => !w.job && w.flee <= 0);
  for (const b of pending) {
    const need = (b.type === 'factory' || b.type === 'lab' ? 3 : 2) - W.filter(w => w.job && w.job.b === b).length;
    for (let k = 0; k < need; k++) {
      let pool = idle.length ? idle : W.filter(w => w.job && w.job.k === 'gather' && !w.carry && !w.carryE && w.flee <= 0);
      if (!pool.length) break; pool.sort((a, c) => dist(a, b) - dist(c, b)); const w = pool[0]; w.job = { k: 'build', b }; w.st = 'toBuild';
      const ix = idle.indexOf(w); if (ix >= 0) idle.splice(ix, 1);
    }
  }
  if (idle.length) {
    const on = new Map(); for (const w of W) if (w.job && w.job.k === 'gather') on.set(w.job.n, (on.get(w.job.n) || 0) + 1);
    const nodes = G.nodes.filter(n => !n.dead && served(G, me, n));
    const wantE = T.e < T.m * 0.55;
    for (const w of idle) {
      let best = null, bs = 1e9;
      for (const n of nodes) { const c = on.get(n) || 0; if (c >= (n.type === 'rare' ? 4 : 3)) continue;
        const s = c * 12 + dist(w, n) * 0.3 - ((wantE ? n.type !== 'metal' : n.type !== 'energy') ? 10 : 0) - (n.type === 'rare' ? 6 : 0); if (s < bs) { bs = s; best = n; } }
      if (best) { w.job = { k: 'gather', n: best }; w.st = 'toNode'; on.set(best, (on.get(best) || 0) + 1); }
    }
  }
}

// ---------- commanders ----------
export function holdPoint(team, i) { const p = [[-214, 0], [-214, 110], [-214, -110]][i]; return uv(team, p[0], p[1]); }
function centroid(a) { let x = 0, z = 0; for (const u of a) { x += u.x; z += u.z; } return { x: x / a.length, z: z / a.length }; }
function seenEnemies(G, me) {
  const mineE = G.ents.filter(e => e.team === me && !e.dead); const mix = {}; let def = 0;
  for (const e of G.ents) {
    if (e.team === me || e.dead) continue; if (e.kind === 'bld' && !BT[e.type].dmg) continue;
    let vis = false; for (const m of mineE) if (Math.abs(m.x - e.x) < 34 && Math.abs(m.z - e.z) < 34) { vis = true; break; }
    if (!vis) continue; if (e.kind === 'bld') def++; else if (e.type !== 'worker') mix[e.type] = (mix[e.type] || 0) + 1;
  }
  return { mix, def };
}
function cmdTick(G, T, c, seen) {
  const me = T.id, foe = G.teams[1 - me]; const hq = T.hq, ehq = foe.hq; if (!hq || hq.dead || !ehq) return;
  const units = G.ents.filter(e => e.kind === 'unit' && e.team === me && e.cmd === c.i && !e.dead);
  for (const u of units) {
    if (!u.retreat && u.hp < u.max * 0.35) { u.retreat = true; u.tgt = null; }
    if (u.retreat && u.hp >= u.max * 0.9) u.retreat = false;
    if (u.retreat) { const rb = repairAt(G, u) || hq; const a = u.id * 2.4, rr = rb.r + 4; u.goal = { x: rb.x + Math.cos(a) * rr, z: rb.z + Math.sin(a) * rr }; u.anchor = null; }
  }
  c.n = units.length; const act = units.filter(u => !u.retreat);
  if (!act.length) { c.stage = 0; c.cen = null; c.goal = c.flag || holdPoint(me, c.i); return; }
  const cen = centroid(act); const cu = toUV(me, cen.x, cen.z).u;
  let goal, anchor = null, leash = 0, prefW = false;
  const eb = (pred) => G.ents.filter(e => e.kind === 'bld' && e.team === foe.id && !e.dead && pred(e));
  if (c.order === 'hold') { goal = c.flag || holdPoint(me, c.i); anchor = goal; leash = 32; }
  else if (c.order === 'rush') {
    const rally = holdPoint(me, 0);
    if (c.stage === 0) { goal = rally; if (act.length >= 4 && dist(cen, rally) < 30 || c.flag && act.length >= 3) c.stage = 1; }
    if (c.stage === 1) { if (act.length < 2) { c.stage = 0; goal = rally; } else goal = c.flag || { x: ehq.x, z: ehq.z }; }
    prefW = true;
  }
  else if (c.order === 'raid') {
    let tgt = c.flag;
    if (!tgt) {
      const defs = eb(e => BT[e.type].dmg && e.type !== 'hq');
      const exts = eb(e => e.type === 'extractor' && !defs.some(d => dist(d, e) < 16)).sort((a, b) => dist(b, ehq) - dist(a, ehq));
      if (exts.length) tgt = exts[0];
      else { const ws = G.ents.filter(e => e.kind === 'unit' && e.team === foe.id && e.type === 'worker' && !e.dead).sort((a, b) => dist(b, ehq) - dist(a, ehq)); tgt = ws[0] || ehq; }
      tgt = { x: tgt.x, z: tgt.z };
    }
    const tv = toUV(me, tgt.x, tgt.z); const s = Math.abs(tv.v) > 20 ? Math.sign(tv.v) : (c.i === 2 ? -1 : 1);
    const wps = [[-200, 110 * s], [-90, 205 * s], [90, 205 * s], [200, 110 * s]].filter(([wu]) => cu < wu - 6 && tv.u > wu + 6);
    goal = wps.length ? uv(me, wps[0][0], wps[0][1]) : tgt; prefW = true;
  } else if (c.order === 'push') {
    const rally = uv(me, -225, 0); const need = c.flag ? 4 : (T.tier >= 3 ? 8 : 6);
    if (c.stage === 0) { goal = rally; if (act.length >= need && dist(cen, rally) < 26) c.stage = 1; }
    if (c.stage === 1) {
      if (act.length < Math.max(3, need * 0.4)) { c.stage = 0; goal = rally; }
      else if (c.flag) goal = c.flag;
      else { const defs = eb(e => BT[e.type].dmg && e.type !== 'hq').sort((a, b) => dist(a, cen) - dist(b, cen)); const t = defs[0] && dist(defs[0], cen) < 70 ? defs[0] : ehq; goal = { x: t.x, z: t.z }; }
    }
  } else { // counter
    let best = null, bn = 0; for (const k in seen.mix) if (seen.mix[k] > bn) { bn = seen.mix[k]; best = k; }
    T.counterReq = best ? COUNTER[best] : (seen.def >= 3 && T.tier >= 3 ? 'siege' : T.counterReq);
    const threats = G.ents.filter(e => e.kind === 'unit' && e.team === foe.id && !e.dead && e.type !== 'worker' && toUV(me, e.x, e.z).u < -110).sort((a, b) => dist(a, hq) - dist(b, hq));
    if (threats.length) goal = { x: threats[0].x, z: threats[0].z }; else { goal = c.flag || holdPoint(me, 0); anchor = goal; leash = 40; }
  }
  c.goal = goal; c.cen = cen;
  act.forEach((u, k) => { const a = k * 2.4, r = 1.7 * Math.sqrt(k); u.goal = { x: goal.x + Math.cos(a) * r, z: goal.z + Math.sin(a) * r }; u.anchor = anchor; u.leash = leash; u.prefW = prefW; });
}

// ---------- enemy brain (picks AoE-style strategies and adapts) ----------
const PLANS = {
  rush:   { s: 'war',    c: ['rush', 'rush', 'hold'] },
  boom:   { s: 'boom',   c: ['hold', 'hold', 'counter'] },
  turtle: { s: 'turtle', c: ['hold', 'hold', 'counter'] },
  tech:   { s: 'tech',   c: ['hold', 'counter', 'hold'] },
};
const pow = (G, team) => G.ents.reduce((a, e) => a + (e.team === team && !e.dead && e.kind === 'unit' && e.type !== 'worker' ? ({ trooper: 1, raider: 1, mech: 2.5, siege: 2 }[e.type]) * e.hp / e.max : 0), 0);
function setOrders(T, s, c) { T.stance = s; c.forEach((o, i) => { if (T.cmds[i].order !== o) { T.cmds[i].order = o; T.cmds[i].stage = 0; } }); }
function brainTick(G, T) {
  const foe = G.teams[1 - T.id];
  if (!T.plan) { const keys = Object.keys(PLANS); T.plan = T.forcePlan || keys[(Math.random() * keys.length) | 0]; T.planT = G.t; }
  const age = G.t - T.planT, my = pow(G, T.id), fp = pow(G, foe.id);
  const wk = (t) => G.ents.filter(e => e.team === t && !e.dead && e.type === 'worker').length;
  const P = PLANS[T.plan]; let s = P.s, c = [...P.c];
  if (T.plan === 'rush' && age > 200) { s = 'war'; c = ['push', 'raid', 'counter']; }
  if (T.plan === 'boom' && age > 240) { s = 'war'; c = ['push', 'raid', 'counter']; }
  if (T.plan === 'turtle' && T.tier >= 3) { s = 'war'; c = ['push', 'push', 'hold']; }
  if (T.plan === 'tech' && T.tier >= 2) { s = 'war'; c = ['push', 'counter', 'hold']; }
  if (fp > my * 1.5 + 3) { s = T.tier >= 2 ? 'turtle' : 'war'; c = ['hold', 'hold', 'counter']; }
  else if (my > fp * 1.4 && my >= 10) { s = 'war'; c = ['push', 'push', 'counter']; }
  const exc = (t) => G.ents.filter(e => e.team === t && !e.dead && e.type === 'extractor').length;
  if (exc(T.id) < exc(foe.id) - 2 && my >= fp * 0.8 && s !== 'turtle') s = 'boom';
  if (wk(foe.id) > wk(T.id) + 6 && c[1] !== 'push') c[1] = 'raid';
  setOrders(T, s, c);
}

// ---------- main step ----------
const hash = new Map();
export function step(G, dt) {
  if (G.over) return; G.t += dt;
  for (const e of G.ents) if (e.kind === 'unit') { e.px = e.x; e.pz = e.z; }
  for (const T of G.teams) {
    if (T.ai && G.t >= T.brainT) { T.brainT = G.t + 20; brainTick(G, T); }
    if (G.t >= T.govT) { T.govT = G.t + 1; govTick(G, T); }
    if (G.t >= T.cmdT) { T.cmdT = G.t + 0.5; const seen = seenEnemies(G, T.id); if (T.id === 0) G.intel = seen; if (!T.cmds.some(c => c.order === 'counter')) T.counterReq = null; for (const c of T.cmds) cmdTick(G, T, c, seen); }
  }
  for (const e of G.ents) { if (e.dead) continue; if (e.kind === 'bld') bldUpdate(G, e, dt); else if (e.type === 'worker') unitWorker(G, e, dt); else unitCombat(G, e, dt); }
  // shells
  for (const s of G.shells) {
    s.t += dt; if (s.t < s.dur) continue; s.done = true; G.fx.push({ k: 'boom', x: s.x1, z: s.z1, s: 0.8, shell: true });
    for (const e of G.ents) { if (e.team === s.team || e.dead) continue; const d = Math.hypot(e.x - s.x1, e.z - s.z1) - (e.kind === 'bld' ? e.r : 0); if (d < 4) damage(G, s.a, e, s.dmg * (d < 1.5 ? 1 : 0.5)); }
  }
  G.shells = G.shells.filter(s => !s.done);
  // separation + building push-out
  hash.clear(); const units = G.ents.filter(e => e.kind === 'unit' && !e.dead);
  for (const u of units) { const k = cellIdx(u.x, u.z); let a = hash.get(k); if (!a) hash.set(k, a = []); a.push(u); }
  for (const u of units) {
    const i0 = ci(u.x), j0 = ci(u.z);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = hash.get((j0 + dj) * N + i0 + di); if (!a) continue;
      for (const o of a) { if (o.id <= u.id) continue; const dx = o.x - u.x, dz = o.z - u.z, d = Math.hypot(dx, dz), m = (u.r + o.r) * 0.9; if (d < m && d > 0.001) { const p = (m - d) * 0.25 / d; const ux = u.x - dx * p, uz = u.z - dz * p, ox = o.x + dx * p, oz = o.z + dz * p; if (!blockedAt(ux, uz)) { u.x = ux; u.z = uz; } if (!blockedAt(ox, oz)) { o.x = ox; o.z = oz; } } }
    }
  }
  for (const b of G.ents) {
    if (b.kind !== 'bld' || b.dead) continue;
    for (const u of units) { const dx = u.x - b.x, dz = u.z - b.z; if (Math.abs(dx) > b.r + 2 || Math.abs(dz) > b.r + 2) continue; const d = Math.hypot(dx, dz), m = b.r + u.r * 0.6; if (d < m && d > 0.01) { const nx = b.x + dx / d * m, nz = b.z + dz / d * m; if (!blockedAt(nx, nz)) { u.x = nx; u.z = nz; } } }
  }
  if (G.ents.some(e => e.dead)) G.ents = G.ents.filter(e => !e.dead);
}
