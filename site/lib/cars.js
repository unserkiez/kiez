// Look-alike cars for wishes (Folge 4, 2026-11-30): smooth side profiles extruded with a bevel, dark glass cabin,
// rims, lights. No logos or brand marks, only the recognisable silhouette. Front = local +x, ground at y 0.
import * as THREE from 'three';

const M = {};
function m(color, o = {}) { const k = color + JSON.stringify(o); return M[k] || (M[k] = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, ...o })); }
function paint(color) { return m(color, { roughness: 0.22, metalness: 0.55, envMapIntensity: 1.6 }); }
const GLASS = () => m('#2a3c4a', { roughness: 0.04, metalness: 0.6, envMapIntensity: 2.4 });
const TIRE = () => m('#151515', { roughness: 0.9 });
const RIM = () => m('#c8cdd3', { roughness: 0.25, metalness: 0.9 });
const LIGHT = () => m('#fff7d6', { emissive: '#ffe9a8', emissiveIntensity: 1.6 });
const TAIL = () => m('#ff3030', { emissive: '#ff1010', emissiveIntensity: 1.2 });
const DARK = () => m('#1f2226', { roughness: 0.6 });

// a closed outline from [x, y] points; [x, y, cx, cy] = quadratic curve through control point cx, cy
function shape(pts) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) p.length === 4 ? s.quadraticCurveTo(p[2], p[3], p[0], p[1]) : s.lineTo(p[0], p[1]);
  s.closePath(); return s;
}
function extrude(pts, width, mat, bevel = 0.06) {
  const g = new THREE.ExtrudeGeometry(shape(pts), { depth: width - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 16 });
  g.translate(0, 0, -(width - 2 * bevel) / 2); g.computeVertexNormals();
  const o = new THREE.Mesh(g, mat); o.castShadow = true; o.receiveShadow = true; return o;
}
function wheel(g, x, z, r, w, spokes = 5) {
  const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 28), TIRE()); t.rotation.x = Math.PI / 2; t.position.set(x, r, z); t.castShadow = true; g.add(t);
  const side = Math.sign(z), rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.66, r * 0.66, 0.02, 24), RIM()); rim.rotation.x = Math.PI / 2; rim.position.set(x, r, z + side * w / 2); g.add(rim);
  for (let i = 0; i < spokes; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(r * 1.15, 0.05, 0.03), DARK()); s.rotation.z = i * Math.PI / spokes; s.position.set(x, r, z + side * (w / 2 + 0.012)); g.add(s); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.16, r * 0.16, 0.03, 12), RIM()); hub.rotation.x = Math.PI / 2; hub.position.set(x, r, z + side * (w / 2 + 0.02)); g.add(hub);
}
function lamp(g, mat, x, y, z, w, h, d = 0.04) { const o = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), mat); o.position.set(x, y, z); g.add(o); return o; }

// side profiles (x: rear -> front, y: up). body = up to the belt line incl. roof pillars, cabin = glass
const CARS = {
  // rounded rear-engine sports coupe: frog-eye headlights, long falling roof
  porsche: { L: 2.2, W: 0.94, r: 0.2, wx: 0.7,
    body: [[-1.1, 0.2], [-1.12, 0.4, -1.13, 0.3], [-0.98, 0.52, -1.1, 0.5], [0.45, 0.5], [1.08, 0.36, 0.85, 0.48], [1.12, 0.24, 1.14, 0.32], [1.04, 0.14, 1.12, 0.15], [-1.02, 0.14]],
    cabin: [[-0.95, 0.5], [-0.15, 0.74, -0.55, 0.74], [0.08, 0.72], [0.5, 0.5]], cw: 0.78,
    roof: [[-0.6, 0.69], [-0.15, 0.755, -0.4, 0.76], [0.1, 0.735], [0.12, 0.7], [-0.15, 0.715, 0.0, 0.72], [-0.58, 0.65, -0.4, 0.72]], bp: -0.2, round: true },
  // low mid-engine wedge: long nose, cab forward, side intakes, small spoiler lip
  ferrari: { L: 2.3, W: 1.0, r: 0.2, wx: 0.74,
    body: [[-1.15, 0.18], [-1.16, 0.46], [-0.6, 0.5], [0.5, 0.44], [1.1, 0.3, 0.9, 0.4], [1.16, 0.2], [1.08, 0.12], [-1.05, 0.12]],
    cabin: [[-0.7, 0.5], [-0.2, 0.68, -0.45, 0.68], [0.1, 0.67], [0.6, 0.44]], cw: 0.8, roof: [[-0.5, 0.64], [-0.2, 0.695, -0.38, 0.7], [0.12, 0.69], [0.14, 0.65], [-0.2, 0.655]], bp: -0.25, intake: true },
  // big luxury saloon: long bonnet, upright grille, three boxes
  sclass: { L: 2.45, W: 1.0, r: 0.21, wx: 0.8,
    body: [[-1.2, 0.2], [-1.24, 0.5, -1.25, 0.32], [-1.1, 0.58, -1.22, 0.58], [1.05, 0.56], [1.22, 0.46, 1.2, 0.56], [1.23, 0.22], [1.15, 0.14], [-1.12, 0.14]],
    cabin: [[-0.95, 0.58], [-0.55, 0.88, -0.75, 0.86], [0.25, 0.88], [0.62, 0.58, 0.48, 0.74]], cw: 0.86, roof: [[-0.62, 0.83], [-0.5, 0.905], [0.27, 0.905], [0.33, 0.83]], bp: -0.12, grille: true },
  // sharp super-SUV: high body, sloping coupe roof, hexagon-ish nose
  urus: { L: 2.4, W: 1.05, r: 0.28, wx: 0.78,
    body: [[-1.18, 0.26], [-1.2, 0.66], [-1.05, 0.74], [0.75, 0.72], [1.2, 0.58, 1.05, 0.7], [1.22, 0.3], [1.1, 0.18], [-1.08, 0.18]],
    cabin: [[-1.02, 0.74], [-0.55, 1.04, -0.85, 1.0], [0.2, 1.04], [0.75, 0.72, 0.55, 0.9]], cw: 0.9, roof: [[-0.75, 0.97], [-0.5, 1.065, -0.7, 1.05], [0.22, 1.065], [0.3, 0.99], [-0.5, 0.995]], bp: -0.2, grille: true },
};

export function makeLookAlike(model, color) {
  const C = CARS[model]; if (!C) return null;
  const g = new THREE.Group(), body = paint(color);
  g.add(extrude(C.body, C.W, body, 0.07));
  const cab = extrude(C.cabin, C.cw, GLASS(), 0.05); g.add(cab);
  // roof panel and B-pillar in body colour, so the glass reads as windows and not as a helmet
  g.add(extrude(C.roof, C.cw + 0.03, body, 0.03));
  const top = Math.max(...C.cabin.map(p => p[1])), base = C.cabin[0][1];
  for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, top - base, 0.02), body); p.position.set(C.bp, (top + base) / 2 - 0.01, s * (C.cw / 2 + 0.002)); g.add(p); }
  // dark wheel arches on the body sides
  for (const s of [1, -1]) for (const x of [C.wx, -C.wx * 1.02]) { const a = new THREE.Mesh(new THREE.CircleGeometry(C.r * 1.2, 28, 0, Math.PI), m('#1a1c1f', { roughness: 0.8, side: THREE.DoubleSide })); a.position.set(x, C.r - 0.02, s * (C.W / 2 + 0.004)); g.add(a); }
  for (const s of [1, -1]) for (const x of [C.wx, -C.wx * 1.02]) wheel(g, x, s * (C.W / 2 - 0.04), C.r, 0.2, model === 'urus' ? 6 : 5);
  const fx = C.L / 2 + 0.01, bx = -C.L / 2 - 0.01, ly = model === 'urus' ? 0.6 : model === 'sclass' ? 0.47 : 0.33;
  if (C.round) for (const s of [1, -1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), LIGHT()); h.scale.set(0.7, 1, 1); h.position.set(0.98, 0.41, s * 0.3); g.add(h); }
  else for (const s of [1, -1]) lamp(g, LIGHT(), fx - 0.03, ly, s * (C.W / 2 - 0.2), 0.26, model === 'ferrari' ? 0.05 : 0.07);
  lamp(g, TAIL(), bx + 0.02, (model === 'urus' ? 0.62 : model === 'sclass' ? 0.5 : 0.42), 0, C.W - 0.1, 0.05);
  if (C.grille) lamp(g, DARK(), fx - 0.01, ly - (model === 'urus' ? 0.2 : 0.16), 0, model === 'urus' ? 0.75 : 0.42, model === 'urus' ? 0.18 : 0.16);
  if (C.intake) for (const s of [1, -1]) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.04), DARK()); k.position.set(-0.45, 0.34, s * (C.W / 2 + 0.005)); g.add(k); }
  if (model === 'porsche') { const lip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, C.W * 0.8), body); lip.position.set(-1.0, 0.54, 0); g.add(lip); }
  for (const s of [1, -1]) { const mir = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.1), body); const cx = C.cabin[C.cabin.length - 1][0] - 0.08; mir.position.set(cx, C.cabin[0][1] + 0.05, s * (C.cw / 2 + 0.07)); g.add(mir); }
  g.userData.lookAlike = model; return g;
}
