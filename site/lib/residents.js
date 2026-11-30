// Kiez residents: faceless robots, no humans. Humanoid builder bots (visor, no face) and quadruped robot dogs.
// Every pose is a pure function of time, driven by actor scripts from the timeline.
import * as THREE from 'three';
import { mat } from './models.js';

const SHELL = '#eef0f2', JOINT = '#3a3f46', VISOR = '#14181d';
const visorM = () => mat(VISOR, { roughness: 0.15, metalness: 0.6 });
function mesh(geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; }
function pivot(parent, x, y, z) { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; }
function capsule(r, len, m, y) { return mesh(new THREE.CapsuleGeometry(r, len, 4, 10), m, 0, y, 0); }

// big glowing eyes with a small highlight, drawn on the screen; they blink
const eyeM = () => mat('#8ff0ff', { emissive: '#6fe3ff', emissiveIntensity: 1.6, roughness: 0.3 });
function addEyes(head, dx, y, z, r) {
  const out = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * dx, y, z); head.add(e);
    const ball = new THREE.Mesh(new THREE.CircleGeometry(r, 24), eyeM()); ball.scale.y = 1.25; e.add(ball);
    const hi = new THREE.Mesh(new THREE.CircleGeometry(r * 0.32, 12), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 2 }));
    hi.position.set(-r * 0.3, r * 0.42, 0.002); e.add(hi);
    out.push(e);
  }
  return out;
}
function blink(eyes, t, ph) { const k = (t * 0.31 + ph * 0.137) % 1, b = k < 0.035 ? 1 - Math.sin(k / 0.035 * Math.PI) : 1; for (const e of eyes) e.scale.y = Math.max(0.08, b); }

// ---------- humanoid builder (about 1.9 m) ----------
export function makeBot(accent = '#f08a24') {
  const g = new THREE.Group(), shell = mat(SHELL, { roughness: 0.45 }), joint = mat(JOINT, { roughness: 0.6 }), acc = mat(accent, { roughness: 0.5 });
  const hip = pivot(g, 0, 0.98, 0);
  hip.add(mesh(new THREE.BoxGeometry(0.36, 0.14, 0.22), joint));
  const torso = pivot(hip, 0, 0.08, 0);
  torso.add(mesh(new THREE.BoxGeometry(0.46, 0.5, 0.28), shell, 0, 0.3, 0));
  torso.add(mesh(new THREE.BoxGeometry(0.47, 0.07, 0.29), acc, 0, 0.42, 0));      // chest stripe
  torso.add(mesh(new THREE.BoxGeometry(0.2, 0.12, 0.02), joint, 0, 0.24, 0.15));  // chest panel
  torso.add(mesh(new THREE.BoxGeometry(0.3, 0.32, 0.12), joint, 0, 0.32, -0.19)); // battery pack
  const neck = pivot(torso, 0, 0.6, 0);
  neck.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), joint, 0, 0.04, 0));
  const head = pivot(neck, 0, 0.1, 0);
  const skull = mesh(new THREE.SphereGeometry(0.17, 18, 14), shell, 0, 0.14, 0); skull.scale.set(1, 1.08, 1.02); head.add(skull);
  // dark visor wrapped on the front half: a sensor band, no eyes, no face
  const vis = mesh(new THREE.SphereGeometry(0.176, 24, 12, Math.PI / 2 - 1.05, 2.1, 0.98, 0.9), visorM(), 0, 0.14, 0); vis.scale.set(1, 1.08, 1.02); head.add(vis);
  const eyes = addEyes(head, 0.064, 0.15, 0.176, 0.05); // big friendly eyes on the visor
  const helmet = mesh(new THREE.SphereGeometry(0.18, 16, 8, 0, Math.PI * 2, 0, 1.2), acc, 0, 0.17, 0); head.add(helmet); // hard hat
  head.add(mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 18), acc, 0, 0.2, 0.02));
  const arm = s => {
    const sh = pivot(torso, s * 0.3, 0.5, 0);
    sh.add(mesh(new THREE.SphereGeometry(0.075, 10, 8), joint));
    sh.add(capsule(0.055, 0.26, shell, -0.2));
    const el = pivot(sh, 0, -0.38, 0);
    el.add(mesh(new THREE.SphereGeometry(0.055, 10, 8), joint));
    el.add(capsule(0.05, 0.24, joint, -0.17));
    el.add(mesh(new THREE.BoxGeometry(0.09, 0.11, 0.07), shell, 0, -0.36, 0));
    return { sh, el };
  };
  const leg = s => {
    const hp = pivot(hip, s * 0.12, -0.04, 0);
    hp.add(capsule(0.075, 0.3, shell, -0.22));
    const kn = pivot(hp, 0, -0.46, 0);
    kn.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), joint));
    kn.add(capsule(0.06, 0.3, joint, -0.22));
    kn.add(mesh(new THREE.BoxGeometry(0.13, 0.07, 0.24), shell, 0, -0.46, 0.04));
    return { hp, kn };
  };
  const L = arm(-1), R = arm(1), LL = leg(-1), RL = leg(1);
  const plank = mesh(new THREE.BoxGeometry(1.6, 0.07, 0.24), mat('#c8955c'), 0, 0.02, 0.32); plank.visible = false;
  torso.add(plank); plank.position.set(0, 0.42, 0.34);
  const hammer = new THREE.Group(); hammer.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 8), mat('#7a5232'), 0, -0.12, 0)); hammer.add(mesh(new THREE.BoxGeometry(0.16, 0.08, 0.08), joint, 0, -0.3, 0));
  hammer.position.set(0, -0.36, 0.05); hammer.rotation.x = Math.PI / 2; hammer.visible = false; R.el.add(hammer);
  g.userData = { kind: 'bot', hip, torso, head, L, R, LL, RL, plank, hammer, eyes };
  return g;
}

// ---------- quadruped robot dog ----------
export function makeDog(accent = '#f2c14e') {
  const g = new THREE.Group(), shell = mat('#d6dade', { roughness: 0.4 }), joint = mat(JOINT, { roughness: 0.6 });
  const body = pivot(g, 0, 0.52, 0);
  body.add(mesh(new THREE.BoxGeometry(0.34, 0.2, 0.78), shell));
  body.add(mesh(new THREE.BoxGeometry(0.3, 0.06, 0.5), joint, 0, 0.12, -0.04));
  body.add(mesh(new THREE.BoxGeometry(0.35, 0.04, 0.2), mat(accent), 0, 0.1, 0.22));
  const head = pivot(body, 0, 0.02, 0.4);
  head.add(mesh(new THREE.BoxGeometry(0.26, 0.15, 0.16), shell, 0, 0, 0.06));
  head.add(mesh(new THREE.BoxGeometry(0.22, 0.11, 0.02), visorM(), 0, 0.005, 0.145)); // screen
  const eyes = addEyes(head, 0.05, 0.008, 0.157, 0.036);
  head.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 12), joint, 0, -0.1, 0.1)); // lidar
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const hp = pivot(body, sx * 0.2, -0.04, sz * 0.3);
    hp.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), joint));
    hp.add(mesh(new THREE.BoxGeometry(0.08, 0.26, 0.1), shell, 0, -0.13, 0));
    const kn = pivot(hp, 0, -0.26, 0);
    kn.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), joint));
    kn.add(mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.24, 8), joint, 0, -0.12, 0));
    kn.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), mat('#22262b'), 0, -0.24, 0));
    legs.push({ hp, kn, ph: (sx === sz ? 0 : Math.PI) }); // diagonal pairs trot together
  }
  g.userData = { kind: 'dog', body, head, legs, eyes };
  return g;
}

// ---------- posing ----------
// actor = { type:'bot'|'dog', accent, s, keys:[{t,x,z,face?}], acts:[{a:'hammer'|'wave'|'carry'|'sit'|'look'|'jump', t0, t1}] }
const sm = u => u * u * (3 - 2 * u);
function track(keys, t) {
  let i = 0; while (i < keys.length - 1 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  if (b === a || t <= a.t) return { x: a.x, z: a.z, face: a.face, v: 0, dir: null };
  const u = Math.min(1, (t - a.t) / (b.t - a.t)), e = sm(u), dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
  const moving = u < 1 && d > 0.05;
  return { x: a.x + dx * e, z: a.z + dz * e, face: moving ? Math.atan2(dx, dz) : (b.face ?? Math.atan2(dx, dz)), v: moving ? 6 * u * (1 - u) * d / (b.t - a.t) : 0 };
}
const act = (A, name, t) => { for (const x of A.acts || []) if (x.a === name && t >= x.t0 && t < x.t1) return Math.min(1, (t - x.t0) / 0.25, (x.t1 - t) / 0.25); return 0; };

export function poseActor(o, A, t, phase = 0) {
  const p = track(A.keys, t), u = o.userData, s = A.s || 1;
  // turning: ease heading so pivots look smooth
  o.userData.face = p.face ?? o.userData.face ?? 0;
  o.position.set(p.x, 0, p.z); o.rotation.y = o.userData.face; o.scale.setScalar(s);
  const w = Math.min(1, p.v / 1.2), f = t * (u.kind === 'dog' ? 13 : 7.5) + phase, br = Math.sin(t * 2.2 + phase);
  blink(u.eyes, t, phase);
  if (u.kind === 'bot') {
    const ham = act(A, 'hammer', t), wav = act(A, 'wave', t), car = act(A, 'carry', t) > 0, lk = act(A, 'look', t), jp = act(A, 'jump', t);
    u.hip.position.y = 0.98 + Math.abs(Math.sin(f)) * 0.04 * w - ham * 0.12 + jp * Math.abs(Math.sin(t * 9 + phase)) * 0.35;
    u.torso.rotation.set(0.05 * w + ham * 0.25, Math.sin(f) * 0.08 * w, 0);
    u.head.rotation.set(br * 0.03 + ham * 0.2 - lk * 0.25, Math.sin(t * 0.8 + phase) * 0.35 * (1 - w) * (1 - ham), 0);
    u.LL.hp.rotation.x = Math.sin(f) * 0.6 * w - ham * 0.5; u.LL.kn.rotation.x = Math.max(0, Math.sin(f + 1.4)) * 0.9 * w + ham * 0.9;
    u.RL.hp.rotation.x = -Math.sin(f) * 0.6 * w - ham * 0.2; u.RL.kn.rotation.x = Math.max(0, -Math.sin(f - 1.4)) * 0.9 * w + ham * 0.4;
    // arms
    if (car) { for (const a of [u.L, u.R]) { a.sh.rotation.set(-1.25, 0, 0); a.el.rotation.set(-0.35, 0, 0); } u.L.sh.rotation.z = 0.15; u.R.sh.rotation.z = -0.15; }
    else {
      u.L.sh.rotation.set(-Math.sin(f) * 0.5 * w, 0, -0.12 - br * 0.02); u.L.el.rotation.set(-0.25 - 0.3 * w, 0, 0);
      u.R.sh.rotation.set(Math.sin(f) * 0.5 * w, 0, 0.12 + br * 0.02); u.R.el.rotation.set(-0.25 - 0.3 * w, 0, 0);
      if (ham) { const sw = Math.sin(t * 11 + phase); u.R.sh.rotation.set(-1.0 - 0.9 * ham * (0.5 + 0.5 * sw), 0, 0.15); u.R.el.rotation.set(-0.6 * ham, 0, 0); }
      if (wav) { u.R.sh.rotation.set(-0.2, 0, 2.6 * wav); u.R.el.rotation.set(0, 0, 0.5 * Math.sin(t * 10 + phase) * wav); }
    }
    u.plank.visible = car; u.hammer.visible = ham > 0.01;
  } else {
    const sit = act(A, 'sit', t), jp = act(A, 'jump', t);
    u.body.position.y = 0.52 + Math.abs(Math.sin(f)) * 0.03 * w - sit * 0.14 + jp * Math.abs(Math.sin(t * 8 + phase)) * 0.3;
    u.body.rotation.set(-sit * 0.32 + Math.sin(f * 2) * 0.02 * w, 0, 0);
    u.head.rotation.set(sit * 0.35 + br * 0.04, Math.sin(t * 0.9 + phase) * 0.4 * (1 - w), 0);
    u.legs.forEach((l, i) => {
      const k = Math.sin(f + l.ph), back = i > 1;
      l.hp.rotation.x = 0.5 + k * 0.45 * w + (back ? sit * 0.9 : -sit * 0.2);
      l.kn.rotation.x = -1.0 - Math.max(0, k) * 0.5 * w - (back ? sit * 0.7 : 0);
    });
  }
}
