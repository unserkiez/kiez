// Kiez houses v2: four attractive styles, picked from the username so a house never changes.
// Front faces local +z. The community colour is the accent (roof, door, trim). userData.height = top.
import * as THREE from 'three';
import { makeHouse, mat } from './models.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function box(w, h, d, m, x = 0, y = 0, z = 0, ry = 0, rz = 0, rx = 0) {
  const r = Math.min(w, h, d); // softly rounded edges on everything bigger than a trim strip: catches light, less "cube"
  const o = new THREE.Mesh(r > 0.12 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(0.07, r * 0.22)) : new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = true; o.receiveShadow = true; return o;
}
function cyl(rt, rb, h, m, x, y, z, seg = 12) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; }
const glow = () => mat('#ffe3a6', { emissive: '#ffc864', emissiveIntensity: 0.45, roughness: 0.3 });
const glass = () => mat('#8fb6cf', { roughness: 0.15, metalness: 0.3 });
const FLOWERS = ['#e84a6f', '#f5c242', '#ffffff', '#b06ad9', '#ff8a3d'];

function hashStr(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function styleOf(c) { return c.style ?? hashStr(c.user) % 4; }

function flowerBox(g, x, y, z, w, seed) {
  g.add(box(w, 0.16, 0.2, mat('#7a4a2c'), x, y, z));
  for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 0), mat(FLOWERS[(seed + i) % 5], { flatShading: true })); f.position.set(x - w / 2 + 0.08 + i * (w - 0.16) / 4, y + 0.13, z); g.add(f); }
}
function bush(g, x, z, s, seed) {
  const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32 * s, 0), mat(['#4f8a37', '#5d9a3f', '#3f7a2e'][seed % 3], { flatShading: true }));
  b.position.set(x, 0.26 * s, z); b.castShadow = true; g.add(b);
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), mat(FLOWERS[(seed + i * 2) % 5])); f.position.set(x + (i - 1) * 0.16 * s, 0.48 * s, z + 0.2 * s); g.add(f); }
}
function lamp(g, x, y, z) { g.add(box(0.06, 0.06, 0.16, mat('#2b2b2b'), x, y + 0.12, z - 0.06)); g.add(box(0.14, 0.2, 0.14, glow(), x, y, z)); }
function pathTo(g, d, len = 1.6) { g.add(box(0.9, 0.04, len, mat('#cbbda3'), 0, 0.02, d + len / 2)); }

// 0) Fachwerk, dressed up: flower boxes, lit windows, lamp, coloured door, front garden
function fachwerk(c, accent) {
  const g = makeHouse(c, { roofColor: accent }); const D = 2.8, F = c.floors;
  for (let f = 0; f < F; f++) for (const x of [-0.97, 0.97]) { g.add(box(0.48, 0.58, 0.02, glow(), x, 0.35 + f * 2 + 1.05, D / 2 + 0.095)); flowerBox(g, x, 0.35 + f * 2 + 0.6, D / 2 + 0.2, 0.7, c.id + f); }
  g.add(box(0.7, 1.28, 0.03, mat(accent), 0, 0.35 + 0.66, D / 2 + 0.1));
  lamp(g, 0.62, 1.6, D / 2 + 0.18);
  bush(g, -1.25, D / 2 + 0.5, 0.8, c.id); bush(g, 1.25, D / 2 + 0.5, 0.7, c.id + 1); pathTo(g, D / 2 + 0.1, 0.6);
  return g;
}

// 1) Modern: two offset white cubes, wood cladding, big glass, flat roof with solar panels, glass balcony
function modern(c, accent) {
  const g = new THREE.Group(), white = mat('#f5f4f0', { roughness: 0.6 }), wood = mat('#b07a4a', { roughness: 0.8 }), dark = mat('#2e3338');
  g.add(box(3.4, 0.25, 3.0, mat('#bdb6aa'), 0, 0.125, 0));
  g.add(box(3.2, 2.2, 2.8, white, 0, 0.25 + 1.1, 0));
  g.add(box(2.4, 2.0, 2.6, white, 0.5, 2.45 + 1.0, -0.15));      // upper floor shifted
  g.add(box(1.1, 2.2, 0.06, wood, -1.0, 1.35, 1.43));            // wood panel
  g.add(box(1.5, 1.7, 0.05, glass(), 0.6, 1.2, 1.42)); g.add(box(1.5, 1.7, 0.03, glow(), 0.6, 1.2, 1.4));
  g.add(box(1.56, 0.06, 0.08, dark, 0.6, 2.08, 1.44)); g.add(box(0.06, 1.76, 0.08, dark, 1.35, 1.2, 1.44));
  g.add(box(1.8, 1.2, 0.05, glass(), 0.5, 3.5, 1.16)); g.add(box(1.8, 1.2, 0.03, glow(), 0.5, 3.5, 1.14));
  // balcony on the step
  g.add(box(2.4, 0.08, 0.6, dark, 0.5, 2.48, 1.45)); g.add(box(2.4, 0.5, 0.03, mat('#bfe3f0', { transparent: true, opacity: 0.45, roughness: 0.1 }), 0.5, 2.78, 1.74));
  g.add(box(2.42, 0.05, 0.05, dark, 0.5, 3.04, 1.74));
  // roof trim in the community colour + solar
  g.add(box(3.3, 0.14, 2.9, mat(accent), 0, 2.52, 0));
  g.add(box(2.5, 0.14, 2.7, mat(accent), 0.5, 4.52, -0.15));
  for (let i = 0; i < 3; i++) g.add(box(0.62, 0.05, 1.0, mat('#1d2d4a', { roughness: 0.2, metalness: 0.5 }), -0.2 + i * 0.7, 4.72, -0.3, 0, 0, 0.0).rotateX(-0.25));
  g.add(box(0.9, 1.9, 0.06, mat(accent), -1.0, 1.2, 1.47)); // door on wood panel
  lamp(g, -0.4, 1.9, 1.5);
  for (const x of [-1.5, 1.55]) bush(g, x, 1.85, 0.6, c.id + (x > 0 ? 2 : 0));
  pathTo(g, 1.5, 0.5);
  g.userData.height = 4.8; return g;
}

// 2) Tower house: narrow, three floors, pointed roof, round window, balcony
function tower(c, accent) {
  const g = new THREE.Group(), wall = mat(['#f3e3c7', '#e9eef2', '#f6dccf'][c.wall % 3]), trim = mat('#5a3b26');
  const W = 2.4, D = 2.4, H = 5.6;
  g.add(box(W + 0.3, 0.3, D + 0.3, mat('#a59a8c'), 0, 0.15, 0));
  g.add(box(W, H, D, wall, 0, 0.3 + H / 2, 0));
  for (const y of [2.1, 4.0]) g.add(box(W + 0.08, 0.12, D + 0.08, trim, 0, y, 0));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 2.6, 4), mat(accent, { flatShading: true })); roof.position.y = 0.3 + H + 1.3; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
  g.add(cyl(0.03, 0.03, 0.6, mat('#d9b84a'), 0, 0.3 + H + 2.85, 0, 6));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 8, 20), trim); ring.position.set(0, 4.95, D / 2 + 0.03); g.add(ring);
  const rw = new THREE.Mesh(new THREE.CircleGeometry(0.33, 20), glow()); rw.position.set(0, 4.95, D / 2 + 0.02); g.add(rw);
  for (const x of [-0.6, 0.6]) { g.add(box(0.5, 0.7, 0.04, glow(), x, 3.05, D / 2 + 0.02)); g.add(box(0.6, 0.08, 0.1, trim, x, 2.68, D / 2 + 0.05)); }
  g.add(box(1.7, 0.08, 0.5, trim, 0, 2.18, D / 2 + 0.25)); for (let i = 0; i < 7; i++) g.add(box(0.04, 0.45, 0.04, trim, -0.8 + i * 0.267, 2.42, D / 2 + 0.48)); g.add(box(1.7, 0.05, 0.06, trim, 0, 2.65, D / 2 + 0.48));
  flowerBox(g, 0, 2.3, D / 2 + 0.44, 1.2, c.id);
  g.add(box(0.75, 1.35, 0.05, mat(accent), 0, 0.98, D / 2 + 0.02)); g.add(box(0.95, 0.1, 0.1, trim, 0, 1.7, D / 2 + 0.05));
  lamp(g, 0.6, 1.4, D / 2 + 0.1);
  bush(g, -0.95, D / 2 + 0.6, 0.7, c.id); pathTo(g, D / 2, 0.7);
  g.userData.height = 0.3 + H + 3.1; return g;
}

// 3) Cottage: wide, one floor, big roof, porch with posts, shutters, picket fence and flowers
function cottage(c, accent) {
  const g = new THREE.Group(), wall = mat(['#fff4e0', '#f1e6d2', '#eaf1e6'][c.wall % 3]), wood = mat('#6e4528'), white = mat('#fbf7ef');
  const W = 3.4, D = 2.4, H = 2.1;
  g.add(box(W + 0.2, 0.3, D + 0.2, mat('#a59a8c'), 0, 0.15, 0));
  g.add(box(W, H, D, wall, 0, 0.3 + H / 2, 0));
  const rh = 1.6, half = D / 2 + 0.9, slope = Math.hypot(half, rh), ang = Math.atan2(rh, half), roofM = mat(accent);
  for (const s of [1, -1]) g.add(box(W + 0.5, 0.18, slope, roofM, 0, 0.3 + H + rh / 2 - 0.05, s * half / 2, 0, 0, s * ang));
  const tri = new THREE.Shape(); tri.moveTo(-D / 2, 0); tri.lineTo(D / 2, 0); tri.lineTo(0, rh * (D / 2) / half); tri.closePath();
  for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(tri), wall); m.position.set(s * W / 2, 0.3 + H, 0); m.rotation.y = s * Math.PI / 2; g.add(m); }
  g.add(box(W + 0.6, 0.14, 0.2, mat('#4a2f1f'), 0, 0.3 + H + rh, 0));
  // porch
  g.add(box(W, 0.12, 1.0, wood, 0, 0.36, D / 2 + 0.5));
  for (const x of [-1.55, -0.55, 0.55, 1.55]) g.add(box(0.12, 1.75, 0.12, white, x, 1.2, D / 2 + 0.92));
  for (const x of [-1.0, 1.0]) { g.add(box(0.75, 0.75, 0.04, glow(), x, 1.45, D / 2 + 0.02)); for (const s of [-1, 1]) g.add(box(0.26, 0.8, 0.04, mat(accent), x + s * 0.52, 1.45, D / 2 + 0.03)); flowerBox(g, x, 1.0, D / 2 + 0.14, 0.8, c.id); }
  g.add(box(0.75, 1.4, 0.05, mat('#7a4a2c'), 0, 1.04, D / 2 + 0.03));
  lamp(g, 0, 2.05, D / 2 + 0.12);
  g.add(box(0.5, 0.9, 0.5, mat('#9b5a43'), 1.1, 0.3 + H + rh * 0.7, -0.4));
  bush(g, -1.9, D / 2 + 0.6, 0.6, c.id); bush(g, 1.9, D / 2 + 0.6, 0.6, c.id + 3);
  g.userData.height = 0.3 + H + rh + 0.2; return g;
}

// 4) Villa (a wish, Folge 4): wide two-storey white villa, columns, big glass, roof terrace, small pool in front
function villa(c, accent) {
  const g = new THREE.Group(), white = mat('#fbfaf6', { roughness: 0.5 }), stone = mat('#cfc6b6'), dark = mat('#2e3338'), gold = mat('#e0b64a', { metalness: 0.6, roughness: 0.3 });
  g.add(box(3.8, 0.3, 3.2, stone, 0, 0.15, -0.2));
  g.add(box(3.6, 2.1, 2.6, white, 0, 0.3 + 1.05, -0.3));             // ground floor
  g.add(box(3.8, 0.16, 3.0, mat(accent), 0, 2.48, -0.15));            // floor slab in the community colour
  g.add(box(3.0, 1.9, 2.3, white, -0.2, 2.56 + 0.95, -0.45));         // upper floor
  g.add(box(3.15, 0.16, 2.45, mat(accent), -0.2, 4.54, -0.45));       // roof
  for (const x of [-1.6, -0.55, 0.55, 1.6]) g.add(cyl(0.1, 0.12, 2.1, white, x, 1.35, 1.2, 10)); // portico columns
  g.add(box(2.6, 1.6, 0.05, glass(), 0, 1.25, 1.0)); g.add(box(2.6, 1.6, 0.03, glow(), 0, 1.25, 0.98));
  g.add(box(0.8, 1.7, 0.06, mat(accent), 0, 1.15, 1.03)); g.add(box(0.06, 0.3, 0.06, gold, 0.3, 1.15, 1.08));
  g.add(box(2.2, 1.2, 0.05, glass(), -0.2, 3.45, 0.72)); g.add(box(2.2, 1.2, 0.03, glow(), -0.2, 3.45, 0.7));
  // roof terrace railing on the step in front of the upper floor
  g.add(box(3.7, 0.04, 0.04, dark, 0, 2.98, 1.33)); for (let i = 0; i < 10; i++) g.add(box(0.03, 0.42, 0.03, dark, -1.8 + i * 0.4, 2.77, 1.33));
  lamp(g, -1.15, 1.9, 1.05); lamp(g, 1.15, 1.9, 1.05);
  // small pool and palms-ish bushes in the front garden
  g.add(box(1.25, 0.12, 0.7, stone, 1.15, 0.06, 1.85)); g.add(box(1.05, 0.05, 0.5, mat('#4fc3f7', { emissive: '#29b6f6', emissiveIntensity: 0.35, roughness: 0.1 }), 1.15, 0.13, 1.85));
  bush(g, -1.45, 1.8, 0.75, c.id); pathTo(g, 1.2, 0.6);
  g.userData.height = 4.7; return g;
}

export function makeKiezHouse(c, accent = '#b5482f') {
  return [fachwerk, modern, tower, cottage, villa][styleOf(c)](c, accent);
}

// Wish fulfilled / returning commenter (level >= 2): a little fountain in the front garden and a golden star
// floating above the name tag (the plot is only 4 m, so nothing wide). Front = local +z. H = house height.
export function makeUpgrade(c, H) {
  const g = new THREE.Group(), gold = mat('#f2c14e', { emissive: '#ffb300', emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.4 });
  const stone = mat('#d8d0c2'), water = mat('#6cc7f0', { emissive: '#2a9dff', emissiveIntensity: 0.3, roughness: 0.1 });
  const fx = 1.05, fz = 2.05;
  g.add(cyl(0.48, 0.52, 0.26, stone, fx, 0.13, fz, 16)); g.add(cyl(0.4, 0.4, 0.05, water, fx, 0.27, fz, 16));
  g.add(cyl(0.06, 0.08, 0.45, stone, fx, 0.48, fz, 8)); g.add(cyl(0.18, 0.1, 0.08, water, fx, 0.74, fz, 12));
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), mat(FLOWERS[(c.id + i) % 5])); f.position.set(fx - 0.45 + i * 0.45, 0.32, fz + 0.5); g.add(f); }
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.26 : 0.62, a = Math.PI / 2 + i * Math.PI / 5; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }); geo.center();
  const star = new THREE.Mesh(geo, gold); star.position.set(0, H + 1.75, 0); star.castShadow = true; g.add(star); g.userData.star = star;
  return g;
}
