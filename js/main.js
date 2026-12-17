// Sector Command — renderer, camera, input and icon HUD.
import * as THREE from 'three';
import * as S from './sim.js';
import { buildModel, PARTS, SCALE } from './models.js';
import { Particles } from './particles.js';
import { createSpaceAudio } from './audio.js';
import { ic } from './icons.js';

const Q = new URLSearchParams(location.search);
const coarse = matchMedia('(pointer:coarse)').matches;
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.6 : 1.75));
const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d0a1f'); scene.fog = new THREE.Fog('#0d0a1f', 170, 330);
const camera = new THREE.PerspectiveCamera(45, 1, 1, 700);
scene.add(new THREE.HemisphereLight('#d6e6ff', '#3a2d55', 1.2));
const sun = new THREE.DirectionalLight('#ffffff', 1.7); sun.position.set(-40, 90, 30); scene.add(sun);
const grad = new THREE.DataTexture(new Uint8Array([95, 175, 255]), 3, 1, THREE.RedFormat); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
const outMat = new THREE.MeshBasicMaterial({ color: '#140c1c', side: THREE.BackSide });
const audio = createSpaceAudio();
const CMDC = ['#3ff2ff', '#ffd23f', '#5fe36a'], ENEMYC = '#ff5a5a';
const col = (h) => new THREE.Color(h);

// ---------- instancing helpers ----------
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();
function inst(parts, team, cap, o = {}) {
  const m = buildModel(parts, team, o.outline ?? 0.09);
  const mesh = new THREE.InstancedMesh(m.geo, o.mat || toon, cap); mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh);
  if (o.colors) { for (let i = 0; i < cap; i++) mesh.setColorAt(i, _c.set('#ffffff')); }
  let out = null; if (m.out) { out = new THREE.InstancedMesh(m.out, outMat, cap); out.instanceMatrix = mesh.instanceMatrix; out.frustumCulled = false; out.count = 0; scene.add(out); }
  return { mesh, out, n: 0, cap };
}
function rawInst(geo, mat, cap) { const mesh = new THREE.InstancedMesh(geo, mat, cap); mesh.frustumCulled = false; mesh.count = 0; for (let i = 0; i < cap; i++) mesh.setColorAt(i, _c.set('#ffffff')); scene.add(mesh); return { mesh, out: null, n: 0, cap }; }
function put(I, x, y, z, ry, sx, sy = sx, sz = sx, color) {
  if (I.n >= I.cap) return; _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(sx, sy, sz)); I.mesh.setMatrixAt(I.n, _m);
  if (color) I.mesh.setColorAt(I.n, color); I.n++;
}
function putM(I, m, color) { if (I.n >= I.cap) return; I.mesh.setMatrixAt(I.n, m); if (color) I.mesh.setColorAt(I.n, color); I.n++; }
function fin(I) { I.mesh.count = I.n; if (I.out) I.out.count = I.n; I.mesh.instanceMatrix.needsUpdate = true; if (I.mesh.instanceColor) I.mesh.instanceColor.needsUpdate = true; I.n = 0; }

const U = {}, BD = {}, RES = {};
for (const t of ['worker', 'trooper', 'raider', 'mech', 'siege']) U[t] = [0, 1].map(team => inst(PARTS[t], team, 90));
for (const t of ['hq', 'extractor', 'factory', 'bunker', 'turret', 'lab']) BD[t] = [0, 1].map(team => inst(PARTS[t], team, t === 'hq' ? 1 : 14, { outline: 0.12 }));
for (const t of ['metal', 'energy', 'rare']) RES[t] = inst(PARTS[t], null, 40);
const FLAGS = inst(PARTS.flag, null, 3, { colors: true });
const ringMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false });
const RINGS = rawInst(new THREE.RingGeometry(0.95, 1.3, 20).rotateX(-Math.PI / 2), ringMat, 220);
const MARK = rawInst(new THREE.OctahedronGeometry(1.1, 0), new THREE.MeshToonMaterial({ gradientMap: grad }), 6);
const barMat = new THREE.MeshBasicMaterial({ depthWrite: false, transparent: true });
const BARB = rawInst(new THREE.PlaneGeometry(1, 1), barMat, 260), BARF = rawInst(new THREE.PlaneGeometry(1, 1), barMat.clone(), 260);
BARB.mesh.renderOrder = 5; BARF.mesh.renderOrder = 6;
const glowMat = new THREE.MeshBasicMaterial({ toneMapped: false });
const BOLTS = rawInst(new THREE.BoxGeometry(1, 1, 1), glowMat, 260);
const SHELLS = rawInst(new THREE.BoxGeometry(.7, .7, .7), glowMat, 60);
const BEAMS = rawInst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: .75, toneMapped: false, depthWrite: false }), 160);
const fx = new Particles(scene, 1600, true, 1.6), smoke = new Particles(scene, 700, false, 1.2);

// ---------- terrain ----------
function buildTerrain() {
  const pos = [], cl = [], c = new THREE.Color();
  const hqs = [S.uv(0, -88, 0), S.uv(1, -88, 0)];
  for (let j = 0; j < S.N; j++) for (let i = 0; i < S.N; i++) {
    const x0 = -S.MAP + i * S.CELL, z0 = -S.MAP + j * S.CELL, x1 = x0 + S.CELL, z1 = z0 + S.CELL, cx = x0 + 2, cz = z0 + 2;
    const k = j * S.N + i; let h = ((i + j) & 1) ? '#2d3754' : '#323d5c';
    if (S.blocked[k]) h = '#3a3050';
    const d0 = Math.hypot(cx - hqs[0].x, cz - hqs[0].z), d1 = Math.hypot(cx - hqs[1].x, cz - hqs[1].z);
    if (d0 < 15) h = ((i + j) & 1) ? '#2f4f86' : '#34568f'; if (d1 < 15) h = ((i + j) & 1) ? '#6a3346' : '#73394d';
    const uvp = S.toUV(0, cx, cz); if (Math.abs(uvp.u) < 9 && Math.abs(uvp.v) < 9) h = ((i + j) & 1) ? '#3f3168' : '#46366f';
    c.set(h); const n = (Math.sin(i * 12.9 + j * 78.2) * 43758.5 % 1) * 0.04; c.offsetHSL(0, 0, n);
    pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0); for (let q = 0; q < 6; q++) cl.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#15102a' })); outer.position.y = -0.3; scene.add(outer);
  // ridge rocks
  const cells = []; for (let k = 0; k < S.N * S.N; k++) if (S.blocked[k]) cells.push(k);
  const R = inst([{ w: 1, h: 1, d: 1, x: 0, y: .5, z: 0, c: '#ffffff' }], null, cells.length * 2, { outline: 0.025, colors: true });
  const pal = ['#6b5a8a', '#5a4a78', '#7d6a9c', '#4f416d', '#8a76a8'];
  for (const k of cells) {
    const i = k % S.N, j = (k / S.N) | 0, x = S.cellC(i), z = S.cellC(j); const border = i === 0 || j === 0 || i === S.N - 1 || j === S.N - 1;
    const r1 = Math.abs(Math.sin(k * 3.7)), r2 = Math.abs(Math.sin(k * 7.1));
    const h = border ? 2.5 + r1 * 2 : 3.5 + r1 * 5; put(R, x, 0, z, r2 * 0.5, 3.9, h, 3.9, _c.set(pal[k % pal.length]));
    put(R, x + (r2 - .5) * 1.2, h, z + (r1 - .5) * 1.2, r1, 2.2, 1 + r2 * 2, 2.2, _c.set(pal[(k + 2) % pal.length]).offsetHSL(0, 0, .05));
  }
  fin(R);
  // stars
  const sp = []; for (let k = 0; k < 500; k++) { const a = Math.random() * 6.28, b = Math.random() * 1.3 - 0.2, r = 420; sp.push(Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#cfd8ff', size: 1.6, fog: false, sizeAttenuation: false })));
}
buildTerrain();

// ---------- game state ----------
let G = S.newGame({ enemyPlan: Q.get('enemy') || undefined });
let speed = +(Q.get('speed') || 1), paused = false, sel = -1;
if (Q.get('test')) { const T = G.teams[0]; T.stance = 'war'; T.cmds[0].order = 'rush'; T.cmds[1].order = 'raid'; T.cmds[2].order = 'counter'; }

// ---------- camera ----------
const cam = { tx: -38, tz: 38, dist: 95, yaw: -Math.PI / 4, pitch: 0.95 };
const camMode = Q.get('cam');
if (camMode === 'overview') Object.assign(cam, innerWidth > innerHeight ? { tx: 0, tz: 0, dist: 182, pitch: 1.22, yaw: Math.PI / 4 } : { tx: 0, tz: 0, dist: 185, pitch: 1.3 });
if (camMode === 'base') { const h = S.uv(0, -78, 0); Object.assign(cam, { tx: h.x, tz: h.z, dist: 52, pitch: 0.85 }); }
let shake = 0;
function applyCam() {
  cam.dist = Math.max(20, Math.min(185, cam.dist)); cam.tx = Math.max(-85, Math.min(85, cam.tx)); cam.tz = Math.max(-85, Math.min(85, cam.tz));
  const cp = Math.cos(cam.pitch), sx = shake ? (Math.random() - .5) * shake : 0, sz = shake ? (Math.random() - .5) * shake : 0;
  camera.position.set(cam.tx + Math.sin(cam.yaw) * cp * cam.dist + sx, Math.sin(cam.pitch) * cam.dist, cam.tz + Math.cos(cam.yaw) * cp * cam.dist + sz);
  camera.lookAt(cam.tx + sx, 0, cam.tz + sz); camera.updateMatrixWorld();
}
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ndc = new THREE.Vector2(), hitV = new THREE.Vector3();
function ground(x, y) { const r = canvas.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(plane, hitV) ? hitV.clone() : null; }
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 60 : 45; camera.updateProjectionMatrix();
  const hp = h * renderer.getPixelRatio(); fx.mat.uniforms.uScale.value = smoke.mat.uniforms.uScale.value = hp / (2 * Math.tan(camera.fov * Math.PI / 360));
  if (!camMode && w / h < 0.8) cam.dist = Math.max(cam.dist, 105);
  document.body.classList.toggle('land', w > h);
}
addEventListener('resize', resize); resize(); applyCam();

// ---------- input ----------
const ptrs = new Map(); let gest = null, down = null;
function startGest() {
  const a = [...ptrs.values()];
  if (a.length === 1) gest = a[0].b === 2 || a[0].b === 1 ? { k: 'rot', x: a[0].x, y: a[0].y, yaw: cam.yaw, pitch: cam.pitch } : { k: 'pan', anchor: ground(a[0].x, a[0].y) };
  else if (a.length >= 2) { const [p, q] = a; const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2; gest = { k: 'pinch', d0: Math.hypot(p.x - q.x, p.y - q.y) || 1, a0: Math.atan2(q.y - p.y, q.x - p.x), dist0: cam.dist, yaw0: cam.yaw, anchor: ground(mx, my) }; }
  else gest = null;
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); audio.unlock();
  down = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, b: e.button } : null; startGest();
});
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
  if (down && Math.hypot(p.x - down.x, p.y - down.y) > 9) down.moved = true;
  if (!gest) return;
  if (gest.k === 'pan' && gest.anchor) { const c = ground(p.x, p.y); if (c) { cam.tx += gest.anchor.x - c.x; cam.tz += gest.anchor.z - c.z; applyCam(); } }
  else if (gest.k === 'rot') { cam.yaw = gest.yaw + (p.x - gest.x) * 0.008; cam.pitch = Math.max(0.55, Math.min(1.4, gest.pitch + (p.y - gest.y) * 0.005)); applyCam(); }
  else if (gest.k === 'pinch') {
    const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y) || 1, ang = Math.atan2(b.y - a.y, b.x - a.x);
    cam.dist = gest.dist0 * gest.d0 / d; cam.yaw = gest.yaw0 + (ang - gest.a0); applyCam();
    if (gest.anchor) { const c = ground((a.x + b.x) / 2, (a.y + b.y) / 2); if (c) { cam.tx += gest.anchor.x - c.x; cam.tz += gest.anchor.z - c.z; applyCam(); } }
  }
});
function endPtr(e) {
  if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId);
  if (down && !down.moved && down.b === 0 && performance.now() - down.t < 450 && e.type === 'pointerup') tap(e.clientX, e.clientY);
  down = null; startGest();
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { e.preventDefault(); const a = ground(e.clientX, e.clientY); cam.dist *= Math.exp(e.deltaY * 0.0012); applyCam(); if (a) { const c = ground(e.clientX, e.clientY); if (c) { cam.tx += a.x - c.x; cam.tz += a.z - c.z; applyCam(); } } }, { passive: false });
const keys = new Set(); addEventListener('keydown', e => { keys.add(e.key.toLowerCase()); if (e.key === ' ') togglePause(); if ('123'.includes(e.key)) select(+e.key - 1); }); addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
function keyCam(dt) {
  let f = 0, r = 0; if (keys.has('w') || keys.has('arrowup')) f++; if (keys.has('s') || keys.has('arrowdown')) f--; if (keys.has('d') || keys.has('arrowright')) r++; if (keys.has('a') || keys.has('arrowleft')) r--;
  if (keys.has('q')) cam.yaw -= dt * 1.5; if (keys.has('e')) cam.yaw += dt * 1.5;
  if (f || r || keys.has('q') || keys.has('e')) { const s = cam.dist * dt * 0.9; cam.tx += (-Math.sin(cam.yaw) * f + Math.cos(cam.yaw) * r) * s; cam.tz += (-Math.cos(cam.yaw) * f - Math.sin(cam.yaw) * r) * s; applyCam(); }
}
function tap(x, y) {
  const p = ground(x, y); if (!p) return;
  let best = null, bd = 4.5; for (const e of G.ents) if (e.team === 0 && e.kind === 'unit' && e.cmd >= 0) { const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < bd) { bd = d; best = e; } }
  if (best) { select(best.cmd); return; }
  if (sel >= 0) {
    let fx0 = Math.max(-74, Math.min(74, p.x)), fz0 = Math.max(-74, Math.min(74, p.z));
    if (S.blockedAt(fx0, fz0)) { let ok = false; for (let r = 2; r < 14 && !ok; r += 2) for (let a = 0; a < 6.28 && !ok; a += 0.5) { const x2 = fx0 + Math.cos(a) * r, z2 = fz0 + Math.sin(a) * r; if (!S.blockedAt(x2, z2)) { fx0 = x2; fz0 = z2; ok = true; } } }
    const c = G.teams[0].cmds[sel]; c.flag = { x: fx0, z: fz0 }; c.stage = 0;
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.28; fx.spawn(fx0, 0.5, fz0, Math.cos(a) * 6, 2, Math.sin(a) * 6, 0.5, 0.9, 0.3, ...rgb(CMDC[sel]), 1, 3, 0); }
    audio.alarm && beepSel(); refreshUI(true); return;
  }
}
function beepSel() { try { audio.pew(); } catch (_) {} }
const rgb = (h) => { const c = col(h); return [c.r, c.g, c.b]; };

// ---------- HUD ----------
const $ = (s) => document.querySelector(s);
const STANCE = ['boom', 'turtle', 'tech', 'war'], ORD = ['rush', 'raid', 'hold', 'push', 'counter'];
const UNITS = ['trooper', 'raider', 'mech', 'siege'];
$('#top').innerHTML =
  '<div class="stat c-metal">' + ic('metal') + '<b id="rm">0</b></div><div class="stat c-energy">' + ic('energy') + '<b id="re">0</b></div>' +
  '<div class="stat">' + ic('worker') + '<b id="rw">0</b></div><div class="stat">' + ic('army') + '<b id="ra">0</b></div>' +
  '<div class="tier" id="tier"><i></i><i></i><i></i><span id="resbar"></span></div><div class="sp"></div>' +
  '<div class="intel" id="intel"></div>' +
  '<button class="b sm" id="bp">' + ic('pause') + '</button><button class="b sm" id="b1">' + ic('play') + '</button><button class="b sm" id="b2">' + ic('fast') + '</button>' +
  '<button class="b sm" id="bm">' + ic('sound') + '</button><button class="b sm" id="bh">' + ic('help') + '</button>';
$('#gov').innerHTML = '<div class="govic">' + ic('gov') + '</div>' + STANCE.map(s => '<button class="b st" data-s="' + s + '">' + ic(s) + '</button>').join('');
$('#cmds').innerHTML = [0, 1, 2].map(i => '<div class="card" data-i="' + i + '" style="--c:' + CMDC[i] + '"><div class="badge">' + (i + 1) + '</div><div class="oi"></div><b class="n">0</b><div class="fl">' + ic('flag', 'xs') + '</div><button class="b pr" data-p="' + i + '">' + ic('star') + '</button></div>').join('');
$('#orders').innerHTML = ORD.map(o => '<button class="b od" data-o="' + o + '">' + ic(o) + '</button>').join('') + '<div class="hint">' + ic('tap') + ic('flag') + '</div><button class="b od" id="noflag">' + ic('noflag') + '</button>';
$('#help').innerHTML = '<button class="b sm close" id="hx">' + ic('x') + '</button><div class="hgrid">' +
  '<div class="hrow">' + ic('gov', 'big') + ic('arrow') + STANCE.map(s => '<span class="hi">' + ic(s) + '<small>' + s + '</small></span>').join('') + '</div>' +
  '<div class="hrow"><span class="badge" style="--c:#3ff2ff">1</span><span class="badge" style="--c:#ffd23f">2</span><span class="badge" style="--c:#5fe36a">3</span>' + ic('arrow') + ORD.map(o => '<span class="hi">' + ic(o) + '<small>' + o + '</small></span>').join('') + '</div>' +
  '<div class="hrow">' + ic('tap', 'big') + '<span class="badge" style="--c:#3ff2ff">1</span>' + ic('arrow') + ic('tap') + ic('flag', 'big') + '<span class="hi">' + ic('star') + '<small>units</small></span></div>' +
  '<div class="hrow tri">' + ic('trooper', 'big') + ic('arrow') + ic('mech', 'big') + ic('arrow') + ic('raider', 'big') + ic('arrow') + ic('trooper', 'big') + '<span class="gap"></span>' + ic('siege', 'big') + ic('arrow') + ic('turtle', 'big') + '</div>' +
  '<div class="hrow"><span class="hi">I<small>' + ic('trooper', 'xs') + ic('raider', 'xs') + '</small></span><span class="hi">II<small>' + ic('mech', 'xs') + ic('turtle', 'xs') + '</small></span><span class="hi">III<small>' + ic('siege', 'xs') + '</small></span></div></div>';
function select(i) { sel = sel === i ? -1 : i; refreshUI(true); }
document.querySelectorAll('#gov .st').forEach(b => b.onclick = () => { G.teams[0].stance = b.dataset.s; beepSel(); refreshUI(true); });
document.querySelectorAll('#cmds .card').forEach(b => b.onclick = (e) => { if (e.target.closest('.pr')) return; select(+b.dataset.i); beepSel(); });
document.querySelectorAll('#cmds .pr').forEach(b => b.onclick = (e) => { e.stopPropagation(); const c = G.teams[0].cmds[+b.dataset.p]; c.prio = !c.prio; beepSel(); refreshUI(true); });
document.querySelectorAll('#orders .od[data-o]').forEach(b => b.onclick = () => { if (sel < 0) return; const c = G.teams[0].cmds[sel]; c.order = b.dataset.o; c.stage = 0; beepSel(); refreshUI(true); });
$('#noflag').onclick = () => { if (sel >= 0) { G.teams[0].cmds[sel].flag = null; G.teams[0].cmds[sel].stage = 0; refreshUI(true); } };
function togglePause() { paused = !paused; refreshUI(true); }
$('#bp').onclick = () => { paused = true; refreshUI(true); }; $('#b1').onclick = () => { paused = false; speed = 1; refreshUI(true); }; $('#b2').onclick = () => { paused = false; speed = 2; refreshUI(true); };
$('#bm').onclick = () => { audio.setMuted(!audio.muted); $('#bm').innerHTML = ic(audio.muted ? 'mute' : 'sound'); };
$('#bh').onclick = () => $('#help').classList.toggle('show'); $('#hx').onclick = () => { $('#help').classList.remove('show'); try { localStorage.setItem('sc_help', '1'); } catch (_) {} };
if (!Q.get('nohelp') && !localStorage.getItem('sc_help')) $('#help').classList.add('show');
$('#replay').innerHTML = ic('replay', 'big'); $('#replay').onclick = () => location.reload();
function toast(html) { const t = $('#toast'); t.innerHTML = html; t.classList.remove('go'); void t.offsetWidth; t.classList.add('go'); }
let lastUI = 0, lastEnemyStance = '';
function refreshUI(force) {
  const now = performance.now(); if (!force && now - lastUI < 200) return; lastUI = now;
  const T = G.teams[0], E = G.teams[1];
  $('#rm').textContent = T.m | 0; $('#re').textContent = T.e | 0;
  let w = 0, a = 0; for (const e of G.ents) if (e.team === 0 && e.kind === 'unit') { if (e.type === 'worker') w++; else a++; }
  $('#rw').textContent = w; $('#ra').textContent = a;
  document.querySelectorAll('#tier i').forEach((el, k) => el.classList.toggle('on', k < T.tier));
  $('#resbar').style.width = T.research ? (T.research.t / T.research.dur * 100) + '%' : '0';
  const mix = G.intel.mix || {}; $('#intel').innerHTML = ic('eye', 'xs') + '<span class="est">' + ic(E.stance) + '</span>' + UNITS.filter(u => mix[u]).map(u => '<span class="mx">' + ic(u, 'xs') + '<b>' + mix[u] + '</b></span>').join('');
  if (E.stance !== lastEnemyStance) { if (lastEnemyStance) toast(ic('eye') + '<span class="red">' + ic(E.stance, 'big') + '</span>'); lastEnemyStance = E.stance; }
  document.querySelectorAll('#gov .st').forEach(b => b.classList.toggle('on', b.dataset.s === T.stance));
  document.querySelectorAll('#cmds .card').forEach(card => {
    const c = T.cmds[+card.dataset.i]; card.classList.toggle('sel', sel === c.i);
    const oi = card.querySelector('.oi'); if (oi.dataset.o !== c.order) { oi.innerHTML = ic(c.order); oi.dataset.o = c.order; }
    card.querySelector('.n').textContent = c.n; card.querySelector('.fl').style.display = c.flag ? 'block' : 'none'; card.querySelector('.pr').classList.toggle('on', c.prio);
  });
  $('#orders').classList.toggle('show', sel >= 0); $('#orders').style.setProperty('--c', sel >= 0 ? CMDC[sel] : '#fff');
  if (sel >= 0) document.querySelectorAll('#orders .od[data-o]').forEach(b => b.classList.toggle('on', b.dataset.o === T.cmds[sel].order));
  $('#bp').classList.toggle('on', paused); $('#b1').classList.toggle('on', !paused && speed === 1); $('#b2').classList.toggle('on', !paused && speed >= 2);
  if (G.over && !$('#over').classList.contains('show')) {
    $('#over').classList.add('show'); $('#overic').innerHTML = G.over === 'win' ? '<span class="gold">' + ic('trophy', 'huge') + '</span>' : '<span class="red">' + ic('skull', 'huge') + '</span>';
    $('#overst').innerHTML = '<span>' + ic('army') + '<b>' + G.stats.kills[0] + '</b></span><span>' + ic('metal') + '<b>' + (G.stats.mined[0] | 0) + '</b></span><span>' + ic('play') + '<b>' + Math.floor(G.t / 60) + ':' + String(Math.floor(G.t % 60)).padStart(2, '0') + '</b></span>';
    audio.boom();
  }
}

// ---------- fx ----------
const bolts = []; let pewT = 0, fight = null;
function consumeFx() {
  for (const f of G.fx) {
    if (f.k === 'laser') {
      bolts.push({ x0: f.x0, y0: f.y0, z0: f.z0, x1: f.x1, y1: f.y1, z1: f.z1, t: 0, dur: 0.14, c: f.team ? '#ff7a5a' : '#7fe8ff', w: f.big ? .34 : .2 });
      const mx = (f.x0 + f.x1) / 2, mz = (f.z0 + f.z1) / 2; fight = fight ? { x: fight.x * .97 + mx * .03, z: fight.z * .97 + mz * .03 } : { x: mx, z: mz };
      if (performance.now() - pewT > 90) { pewT = performance.now(); audio.pew(); }
    } else if (f.k === 'boom') {
      const n = Math.round(14 * f.s); const y = f.bld ? 2 : 1;
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, sp = (2 + Math.random() * 7) * f.s; fx.spawn(f.x, y, f.z, Math.cos(a) * sp, 2 + Math.random() * 6 * f.s, Math.sin(a) * sp, 0.4 + Math.random() * 0.4, 1.2 * f.s, 0.2, 1, 0.55 + Math.random() * 0.4, 0.15, 1, 2.5, 6); }
      for (let i = 0; i < n * 0.6; i++) smoke.spawn(f.x + (Math.random() - .5) * f.s * 2, y, f.z + (Math.random() - .5) * f.s * 2, (Math.random() - .5) * 2, 1.5 + Math.random() * 2, (Math.random() - .5) * 2, 1.2 + Math.random(), 1 * f.s, 3 * f.s, .25, .22, .3, .7, 1, -0.5);
      if (f.bld) { shake = Math.max(shake, f.s * 0.5); audio.boom(); } else if (!f.shell && Math.random() < .4) audio.hit();
      if (f.bld && f.team === 0) audio.alarm();
    } else if (f.k === 'muzzle') { for (let i = 0; i < 5; i++) fx.spawn(f.x, f.y, f.z, (Math.random() - .5) * 4, 3, (Math.random() - .5) * 4, 0.3, 0.9, 0.2, 1, .8, .3, 1, 3, 0); }
    else if (f.k === 'built') { for (let i = 0; i < 18; i++) { const a = i / 18 * 6.28; fx.spawn(f.x, 0.6, f.z, Math.cos(a) * 8, 3, Math.sin(a) * 8, 0.5, 0.8, 0.2, .5, 1, .6, 1, 3, 0); } }
    else if (f.k === 'tier' && f.team === 0) toast('<span class="gold">' + ic('tech', 'big') + '</span><b class="tiert">' + ['', 'I', 'II', 'III'][f.tier] + '</b>');
  }
  G.fx.length = 0;
}

// ---------- draw ----------
const camQ = new THREE.Quaternion(), right = new THREE.Vector3(), fwd = new THREE.Vector3(), _v = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _d = new THREE.Vector3();
const C = { metal: col('#7fd0ff'), energy: col('#ffe14a'), rare: col('#d07bff'), build: col('#8cff6a'), hpG: col('#5fe36a'), hpY: col('#ffd23f'), hpR: col('#ff4b4b'), bg: col('#140c1c'), en: col(ENEMYC), cmd: CMDC.map(col), white: col('#ffffff') };
function bar(x, y, z, w, f, c) {
  _m.compose(_v.set(x, y, z), camQ, _s.set(w + .3, .5, 1)); putM(BARB, _m, C.bg);
  _v.addScaledVector(right, -(1 - f) * w / 2).addScaledVector(fwd, -0.05); _m.compose(_v, camQ, _s.set(Math.max(0.01, w * f), .3, 1)); putM(BARF, _m, c);
}
function beam(x0, y0, z0, x1, y1, z1, c, w) {
  _d.set(x1 - x0, y1 - y0, z1 - z0); const L = _d.length(); if (L < 0.01) return; _d.divideScalar(L);
  _q.setFromUnitVectors(_z, _d); _m.compose(_v.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), _q, _s.set(w, w, L)); putM(BEAMS, _m, c);
}
function draw(alpha, dt) {
  const t = performance.now() / 1000; camQ.copy(camera.quaternion); right.set(1, 0, 0).applyQuaternion(camQ); fwd.set(0, 0, -1).applyQuaternion(camQ);
  const byId = new Map(); const cmdUnits = [[], [], []];
  for (const e of G.ents) {
    if (e.kind === 'unit') {
      const x = e.px + (e.x - e.px) * alpha, z = e.pz + (e.z - e.pz) * alpha; let y = 0;
      if (e.type === 'worker') y = Math.sin(t * 3 + e.id) * 0.18; else if (e.type === 'raider') y = 0.15 + Math.sin(t * 4 + e.id) * 0.12; else if (e.type === 'mech' && e.moving) y = Math.abs(Math.sin(t * 6 + e.id)) * 0.25; else if (e.type === 'trooper' && e.moving) y = Math.abs(Math.sin(t * 9 + e.id)) * 0.15;
      put(U[e.type][e.team], x, y, z, e.face, SCALE[e.type]);
      if (e.type !== 'worker') {
        const selU = e.team === 0 && e.cmd === sel; const rc = e.team === 0 ? C.cmd[e.cmd] || C.white : C.en;
        put(RINGS, x, 0.08, z, 0, e.r * (selU ? 1.6 + Math.sin(t * 8) * .15 : 1.3), 1, e.r * (selU ? 1.6 + Math.sin(t * 8) * .15 : 1.3), e.retreat ? C.white : rc);
        if (e.team === 0 && e.cmd >= 0) cmdUnits[e.cmd].push(e);
      }
      if (e.hp < e.max - 0.5) { const f = e.hp / e.max; bar(x, ({ worker: 2.6, trooper: 3.1, raider: 2.4, mech: 5, siege: 3.6 })[e.type], z, e.type === 'mech' ? 2.6 : 1.8, f, f > .6 ? C.hpG : f > .3 ? C.hpY : C.hpR); }
      if (e.type === 'worker' && e.job && (e.st === 'mine' || e.st === 'build')) {
        const tg = e.job.k === 'build' ? e.job.b : e.job.n; const fl = 0.6 + Math.sin(t * 20 + e.id) * 0.4;
        beam(x, y + 1.1, z, tg.x, e.job.k === 'build' ? 1.5 + e.job.b.prog * 2 : 1.2, tg.z, e.job.k === 'build' ? C.build : C[tg.type], 0.12 + fl * 0.1);
        if (Math.random() < dt * 6) fx.spawn(tg.x + (Math.random() - .5), 1.2, tg.z + (Math.random() - .5), (Math.random() - .5) * 3, 3, (Math.random() - .5) * 3, 0.35, 0.5, 0.1, ...(e.job.k === 'build' ? [.6, 1, .4] : e.job.n.type === 'energy' ? [1, .9, .3] : e.job.n.type === 'rare' ? [.8, .5, 1] : [.5, .85, 1]), 1, 2, 4);
      }
      if ((e.carry || e.carryE) && e.type === 'worker') { /* carried crystal shown by brighter body bob */ }
    } else {
      const sy = e.done ? 1 : 0.12 + 0.88 * e.prog; put(BD[e.type][e.team], e.x, 0, e.z, e.face, 1, sy, 1);
      if (!e.done) bar(e.x, 9 * sy + 2, e.z, e.r * 1.4, e.prog, C.hpY);
      else if (e.hp < e.max - 1) { const f = e.hp / e.max; bar(e.x, e.type === 'hq' ? 12.5 : 7, e.z, e.r * 1.4, f, f > .6 ? C.hpG : f > .3 ? C.hpY : C.hpR); }
      if (e.done && e.queue.length && Math.random() < dt * 3) fx.spawn(e.x + Math.sin(e.face) * e.r, 1.5, e.z + Math.cos(e.face) * e.r, 0, 2, 0, 0.6, 0.6, 0.1, .5, .9, 1, 1, 1, 0);
    }
  }
  for (const n of G.nodes) if (!n.dead) put(RES[n.type], n.x, n.type === 'energy' ? 0 : Math.sin(t * 1.5 + n.id) * 0.1, n.z, n.rot + (n.type === 'energy' ? t * 0.8 : 0), 0.45 + 0.55 * n.amt / n.max);
  // commander flags & squad markers (player)
  const T = G.teams[0];
  for (const c of T.cmds) {
    if (c.flag) put(FLAGS, c.flag.x, 0, c.flag.z, cam.yaw + Math.PI / 2, sel === c.i ? 1.35 : 1.05, sel === c.i ? 1.35 : 1.05, sel === c.i ? 1.35 : 1.05, C.cmd[c.i]);
    const us = cmdUnits[c.i]; if (us.length) { let x = 0, z = 0; for (const u of us) { x += u.x; z += u.z; } x /= us.length; z /= us.length; const s = sel === c.i ? 1.3 : 0.9; put(MARK, x, 7 + Math.sin(t * 3 + c.i) * 0.5, z, t * 2, s, s * 1.4, s, C.cmd[c.i]); }
  }
  // bolts
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i]; b.t += dt; if (b.t >= b.dur) { fx.spawn(b.x1, b.y1, b.z1, 0, 1, 0, 0.18, 1.2, 0.2, ...rgb(b.c), 1, 0, 0); bolts.splice(i, 1); continue; }
    const f = b.t / b.dur, L = Math.min(3, Math.hypot(b.x1 - b.x0, b.z1 - b.z0)); const x = b.x0 + (b.x1 - b.x0) * f, y = b.y0 + (b.y1 - b.y0) * f, z = b.z0 + (b.z1 - b.z0) * f;
    _d.set(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0).normalize(); _q.setFromUnitVectors(_z, _d); _m.compose(_v.set(x, y, z), _q, _s.set(b.w, b.w, L)); putM(BOLTS, _m, _c.set(b.c));
  }
  for (const s of G.shells) {
    const f = Math.min(1, (s.t + alpha * S.STEP) / s.dur), d = Math.hypot(s.x1 - s.x0, s.z1 - s.z0); const x = s.x0 + (s.x1 - s.x0) * f, z = s.z0 + (s.z1 - s.z0) * f, y = 2.4 + Math.sin(Math.PI * f) * (5 + d * 0.3);
    put(SHELLS, x, y, z, t * 5, 1, 1, 1, _c.set(s.team ? '#ffb070' : '#ffe680')); if (Math.random() < .6) smoke.spawn(x, y, z, 0, .5, 0, .8, .4, 1.2, .5, .5, .55, .5, 1, 0);
  }
  for (const I of [...Object.values(U).flat(), ...Object.values(BD).flat(), ...Object.values(RES), FLAGS, RINGS, MARK, BARB, BARF, BOLTS, SHELLS, BEAMS]) fin(I);
}

// ---------- loop ----------
let last = performance.now(), acc = 0, frames = 0, fpsT = last, fps = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!paused && !G.over) { acc += dt * speed; let n = 0; const cap = Math.ceil(speed * 4) + 4; while (acc >= S.STEP && n < cap) { S.step(G, S.STEP); acc -= S.STEP; n++; } if (n >= cap) acc = 0; }
  consumeFx(); keyCam(dt);
  if (camMode === 'fight' && fight) { cam.tx += (fight.x - cam.tx) * Math.min(1, dt * 2); cam.tz += (fight.z - cam.tz) * Math.min(1, dt * 2); cam.dist += (38 - cam.dist) * Math.min(1, dt); }
  if (shake > 0) shake = Math.max(0, shake - dt * 3); applyCam();
  draw(Math.min(1, acc / S.STEP), dt); fx.update(dt); smoke.update(dt);
  renderer.render(scene, camera); refreshUI(false);
  frames++; if (now - fpsT > 1000) { fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
addEventListener('visibilitychange', () => { if (document.hidden) audio.suspend(); else audio.resume(); });

// test / debug hook
window.__game = {
  get G() { return G; }, get fps() { return fps; }, get calls() { return renderer.info.render.calls; },
  setSpeed(v) { speed = v; paused = false; }, setStance(s) { G.teams[0].stance = s; }, setOrder(i, o) { G.teams[0].cmds[i].order = o; }, setFlag(i, x, z) { G.teams[0].cmds[i].flag = { x, z }; }, select, cam,
  stats() {
    const c = (f) => G.ents.filter(f).length;
    return { t: Math.round(G.t), over: G.over, fps: Math.round(fps), calls: renderer.info.render.calls,
      mining: [0, 1].map(t => c(e => e.team === t && e.type === 'worker' && e.st === 'mine')), building: [0, 1].map(t => c(e => e.team === t && e.type === 'worker' && e.st === 'build')),
      blds: [0, 1].map(t => G.ents.filter(e => e.team === t && e.kind === 'bld').map(b => b.type + (b.done ? '' : '*')).join(',')),
      army: [0, 1].map(t => c(e => e.team === t && e.kind === 'unit' && e.type !== 'worker')), tier: G.teams.map(T => T.tier), stance: G.teams.map(T => T.stance),
      orders: G.teams.map(T => T.cmds.map(k => k.order + ':' + k.n).join(' ')), enemyPlan: G.teams[1].plan, shots: G.stats.shots, kills: G.stats.kills, dmg: G.stats.dmg.map(Math.round), mined: G.stats.mined };
  },
};
