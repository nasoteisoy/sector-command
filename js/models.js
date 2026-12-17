// Toy-voxel models: merged box/cylinder/octahedron parts with baked colors + inverted-hull outline geometry.
import * as THREE from 'three';
export const TEAM = [{ T: '#3d8bff', t: '#9fd4ff', D: '#2350b0' }, { T: '#ff4b4b', t: '#ffb0a0', D: '#a8202c' }];
const G = '#c9d1dc', g = '#7b8496', K = '#2a2f3d', Y = '#ffd23f', CY = '#5ff2ff';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
function partGeo(p, grow) {
  const s = p.s || 'box';
  if (s === 'cyl') return new THREE.CylinderGeometry(p.r + grow, (p.r2 ?? p.r) + grow, p.h + grow * 2, p.seg || 8);
  if (s === 'oct') return new THREE.OctahedronGeometry(p.r + grow, 0);
  return new THREE.BoxGeometry(p.w + grow * 2, p.h + grow * 2, p.d + grow * 2);
}
function merge(parts, grow, pal) {
  const pos = [], nor = [], col = [], idx = []; let off = 0;
  for (const p of parts) {
    let geo = partGeo(p, grow); if (geo.index) geo = geo.toNonIndexed();
    const sc = p.sc || [1, 1, 1];
    _m.compose(new THREE.Vector3(p.x || 0, p.y || 0, p.z || 0), _q.setFromEuler(_e.set(p.rx || 0, p.ry || 0, p.rz || 0)), new THREE.Vector3(sc[0], sc[1], sc[2]));
    geo.applyMatrix4(_m);
    const P = geo.attributes.position.array, Nn = geo.attributes.normal.array;
    const ch = pal && pal[p.c] ? pal[p.c] : (p.c || '#ffffff'); _c.set(ch);
    for (let i = 0; i < P.length; i += 3) { pos.push(P[i], P[i + 1], P[i + 2]); nor.push(Nn[i], Nn[i + 1], Nn[i + 2]); col.push(_c.r, _c.g, _c.b); idx.push(off++); }
    geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}
export function buildModel(parts, team, outline = 0.09) {
  const pal = team == null ? null : TEAM[team];
  return { geo: merge(parts, 0, pal), out: outline ? merge(parts, outline, pal) : null };
}
const B = (w, h, d, x, y, z, c, o = {}) => ({ w, h, d, x, y, z, c, ...o });
export const PARTS = {
  worker: [B(1.4, .7, 1.4, 0, 1.2, 0, 'T'), B(1, .35, 1, 0, 1.68, 0, 't'), B(.6, .25, .2, 0, 1.25, .75, CY), B(.25, .25, 1, .85, 1.05, .3, g), B(.25, .25, 1, -.85, 1.05, .3, g), B(.7, .25, .7, 0, .72, 0, K), B(.2, .5, .2, 0, 2.05, -.3, G)],
  trooper: [B(.38, .8, .42, .24, .4, 0, 'D'), B(.38, .8, .42, -.24, .4, 0, 'D'), B(1, .85, .62, 0, 1.22, 0, 'T'), B(.72, .62, .32, 0, 1.25, -.45, g), B(.62, .56, .62, 0, 1.95, 0, G), B(.52, .18, .12, 0, 1.98, .31, CY),
    B(.32, .26, .68, .62, 1.55, 0, 't'), B(.32, .26, .68, -.62, 1.55, 0, 't'), B(.2, .2, 1.3, .48, 1.2, .5, K)],
  raider: [B(1.8, .45, 3, 0, .9, 0, 'T'), B(1.2, .35, 1, 0, .85, 1.9, 't'), B(.8, .45, .9, 0, 1.3, .2, CY), B(.5, .5, 2.2, 1.15, .8, -.1, 'D'), B(.5, .5, 2.2, -1.15, .8, -.1, 'D'),
    B(.16, .6, .7, 1.15, 1.25, -.9, 't'), B(.16, .6, .7, -1.15, 1.25, -.9, 't'), B(.16, .16, 1, 0, .7, 2.3, K), B(1.4, .12, 2.2, 0, .55, 0, CY)],
  mech: [B(.9, .35, 1.3, .75, .18, .1, K), B(.9, .35, 1.3, -.75, .18, .1, K), B(.55, 1.6, .6, .75, 1.15, 0, g), B(.55, 1.6, .6, -.75, 1.15, 0, g), B(1.8, .5, 1, 0, 2, 0, 'D'),
    B(2.2, 1.4, 1.8, 0, 2.9, 0, 'T'), B(1.2, .45, .2, 0, 3.1, .95, CY), B(.55, .55, 1.8, 1.45, 3.4, .3, G), B(.55, .55, 1.8, -1.45, 3.4, .3, G), B(.28, .28, .8, 1.45, 3.4, 1.5, K), B(.28, .28, .8, -1.45, 3.4, 1.5, K), B(1.2, .4, 1, 0, 3.8, -.2, 't')],
  siege: [B(.7, .7, 3, 1, .35, 0, K), B(.7, .7, 3, -1, .35, 0, K), B(1.6, .6, 2.6, 0, .95, 0, 'T'), B(1.62, .16, .4, 0, 1.1, .9, Y), B(1.2, .65, 1.3, 0, 1.55, -.3, 't'),
    B(.38, .38, 2.8, 0, 2.1, .9, G, { rx: -.45 }), B(.55, .55, .5, 0, 2.7, 2.1, K, { rx: -.45 })],
  hq: [B(11, 1, 11, 0, .5, 0, g), B(9, .6, 9, 0, 1.3, 0, G), B(5, 5, 5, 0, 4.1, 0, 'T'), B(5.08, .4, 5.08, 0, 5.6, 0, Y), B(3.6, 2, 3.6, 0, 7.6, 0, 't'), { s: 'cyl', r: 1.4, h: 1, x: 0, y: 9.1, z: 0, c: CY },
    B(.3, 3, .3, 1, 10.6, 0, K), B(1.4, 3, 1.4, 4, 2.8, 4, 'D'), B(1.4, 3, 1.4, -4, 2.8, 4, 'D'), B(1.4, 3, 1.4, 4, 2.8, -4, 'D'), B(1.4, 3, 1.4, -4, 2.8, -4, 'D'), B(2.2, 2.2, .3, 0, 2.7, 2.55, K), B(2.4, .3, .32, 0, 3.9, 2.56, Y)],
  extractor: [B(4.2, .5, 4.2, 0, .25, 0, g), B(1.8, 3.5, 1.8, 0, 2.2, 0, 'T'), B(2.4, .8, 2.4, 0, 4.2, 0, 't'), B(.5, .5, 2.6, 0, 3, 1.2, 'D'), { s: 'cyl', r: .7, h: 1.8, x: 1.4, y: 1.4, z: -1.2, c: G }, B(.6, .6, .6, 0, 4.9, 0, Y), B(.6, 1.4, .6, 0, 1.2, 2.2, K)],
  factory: [B(8, .5, 7, 0, .25, 0, g), B(7, 3.4, 5.6, 0, 2.2, 0, 'T'), B(7.4, .5, 6, 0, 4.1, 0, 'D'), B(3, 2.4, .3, 0, 1.7, 2.85, K), B(3.2, .3, .32, 0, 3.05, 2.86, Y), B(.8, 2.2, .8, -2.5, 5.2, -1.6, G), B(.8, 1.6, .8, -1.3, 4.9, -1.6, G), B(.4, .4, 4, 2.6, 4.8, 0, K)],
  bunker: [B(4.4, 1.4, 4.4, 0, .7, 0, g), B(3.6, 1, 3.6, 0, 1.9, 0, 'T'), B(3.7, .3, .2, 0, 1.9, 1.8, K), B(.2, .3, 3.7, 1.8, 1.9, 0, K), B(.2, .3, 3.7, -1.8, 1.9, 0, K), B(.3, .3, 1.4, 0, 1.9, 2.4, K), B(4.45, .2, 4.45, 0, 1.3, 0, Y)],
  turret: [{ s: 'cyl', r: 1.8, h: 1.2, x: 0, y: .6, z: 0, c: g }, B(1.2, 1.6, 1.2, 0, 2, 0, 'D'), B(2, 1.1, 2, 0, 3.2, 0, 'T'), B(.3, .3, 2.2, .45, 3.2, 1.6, K), B(.3, .3, 2.2, -.45, 3.2, 1.6, K), B(.8, .3, .1, 0, 3.5, 1.01, CY), B(.6, .5, .6, 0, 4, -.3, 't')],
  lab: [B(6, .6, 6, 0, .3, 0, g), { s: 'cyl', r: 2.4, h: 2.2, x: 0, y: 1.7, z: 0, c: 'T' }, { s: 'cyl', r: 1.8, r2: 2.3, h: 1.2, x: 0, y: 3.4, z: 0, c: 't' }, B(.5, 3, .5, 0, 5, 0, G), { s: 'oct', r: .7, x: 0, y: 6.9, z: 0, c: CY },
    B(.6, 1.5, .6, 2.6, 1.4, 0, Y), B(.6, 1.5, .6, -2.6, 1.4, 0, Y)],
  metal: [{ s: 'oct', r: .8, x: 0, y: 1.1, z: 0, c: '#9fd4ff', sc: [1, 1.8, 1] }, { s: 'oct', r: .55, x: .7, y: .7, z: .3, c: '#6fa8ff', sc: [1, 1.6, 1], rz: .4 }, { s: 'oct', r: .5, x: -.6, y: .6, z: -.4, c: '#cfe8ff', sc: [1, 1.5, 1], rz: -.4 }, B(1.8, .3, 1.6, 0, .15, 0, '#5a6278')],
  energy: [B(1.6, .5, 1.6, 0, .25, 0, '#5a6278'), B(.7, 2.2, .7, 0, 1.5, 0, Y), { s: 'oct', r: .65, x: 0, y: 3, z: 0, c: '#fff27a' }, B(1.2, .25, 1.2, 0, 2.2, 0, '#ff9a2a')],
  rare: [{ s: 'oct', r: 1.1, x: 0, y: 1.6, z: 0, c: '#d18bff', sc: [1, 1.9, 1] }, { s: 'oct', r: .7, x: 1, y: 1, z: .4, c: '#b85cff', sc: [1, 1.7, 1], rz: .5 }, { s: 'oct', r: .7, x: -.9, y: .9, z: -.5, c: '#f0c8ff', sc: [1, 1.6, 1], rz: -.5 }, { s: 'oct', r: .5, x: .2, y: .7, z: -1, c: '#9a40e8', sc: [1, 1.5, 1] }, B(2.6, .35, 2.4, 0, .17, 0, '#4a3d66')],
  flag: [B(.18, 4.6, .18, 0, 2.3, 0, G), B(1.8, 1.1, .12, .95, 4, 0, '#ffffff'), B(.5, .2, .5, 0, .1, 0, K)],
};
export const SCALE = { worker: 1.05, trooper: 1.25, raider: 1.05, mech: 1, siege: 1.05 };
