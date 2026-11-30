// «Unser Kiez» website: the same village as the videos (same house modules, same plots), interactive.
// Data: data/kiez.json (built by tools/build_site.py). Polls it every minute, so new houses pop in live.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeTree, makeLinden, labelSprite, mat } from './lib/models.js';
import { makeKiezHouse, makeUpgrade } from './lib/houses.js';
import { makeLookAlike } from './lib/cars.js';
import { makeBot, makeDog, poseActor } from './lib/residents.js';

const $ = id => document.getElementById(id);
const lbar = $('lbar'); const prog = p => { lbar.style.width = Math.round(p * 100) + '%'; };
const DATA_URL = 'data/kiez.json';
const FILM = new URL(location.href).searchParams.get('film'); // video mode: tools/render_site.mjs drives window.renderAt(t)

await document.fonts.load("800 64px 'Cairo'").catch(() => {});
let data = await (await fetch(DATA_URL + '?v=' + Date.now())).json();
prog(0.15);
const COMM = Object.fromEntries(data.communities.map(c => [c.key, c]));

// ---------- renderer / scene ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!FILM });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
{
  const c = document.createElement('canvas'); c.width = 2; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#7fb6e6'); g.addColorStop(0.55, '#cfe4f2'); g.addColorStop(1, '#f3ead6');
  x.fillStyle = g; x.fillRect(0, 0, 2, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
}
scene.fog = new THREE.Fog('#e9e6d6', 160, 420);
const camera = new THREE.PerspectiveCamera(45, 1, 0.3, 800);
scene.add(new THREE.HemisphereLight('#bcd9ff', '#5e4e33', 1.1));
const sun = new THREE.DirectionalLight('#fff1d6', 2.6);
sun.position.set(-40, 60, 30); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
function fitShadow(R) { scene.fog.near = R * 2.2; scene.fog.far = R * 5.5; const c = sun.shadow.camera; Object.assign(c, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 220 }); c.updateProjectionMatrix(); }

function rngFrom(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------- ground, streets, plaza ----------
{
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#86b75a'; x.fillRect(0, 0, 512, 512); const r = rngFrom(7);
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${60 + r() * 60},${110 + r() * 60},${30 + r() * 30},${0.25 + r() * 0.3})`; x.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2 + r() * 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(80, 80); t.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
}
const BLOCK = 11;
const streets = new THREE.Group(); scene.add(streets);
function buildStreets(wall) {
  streets.clear(); const road = mat('#d9ccb0'), ext = wall + 1;
  for (let k = -12; k < 12; k++) {
    const p = (k + 0.5) * BLOCK; if (Math.abs(p) > ext) continue;
    const len = 2 * Math.sqrt(Math.max(0, ext * ext - p * p));
    for (const rot of [0, 1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(rot ? 3 : len, rot ? len : 3), road);
      m.rotation.x = -Math.PI / 2; m.position.set(rot ? p : 0, 0.02, rot ? 0 : p); m.receiveShadow = true; streets.add(m);
    }
  }
}
{
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 8.2), mat('#d2c7b6')); pl.rotation.x = -Math.PI / 2; pl.position.y = 0.025; pl.receiveShadow = true; scene.add(pl);
  scene.add(makeLinden(rngFrom(3)));
  const sign = labelSprite('Unser Kiez', { size: 70, bg: '#3b2a1c', fg: '#f6d58e', worldH: 1.0, radius: 16 }); sign.position.set(3.2, 1.2, 3.2); scene.add(sign);
}

// ---------- fence ----------
const fence = new THREE.Group(); scene.add(fence);
function buildFence(R) {
  fence.clear(); const n = Math.round(2 * Math.PI * R / 1.3), step = 2 * Math.PI / n;
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1.0, 0.16), mat('#8a6440'), n);
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.1, 0.07), mat('#9a7048'), n * 2);
  const d = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const a = i * step; d.position.set(R * Math.cos(a), 0.5, R * Math.sin(a)); d.rotation.set(0, -a, 0); d.scale.set(1, 1, 1); d.updateMatrix(); posts.setMatrixAt(i, d.matrix);
    for (const k of [0, 1]) { const am = a + step / 2, len = 2 * R * Math.sin(step / 2); d.position.set(R * Math.cos(am), 0.4 + k * 0.38, R * Math.sin(am)); d.rotation.set(0, -am + Math.PI / 2, 0); d.scale.set(len, 1, 1); d.updateMatrix(); rails.setMatrixAt(i * 2 + k, d.matrix); }
  }
  posts.castShadow = rails.castShadow = true; fence.add(posts, rails);
}

// ---------- trees outside the fence ----------
const trees = new THREE.Group(); scene.add(trees);
function buildTrees(wall) {
  trees.clear(); const r = rngFrom(11); let placed = 0;
  for (let i = 0; i < 1200 && placed < 200; i++) {
    const a = r() * Math.PI * 2, d = wall + 4 + Math.pow(r(), 0.7) * 70;
    const t = makeTree(r, 0.9 + r() * 0.6); t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); trees.add(t); placed++;
  }
}

// ---------- district flags ----------
const banners = new THREE.Group(); scene.add(banners);
function buildBanners() {
  banners.clear();
  for (const c of data.communities) {
    const w = c.w ?? 1, sub = w < 1 ? Math.round((c.sector % 1) / w) : 0, up = sub * 1.05;
    const a = -Math.PI + (c.sector + 0.5 * w) * 2 * Math.PI / data.sectors, r = 7.2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const ph = 3.4 + up, cw = w < 1 ? 0.75 : 1.3;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, ph, 8), mat('#5a4a3a')); pole.position.set(x, ph / 2, z); pole.castShadow = true; banners.add(pole);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.85, 0.04), mat(c.color)); cloth.position.set(x + (cw / 2 + 0.03) * Math.cos(a + Math.PI / 2), 2.95 + up, z + (cw / 2 + 0.03) * Math.sin(a + Math.PI / 2)); cloth.rotation.y = -a + Math.PI / 2; cloth.castShadow = true; banners.add(cloth);
    const lab = labelSprite(c.name, { size: 56, bg: c.color, fg: '#ffffff', worldH: 0.7 }); lab.position.set(x, 3.5 + up, z); banners.add(lab);
  }
}

// ---------- houses ----------
const houses = new Map(); // user -> {c, root, g, lab, H, born}
const pickables = [];
function simpleCar(color) {
  const g = new THREE.Group(), body = mat(color, { roughness: 0.3, metalness: 0.35 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.98), body); b.position.y = 0.4; b.castShadow = true; g.add(b);
  const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.38, 0.86), mat('#9cc7e0', { roughness: 0.1, metalness: 0.4 })); w.position.set(-0.1, 0.8, 0); g.add(w);
  for (const [px, pz] of [[0.6, 0.48], [-0.6, 0.48], [0.6, -0.48], [-0.6, -0.48]]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 14), mat('#1d1d1d')); wh.rotation.x = Math.PI / 2; wh.position.set(px, 0.2, pz); g.add(wh); }
  return g;
}
function addHouse(c, born = -1) {
  const comm = COMM[c.comm], color = comm ? comm.color : '#b5482f';
  const g = makeKiezHouse(c, color), root = new THREE.Group();
  root.position.set(c.x, 0, c.z); root.rotation.y = c.face; root.add(g); scene.add(root);
  const tile = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), mat(new THREE.Color('#86b75a').lerp(new THREE.Color(color), 0.45).getStyle()));
  tile.rotation.x = -Math.PI / 2; tile.position.y = 0.035; tile.receiveShadow = true; root.add(tile);
  if ((c.level || 1) >= 2) root.add(makeUpgrade(c, g.userData.height));
  for (const P of c.props || []) {
    if (P.type === 'car') { const car = makeLookAlike(P.model, P.color) || simpleCar(P.color || '#d6453d'); car.position.set(P.model === 'scooter' ? 1.25 : 0.15, 0, P.model === 'scooter' ? 2.7 : 3.55); root.add(car); }
  }
  const lab = labelSprite('@' + c.user, { size: 58, bg: '#ffffff', fg: '#2b2118', worldH: 0.62, border: color });
  lab.position.set(c.x, g.userData.height + 0.35, c.z); scene.add(lab);
  const h = { c, root, g, lab, H: g.userData.height, born };
  root.traverse(o => { if (o.isMesh) { o.userData.user = c.user; pickables.push(o); } });
  houses.set(c.user, h); return h;
}

function buildAll() {
  buildStreets(data.wall); buildFence(data.wall); buildTrees(data.wall); buildBanners(); fitShadow(data.wall + 10);
  const list = data.citizens;
  for (let i = 0; i < list.length; i++) { addHouse(list[i]); }
}
buildAll(); prog(0.7);

// ---------- robots on the plaza ----------
const actors = [];
{
  const spots = [{ k: 'bot', x: 2.6, z: -2.4, f: -0.8, acts: [{ a: 'wave', t0: 1, t1: 3.2 }] }, { k: 'bot', x: -2.8, z: 2.2, f: 2.3, acts: [{ a: 'look', t0: 0, t1: 4 }] }, { k: 'dog', x: -2.2, z: -2.9, f: 0.6, acts: [{ a: 'sit', t0: 2, t1: 6 }, { a: 'jump', t0: 6.5, t1: 7.5 }] }];
  spots.forEach((s, i) => {
    const o = s.k === 'bot' ? makeBot(['#f08a24', '#3b6fb6'][i % 2]) : makeDog(); scene.add(o);
    actors.push({ o, A: { keys: [{ t: 0, x: s.x, z: s.z, face: s.f }, { t: 99, x: s.x, z: s.z, face: s.f }], acts: s.acts }, ph: i * 1.7 });
  });
}

// ---------- highlight: golden ring + arrow over the found house ----------
const ring = new THREE.Mesh(new THREE.RingGeometry(2.5, 2.9, 48), new THREE.MeshBasicMaterial({ color: '#f2c14e', transparent: true, opacity: 0.9, depthWrite: false }));
ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; ring.visible = false; scene.add(ring);
const arrow = new THREE.Group(); {
  const m = mat('#f2c14e', { emissive: '#ffb300', emissiveIntensity: 0.5, roughness: 0.4 });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 20), m); cone.rotation.x = Math.PI; arrow.add(cone);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.9, 12), m); stem.position.y = 0.9; arrow.add(stem);
} arrow.visible = false; scene.add(arrow);
let selected = null;

// ---------- camera + controls ----------
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.maxPolarAngle = 1.38; controls.minDistance = 5; controls.maxDistance = 220;
controls.autoRotate = true; controls.autoRotateSpeed = 0.5; controls.screenSpacePanning = false;
function overview() { const d = Math.max(40, data.wall * (innerWidth < innerHeight ? 1.75 : 1.25)); return { pos: new THREE.Vector3(d * 0.45, d * 0.8, d * 0.6), tgt: new THREE.Vector3(0, 0, 0) }; }
{ const o = overview(); camera.position.copy(o.pos); controls.target.copy(o.tgt); }
let fly = null;
function flyTo(pos, tgt, dur = 1.4) { fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: tgt, s: performance.now(), dur: dur * 1000 }; controls.autoRotate = false; }
function flyToHouse(h) {
  const fwd = new THREE.Vector3(Math.sin(h.c.face), 0, Math.cos(h.c.face)); // the front of a house is local +z
  const tgt = new THREE.Vector3(h.c.x, h.H * 0.45, h.c.z);
  const k = innerWidth < innerHeight ? 1.45 : 1; // portrait phones see less sideways
  const pos = tgt.clone().addScaledVector(fwd, 9 * k).add(new THREE.Vector3(0, 15 * k, 0)).add(new THREE.Vector3(-fwd.z, 0, fwd.x).multiplyScalar(3 * k));
  flyTo(pos, tgt);
}
controls.addEventListener('start', () => { controls.autoRotate = false; fly = null; });

// ---------- UI ----------
function setCount() {
  $('count').textContent = `${data.houses} Häuser · Ziel ${data.goal}`;
  $('goalbar').style.width = Math.min(100, 100 * data.houses / data.goal) + '%';
}
setCount();
function rankRows() {
  const list = [...data.communities].sort((a, b) => b.count - a.count), max = Math.max(1, list[0]?.count || 1);
  $('rows').innerHTML = list.map((c, i) => `<div class="lb"><span class="r">${i + 1}</span><span class="n">${c.name}</span><span class="bar"><i style="width:${100 * c.count / max}%;background:${c.color}"></i></span><span class="c">${c.count}</span></div>`).join('');
}
const kiezName = c => c ? c.name.replace(/sch$/, 'scher').replace(/isch$/, 'ischer') + ' Kiez' : '';
function select(user, fly = true) {
  const h = houses.get(user); if (!h) return;
  selected = h; ring.visible = arrow.visible = true;
  ring.position.set(h.c.x, 0.06, h.c.z); ring.material.color.set(COMM[h.c.comm]?.color || '#f2c14e');
  const comm = COMM[h.c.comm];
  $('cav').textContent = h.c.user.replace(/[^a-z0-9]/gi, '').charAt(0).toUpperCase() || '@'; $('cav').style.background = comm?.color || '#999';
  $('cu').textContent = '@' + h.c.user; $('ck').textContent = kiezName(comm); $('ck').style.background = comm?.color || '#999';
  $('cm').textContent = `Haus Nr. ${h.c.id}` + (h.c.ep != null ? ` · gebaut in Folge ${h.c.ep}` : '') + ((h.c.level || 1) >= 2 ? ' · ⭐ Upgrade' : '');
  showWish(h.c);
  $('card').classList.add('show'); document.body.classList.add('carded');
  if (fly) flyToHouse(h);
  const u = new URL(location.href); u.searchParams.set('haus', h.c.user); history.replaceState(null, '', u);
}
function deselect() { selected = null; ring.visible = arrow.visible = false; $('card').classList.remove('show'); document.body.classList.remove('carded'); const u = new URL(location.href); u.searchParams.delete('haus'); history.replaceState(null, '', u); }
$('cx').onclick = deselect;
$('cgo').onclick = () => selected && flyToHouse(selected);
$('cshare').onclick = async () => {
  if (!selected) return; const url = location.origin + location.pathname + '?haus=' + encodeURIComponent(selected.c.user);
  const text = `Mein Haus in Unser Kiez: @${selected.c.user} 🏠`;
  try { if (navigator.share) await navigator.share({ title: 'Unser Kiez', text, url }); else { await navigator.clipboard.writeText(url); toast('Link kopiert ✓'); } } catch (e) {}
};
const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
function showWish(c) {
  const w = c.wish, st = c.stones || 0, box = $('wish');
  let html;
  if (c.done) html = '<span class="ok">✓ Dein Wunsch wurde gebaut!</span>' + (st ? ` · 🧱 ${st} Bausteine` : '');
  else if (w && w.no) html = `<div class="t">„${esc(w.t)}“</div><span class="no">Das bauen wir leider nicht.</span> Wünsch dir was anderes – schreib es unter das neueste Video!`;
  else if (w && c.founder) html = `<div class="t">„${esc(w.t)}“</div><span class="ok">👑 Gründer: gratis!</span> Kommt in einer der nächsten Folgen.`;
  else if (w) {
    const left = Math.max(0, w.cost - st);
    html = `Dein Wunsch: <div class="t">„${esc(w.t)}“</div><div class="st">🧱 ${st}/${w.cost}<span class="bar"><i style="width:${Math.min(100, 100 * st / w.cost)}%"></i></span></div>`
      + (left ? `Noch <b>${left}</b> ${left === 1 ? 'Freund' : 'Freunde'}: Schick ihnen das Video – sie schreiben ihre Herkunft + <b>von @${esc(c.user)}</b>.` : '<span class="ok">Genug Bausteine! Dein Wunsch kommt ins nächste Video.</span>');
  } else html = (c.founder ? '👑 Gründer · ' : '') + `Noch kein Wunsch. Schreib ihn unter das neueste Video!` + (st ? ` · 🧱 ${st} Bausteine` : '');
  box.innerHTML = html;
}
$('cinv').onclick = async () => {
  if (!selected) return; const u = selected.c.user, url = location.origin + location.pathname + '?haus=' + encodeURIComponent(u);
  const text = `Ich wohne in Unser Kiez 🏠 Willst du auch ein Haus mit deinem Namen? Folge @unser.kiez und schreib unter das neueste Video deine Herkunft + „von @${u}“ – dann bekommst du dein Haus und ich einen Baustein 🧱`;
  try { if (navigator.share) await navigator.share({ title: 'Unser Kiez', text, url }); else { await navigator.clipboard.writeText(text + ' ' + url); toast('Einladung kopiert ✓ – schick sie deinen Freunden!'); } } catch (e) {}
};
let toastT = 0;
function toast(msg, ms = 2600) { const t = $('toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => t.style.display = 'none', ms); }

const norm = s => s.trim().replace(/^@/, '').toLowerCase();
function matches(q) { q = norm(q); if (!q) return []; const all = [...houses.keys()]; return [...all.filter(u => u.startsWith(q)), ...all.filter(u => !u.startsWith(q) && u.includes(q))].slice(0, 6); }
let sIdx = -1;
function showSugg() {
  const m = matches($('q').value), box = $('sugg'); sIdx = -1;
  if (!m.length) { box.style.display = 'none'; return; }
  box.innerHTML = m.map(u => `<div data-u="${u}"><i style="background:${COMM[houses.get(u).c.comm]?.color || '#999'}"></i>@${u}</div>`).join(''); box.style.display = 'block';
}
$('q').addEventListener('input', showSugg);
$('q').addEventListener('keydown', e => {
  const items = [...$('sugg').children]; if (!items.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sIdx = (sIdx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; items.forEach((d, i) => d.classList.toggle('on', i === sIdx)); }
});
$('sugg').addEventListener('click', e => { const d = e.target.closest('[data-u]'); if (d) { $('q').value = '@' + d.dataset.u; $('sugg').style.display = 'none'; select(d.dataset.u); $('q').blur(); } });
$('search').addEventListener('submit', e => {
  e.preventDefault(); const items = [...$('sugg').children]; let u = sIdx >= 0 ? items[sIdx].dataset.u : norm($('q').value);
  $('sugg').style.display = 'none'; $('q').blur();
  if (!houses.has(u)) { const m = matches(u); if (m.length === 1) u = m[0]; }
  if (houses.has(u)) select(u);
  else if (u) { toast(`@${u} hat noch kein Haus. So bekommst du eins 👇`, 2200); setTimeout(() => $('how').classList.add('show'), 900); }
});
$('bHow').onclick = () => $('how').classList.add('show');
$('bRank').onclick = () => { rankRows(); $('rank').classList.add('show'); };
$('bTop').onclick = () => { deselect(); const d = Math.max(40, data.wall * 2.6); flyTo(new THREE.Vector3(0.01, d, 0.01), new THREE.Vector3(0, 0, 0)); };
document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s || e.target.hasAttribute('data-close')) s.classList.remove('show'); }));

// tap a house
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let down = null;
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
  ptr.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ptr, camera);
  const hit = ray.intersectObjects(pickables, false)[0];
  if (hit) select(hit.object.userData.user); else if (selected) deselect();
});

// ---------- live: poll the data, pop new houses in ----------
async function poll() {
  try {
    const d = await (await fetch(DATA_URL + '?v=' + Date.now())).json(); if (d.updated === data.updated) return;
    const wallChanged = d.wall !== data.wall, commChanged = d.communities.length !== data.communities.length;
    data = d; for (const c of d.communities) COMM[c.key] = c;
    if (wallChanged) { buildStreets(d.wall); buildFence(d.wall); buildTrees(d.wall); fitShadow(d.wall + 10); }
    if (commChanged) buildBanners();
    const fresh = d.citizens.filter(c => !houses.has(c.user));
    for (const c of fresh) addHouse(c, performance.now());
    setCount();
    if (fresh.length) toast(fresh.length === 1 ? `Neues Haus: @${fresh[0].user} 🏠` : `${fresh.length} neue Häuser! 🏠`);
  } catch (e) {}
}
if (!FILM) setInterval(poll, 60000);

// ---------- loop ----------
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const clock = new THREE.Clock(), tmp = new THREE.Vector3();
const ease = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
function tick(t, now) {
  // name tags: only near ones (thousands of houses later), the selected one always
  for (const h of houses.values()) {
    const d = tmp.set(h.c.x, h.H, h.c.z).distanceTo(camera.position);
    h.lab.visible = h === selected || d < 70;
    if (h.born > 0) { const u = Math.min(1, Math.max(0, (now - h.born) / 900)), s = u < 1 ? 1 - Math.pow(1 - u, 3) * Math.cos(u * 9) : 1; h.root.scale.set(1, Math.max(0.01, s), 1); h.lab.visible = h.lab.visible && u > 0.6; if (u >= 1) h.born = -1; }
  }
  if (selected) { const b = Math.sin(t * 3); arrow.position.set(selected.c.x, selected.H + 2.6 + b * 0.3, selected.c.z); arrow.rotation.y = t; ring.material.opacity = 0.6 + 0.3 * Math.sin(t * 4); }
  for (const a of actors) poseActor(a.o, a.A, t % 9, a.ph);
  sun.position.set(controls.target.x - 40, 60, controls.target.z + 30); sun.target.position.copy(controls.target);
  renderer.render(scene, camera);
}
function frame() {
  const now = performance.now();
  if (fly) { const u = Math.min(1, (now - fly.s) / fly.dur), k = ease(u); camera.position.lerpVectors(fly.p0, fly.p1, k); controls.target.lerpVectors(fly.t0, fly.t1, k); if (u >= 1) fly = null; }
  controls.update();
  tick(clock.getElapsedTime(), now);
  requestAnimationFrame(frame);
}
prog(1);
if (FILM) $('load').remove();
else { requestAnimationFrame(frame); setTimeout(() => { $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 500); }, 250); }

// deep link: ?haus=name
const want = new URL(location.href).searchParams.get('haus');
if (want && !FILM) setTimeout(() => { const u = norm(want); if (houses.has(u)) select(u); else { toast(`@${u} hat noch kein Haus.`); } }, 700);
window.__kiez = { houses, select, deselect, data: () => data, tick, camera, controls, addHouse, rankRows, COMM, THREE, ease, ring, arrow };
if (FILM) await import(`/film/${FILM}.js`);
