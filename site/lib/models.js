// Procedural village models: half-timbered houses, trees, fence, facilities, labels.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const matCache = {};
export function mat(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!matCache[k]) matCache[k] = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...opts });
  return matCache[k];
}
function box(w, h, d, m, x = 0, y = 0, z = 0, ry = 0, rz = 0, rx = 0) {
  const r = Math.min(w, h, d), o = new THREE.Mesh(r > 0.12 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(0.07, r * 0.22)) : new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = true; o.receiveShadow = true;
  return o;
}

const WALLS = ['#f4ead8', '#efe0c4', '#f7f1e6'];
const BEAMS = ['#5a3b26', '#6e4528', '#3f2a1c'];
const ROOFS = ['#b5482f', '#9c3d2a', '#c4673f', '#5d6168'];
const SHUT = ['#3f6e4a', '#2f5d7c', '#8a3b2e'];

// house front faces local +z. look = {roof, floors, beam, wall}
export function makeHouse(look, opts = {}) {
  const g = new THREE.Group();
  const W = opts.w || 3.2, D = opts.d || 2.8, FH = 2.0, F = opts.floors || look.floors;
  const H = FH * F;
  const wallM = mat(WALLS[look.wall]), beamM = mat(BEAMS[look.beam]), roofM = mat(opts.roofColor || ROOFS[look.roof]);
  // plinth
  g.add(box(W + 0.2, 0.35, D + 0.2, mat('#a59a8c'), 0, 0.175, 0));
  g.add(box(W, H, D, wallM, 0, 0.35 + H / 2, 0));
  const t = 0.13, p = 0.035, y0 = 0.35;
  // timber on front and back
  for (const s of [1, -1]) {
    const z = s * (D / 2 + p);
    for (const x of [-W / 2 + t / 2, 0, W / 2 - t / 2]) g.add(box(t, H, t, beamM, x, y0 + H / 2, z));
    for (let f = 0; f <= F; f++) g.add(box(W, t, t, beamM, 0, y0 + f * FH - (f === F ? t / 2 : -t / 2) + (f === 0 ? 0 : 0), z));
    for (let f = 0; f < F; f++) {
      const len = Math.hypot(W / 2, FH) * 0.98, ang = Math.atan2(FH, W / 2);
      g.add(box(len, t, t, beamM, -W / 4, y0 + f * FH + FH / 2, z, 0, ang));
      g.add(box(len, t, t, beamM, W / 4, y0 + f * FH + FH / 2, z, 0, -ang));
    }
  }
  // timber on sides
  for (const s of [1, -1]) {
    const x = s * (W / 2 + p);
    for (const z of [-D / 2 + t / 2, D / 2 - t / 2]) g.add(box(t, H, t, beamM, x, y0 + H / 2, z));
    for (let f = 0; f <= F; f++) g.add(box(t, t, D, beamM, x, y0 + Math.min(f * FH, H - t / 2) + (f === 0 ? t / 2 : 0), 0));
  }
  // windows + shutters on front (and back plain)
  const glass = mat('#6d8ea8', { roughness: 0.3 }), frame = mat('#fbf7ef'), sh = mat(SHUT[(look.roof + look.wall) % 3]);
  for (let f = 0; f < F; f++) {
    const cy = y0 + f * FH + 1.05;
    const xs = f === 0 && !opts.noDoor ? [-W / 3.3, W / 3.3] : [-W / 3.3, W / 3.3];
    for (const x of xs) {
      for (const s of [1, -1]) {
        const z = s * (D / 2 + 0.06);
        g.add(box(0.62, 0.74, 0.04, frame, x, cy, z));
        g.add(box(0.5, 0.62, 0.05, glass, x, cy, z));
        if (s === 1) { g.add(box(0.22, 0.74, 0.04, sh, x - 0.44, cy, z)); g.add(box(0.22, 0.74, 0.04, sh, x + 0.44, cy, z)); }
      }
    }
  }
  if (!opts.noDoor) {
    g.add(box(0.78, 1.35, 0.06, mat('#6b4329'), 0, y0 + 0.68, D / 2 + 0.06));
    g.add(box(0.9, 0.08, 0.1, beamM, 0, y0 + 1.4, D / 2 + 0.07));
  }
  // gable roof, ridge along x
  const ov = 0.38, rh = opts.roofH || 1.75, top = y0 + H;
  const half = D / 2 + ov, slope = Math.hypot(half, rh), ang = Math.atan2(rh, half);
  for (const s of [1, -1]) {
    const r = box(W + 0.6, 0.16, slope, roofM, 0, top + rh / 2, s * half / 2, 0, 0, s * ang);
    g.add(r);
  }
  // gable triangles
  const tri = new THREE.Shape(); tri.moveTo(-D / 2, 0); tri.lineTo(D / 2, 0); tri.lineTo(0, rh * (D / 2) / half); tri.closePath();
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(new THREE.ShapeGeometry(tri), wallM);
    m.position.set(s * W / 2, top, 0); m.rotation.y = s * Math.PI / 2; m.castShadow = true;
    const m2 = m.clone(); m2.rotation.y = -s * Math.PI / 2; m2.position.x = s * (W / 2 - 0.001);
    g.add(m, m2);
    g.add(box(t, rh * (D / 2) / half, t, beamM, s * (W / 2 + p), top + rh * (D / 2) / half / 2, 0));
  }
  g.add(box(W + 0.7, 0.14, 0.2, mat('#4a2f1f'), 0, top + rh + 0.02, 0));
  // chimney
  if (!opts.noChimney) g.add(box(0.42, 1.2, 0.42, mat('#9b5a43'), W / 4, top + rh * 0.6, -D / 5));
  g.userData.height = top + rh;
  return g;
}

export function makeTree(rng, scale = 1) {
  const g = new THREE.Group();
  const h = (1.4 + rng() * 0.8) * scale;
  g.add(box(0.28 * scale, h, 0.28 * scale, mat('#6b4a2f'), 0, h / 2, 0));
  const greens = ['#5d9a3f', '#4f8a37', '#6aa646', '#477f33'];
  const n = 3;
  for (let i = 0; i < n; i++) {
    const r = (0.9 + rng() * 0.5) * scale;
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(greens[Math.floor(rng() * 4)], { flatShading: true }));
    s.position.set((rng() - 0.5) * 0.9 * scale, h + r * 0.6 + i * 0.45 * scale, (rng() - 0.5) * 0.9 * scale);
    s.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    s.castShadow = true; s.receiveShadow = true;
    g.add(s);
  }
  return g;
}

export function makeBakery(lang) {
  const g = makeHouse({ roof: 1, floors: 1, beam: 0, wall: 1 }, { w: 5.2, d: 4.0, floors: 1, roofH: 2.3, noChimney: true });
  // brick oven chimney + awning + sign
  g.add(box(0.8, 3.6, 0.8, mat('#a4523a'), -1.6, 3.6, -0.6));
  const aw = box(3.4, 0.12, 1.2, mat('#d8a23a'), 0, 2.15, 2.55, 0, 0, 0, -0.35); g.add(aw);
  const sign = labelPlane(lang === 'ar' ? 'مخبز' : 'Bäckerei', { w: 3.0, h: 0.75, bg: '#3b2a1c', fg: '#f6d58e', size: 92 });
  sign.position.set(0, 3.05, 2.12); g.add(sign);
  // pretzel/bread crates
  for (let i = 0; i < 3; i++) g.add(box(0.6, 0.35, 0.45, mat('#c58a46'), -1.2 + i * 1.2, 0.5, 2.9));
  g.userData.height = 6; g.userData.chimney = new THREE.Vector3(-1.6, 5.6, -0.6);
  return g;
}

export function makeWell() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 1.0, 20, 1, true), mat('#a9a196', { side: THREE.DoubleSide, flatShading: true }));
  ring.position.y = 0.5; ring.castShadow = true; g.add(ring);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.14, 8, 24), mat('#968e83')); rim.rotation.x = Math.PI / 2; rim.position.y = 1.0; g.add(rim);
  const water = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), mat('#3f8fc2', { roughness: 0.15 })); water.rotation.x = -Math.PI / 2; water.position.y = 0.75; g.add(water);
  const wood = mat('#6e4528');
  g.add(box(0.18, 2.4, 0.18, wood, -1.25, 1.2, 0), box(0.18, 2.4, 0.18, wood, 1.25, 1.2, 0));
  g.add(box(2.8, 0.12, 0.12, wood, 0, 2.2, 0));
  const rm = mat('#9c3d2a');
  for (const s of [1, -1]) g.add(box(3.2, 0.1, 1.3, rm, 0, 2.75, s * 0.5, 0, 0, s * 0.75));
  g.add(box(0.35, 0.35, 0.35, mat('#7a5a3a'), 0, 1.7, 0));
  g.userData.height = 3.3;
  return g;
}

export function makeLinden(rng) {
  const g = makeTree(rng, 1.35);
  const bench = mat('#7a5232');
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const b = box(1.8, 0.12, 0.5, bench, Math.sin(a) * 2.3, 0.45, Math.cos(a) * 2.3, a);
    g.add(b);
  }
  return g;
}

// ---- text ----
const FONT = "'Cairo', sans-serif";
function isAr(s) { return /[؀-ۿ]/.test(s); }
export function textCanvas(text, { size = 64, bg = '#fff', fg = '#2b2118', pad = 34, weight = 800, radius = null, border = null } = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  x.font = `${weight} ${size}px ${FONT}`;
  const w = Math.ceil(x.measureText(text).width) + pad * 2, h = Math.ceil(size * 1.55);
  c.width = w; c.height = h + 16;
  x.font = `${weight} ${size}px ${FONT}`;
  const r = radius ?? h / 2;
  x.fillStyle = 'rgba(0,0,0,.18)'; rr(x, 3, 9, w - 6, h, r); x.fill();
  x.fillStyle = bg; rr(x, 0, 2, w, h, r); x.fill();
  if (border) { x.lineWidth = 6; x.strokeStyle = border; rr(x, 3, 5, w - 6, h - 6, r); x.stroke(); }
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.direction = isAr(text) ? 'rtl' : 'ltr';
  x.fillText(text, w / 2, 2 + h / 2 + size * 0.06);
  return c;
}
function rr(x, a, b, w, h, r) { x.beginPath(); x.roundRect(a, b, w, h, r); }

export function labelSprite(text, opts = {}) {
  const c = textCanvas(text, opts);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  const hgt = opts.worldH || 0.8;
  s.scale.set(hgt * c.width / c.height, hgt, 1);
  s.center.set(0.5, 0);
  s.renderOrder = 10;
  return s;
}
export function labelPlane(text, { w, h, bg, fg, size }) {
  const c = textCanvas(text, { size, bg, fg, radius: 18, pad: 40 });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * c.height / c.width), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.7 }));
  return m;
}

export function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); return t;
}
