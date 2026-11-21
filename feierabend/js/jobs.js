// Jobs als kurze Minispiele. Ein Prüfer (Herr Klopfer, RUK, oder Frau Lineal, AFL) läuft mit, kommentiert und schreibt am Schluss einen Prüfbericht.
// Job-Sachen kommen aus dem Vorrat in props.js (POOL). Der Host aktiviert sie; ein Gast bittet den Host darum ('jspawn').
// Der Prüfer ist nur beim Spieler mit dem Job sichtbar.
import * as THREE from 'three';
import { Char, chars } from './chars.js';
import { toon } from './toon.js';
import { terrainY } from './solid.js';
import { PRUEFER, prueferLine, prueferName, note, noteLabel, w as W, LAND } from './region.js';

let X = null;          // Zugriff auf main.js (wird mit initJobs gesetzt)
export let J = null;   // laufender Job
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const clamp01 = v => Math.max(0, Math.min(1, v));

export function initJobs(ctx) { X = ctx; }
const team = () => Math.max(1, Math.min(4, X.teamSize ? X.teamSize() : 1));   // Spieler im Raum → mehr Arbeit

// ---------------- Vorrat ----------------
export function hostSpawn(kind, x, y, z, owner) {
  const b = X.bodies.find(q => q.pool === kind && !q.alive); if (!b) return null;
  b.alive = true; b.held = null; b.p.set(x, y, z); b.v.set(0, 0, 0); b.w.set(0, 0, 0); b.sleep = 0; b.fallen = false; b.mesh.visible = true; b.lastBy = null; b.owner = owner; return b;
}
export function hostFree(b) { b.alive = false; b.held = null; b.p.set(640, -40, 640); b.v.set(0, 0, 0); }
function spawn(kind, x, z, y) { y = y ?? terrainY(x, z) + 0.6; if (X.net.host || !X.net.on) hostSpawn(kind, x, y, z, X.net.id || 'solo'); else X.toHost({ t: 'jspawn', k: kind, p: [x, y, z] }); }
function free(b) { if (X.net.host) hostFree(b); else { b.alive = false; X.toHost({ t: 'jfree', id: b.id }); } }
const active = (...kinds) => X.bodies.filter(b => b.pool && b.alive && kinds.includes(b.pool));
const resting = b => !b.held && b.v.length() < 1.2;

// ---------------- Markierungen ----------------
const mkMat = toon('#F2C230', { emissive: '#F2C230', emissiveIntensity: 0.6 }), beamMat = new THREE.MeshBasicMaterial({ color: '#F2C230', transparent: true, opacity: 0.22, depthWrite: false });
function marker(x, y, z, col) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 30, 10, 1, true), col ? new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, depthWrite: false }) : beamMat); beam.position.y = 15; g.add(beam);
  const a = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.8, 8), col ? toon(col, { emissive: col, emissiveIntensity: 0.6 }) : mkMat); a.rotation.x = Math.PI; a.position.y = 2.6; g.add(a); g.userData.arrow = a;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 6, 24), col ? toon(col) : mkMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.1; g.add(ring);
  X.scene.add(g); J.markers.push(g); return g;
}
function dropMarker(m) { if (!m) return; m.removeFromParent(); J.markers = J.markers.filter(q => q !== m); }

// ---------------- Prüfer ----------------
function makePruefer(k) {
  const P = PRUEFER[k], c = new Char(X.scene, P.col, { villager: true, hat: k === 'ruk' ? 'filz' : 'tuch', hatColor: P.hatCol, kind: 'pruefer', name: prueferName(k) });
  const tool = new THREE.Mesh(k === 'ruk' ? new THREE.CylinderGeometry(0.04, 0.04, 0.4, 6) : new THREE.BoxGeometry(0.05, 0.6, 0.02), toon(k === 'ruk' ? '#8B5A35' : '#F2C230')); tool.position.set(0, -0.32, 0.08); tool.rotation.x = 0.4; c.b.arms[1].add(tool);
  if (k === 'ruk') { const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.08), toon('#5E6468')); head.position.y = -0.2; tool.add(head); }
  const me = X.me; c.place(me.p.x + 2, me.p.y + 0.3, me.p.z + 2); c.voice = X.A.voiceFor(prueferName(k)); c.k = k; return c;
}
function say(key, force) {
  if (!J || !J.pr) return; const now = performance.now(); if (!force && now - J.sayT < 3500) return; J.sayT = now;
  const line = prueferLine(key); $('jobSay').innerHTML = `<b>${prueferName(J.def.p)}:</b> ${line}`; $('jobSay').classList.remove('hidden');
  X.A.speak(X.LG.syllables(X.LG.translate(line)), J.pr.voice, { gain: 0.8, mood: line.endsWith('!') ? '!' : '' }); J.pr.b.armS[1].v += 8;
}
function stepPruefer(dt) {
  const c = J.pr, me = X.me; if (!c) return;
  const tx = me.p.x - Math.sin(me.yaw) * 3, tz = me.p.z - Math.cos(me.yaw) * 3, dx = tx - c.p.x, dz = tz - c.p.z, d = Math.hypot(dx, dz);
  if (d > 60) c.place(tx, terrainY(tx, tz) + 1, tz);
  const sp = d > 2 ? Math.min(me.inVeh || me.ride ? 14 : 7.5, d * 1.4) : 0;
  c.tyawOverride = d > 2 ? Math.atan2(dx, dz) : Math.atan2(me.p.x - c.p.x, me.p.z - c.p.z);
  c.step(dt, { x: d > 0.01 ? dx / d * sp : 0, z: d > 0.01 ? dz / d * sp : 0 }, false, X.hooks);
  if (Math.random() < dt * 0.6) c.b.armS[1].v += 4;   // klopft / misst ständig
}

// ---------------- Jobs ----------------
const VILLAGE_DOORS = () => X.SPOTS.doors.filter(d => Math.hypot(d.x, d.z) < 58);
const DEFS = {
  post: {
    time: 150, intro: 'Pakete bei der Post holen und an die markierten Häuser bringen.',
    start() { const P = X.HOUSES[5].door; J.base = P; J.N = Math.min(14, 6 + (team() - 1) * 3); for (let i = 0; i < J.N; i++) spawn(i % 3 === 2 ? 'paketZ' : 'paket', P[0] + rnd(-2, 2), P[1] + rnd(-2, 2));
      J.targets = VILLAGE_DOORS().filter(d => Math.hypot(d.x - P[0], d.z - P[1]) > 8).sort(() => Math.random() - 0.5).slice(0, J.N).map(d => ({ ...d, m: marker(d.x, terrainY(d.x, d.z), d.z) })); J.N = J.targets.length; J.ok = 0; J.okZ = 0; J.broken = 0; },
    step() { for (const t of J.targets) { if (t.done) continue; for (const b of active('paket', 'paketZ')) if (resting(b) && Math.hypot(b.p.x - t.x, b.p.z - t.z) < 2.2) { t.done = true; dropMarker(t.m); J.ok++; if (b.pool === 'paketZ') J.okZ++; free(b); say('gut', true); X.A.fun('collect'); break; } }
      J.status = `Zugestellt ${J.ok} / ${J.N} · Bruch ${J.broken}`; if (J.ok + J.broken >= J.N || J.targets.every(t => t.done)) return true; },
    burst(b) { if (b.pool === 'paketZ') { J.broken++; say('kaputt', true); } },
    score() { return { s: clamp01(J.ok / J.N - J.broken * 0.12 + J.bonus * 0.15), rows: [['Zugestellt', `${J.ok} / ${J.N}`], ['davon zerbrechlich heil', J.okZ], ['Bruch', J.broken]] }; },
  },
  kehricht: {
    time: 170, intro: `${W('sack')}e in den Wagen schleudern, Flaschen ins ${W('glas')}.`,
    start() { const D = VILLAGE_DOORS().sort(() => Math.random() - 0.5); J.N = Math.min(20, 9 + (team() - 1) * 4); for (let i = 0; i < J.N; i++) { const d = D[i % D.length]; spawn(i % 3 === 2 ? 'flasche' : 'sack', d.x + rnd(-1, 1), d.z + rnd(-1, 1)); }
      J.wm = marker(X.SPOTS.kwagen.x, X.SPOTS.kwagen.y0, X.SPOTS.kwagen.z); J.ok = 0; J.bad = 0; J.broken = 0; },
    step() {
      const K = X.SPOTS.kwagen, G = X.SPOTS.altglas;
      for (const b of active('sack', 'flasche')) {
        if (b.held) continue;
        const dx = b.p.x - K.x, dz = b.p.z - K.z, c = Math.cos(K.rot), s = Math.sin(K.rot), lx = dx * c - dz * s, lz = dx * s + dz * c;
        const inW = Math.abs(lx) < K.hx && Math.abs(lz) < K.hz && b.p.y > K.y0 && b.p.y < K.y1 + 1, inG = Math.hypot(b.p.x - G.x, b.p.z - G.z) < G.r && b.p.y < G.y + 2.6;
        if (inW || inG) { const right = (inW && b.pool === 'sack') || (inG && b.pool === 'flasche'); if (right) { J.ok++; say('gut'); X.A.fun('thud', 0, 2); } else { J.bad++; say('falsch', true); } free(b); }
      }
      J.status = `Entsorgt ${J.ok} / ${J.N} · falsch ${J.bad}`; if (!active('sack', 'flasche').length && J.t > 2) return true;
    },
    burst(b) { if (b.pool === 'flasche') { J.broken++; say('kaputt', true); } },
    score() { return { s: clamp01(J.ok / J.N - J.bad * 0.1 - J.broken * 0.08 + J.bonus * 0.15), rows: [['Richtig entsorgt', `${J.ok} / ${J.N}`], ['Falsch getrennt', J.bad], ['Scherben', J.broken]] }; },
  },
  huhn: {
    time: 160, intro: `Entlaufene ${W('huhn')}er einfangen und ins Gehege beim Bauernhof bringen.`,
    start() { const G = X.SPOTS.gehege; J.N = Math.min(12, 6 + (team() - 1) * 2); for (let i = 0; i < J.N; i++) { const a = rnd(0, 6.28), r = rnd(16, 45); spawn('huhn', G.x + Math.cos(a) * r, G.z + Math.sin(a) * r); } J.gm = marker(G.x, terrainY(G.x, G.z), G.z); J.ok = 0; J.thrown = 0; },
    step() { const G = X.SPOTS.gehege; for (const b of active('huhn')) if (!b.held && Math.hypot(b.p.x - G.x, b.p.z - G.z) < G.r) { if (!b.inT) b.inT = J.t; if (J.t - b.inT > 1) { J.ok++; b.inT = 0; free(b); say('gut'); X.A.fun('hen'); } } else b.inT = 0;
      J.status = `Im Gehege ${J.ok} / ${J.N}`; if (J.ok >= J.N) return true; },
    thrown(b) { if (b.pool === 'huhn') { J.thrown++; say('wurf'); } },
    score() { return { s: clamp01(J.ok / J.N - J.thrown * 0.03 + J.bonus * 0.2), rows: [['Hühner eingefangen', `${J.ok} / ${J.N}`], ['Hühner geworfen', J.thrown]] }; },
  },
  busse: {
    time: 130, intro: 'Den Falschparkern eine Busse ans Auto kleben (E). Die Dorfleute rennen weg!',
    start() { J.cars = X.vehicles.filter(v => v.falsch).map(v => ({ v, m: marker(v.p.x, v.p.y, v.p.z, '#C8302C') })); J.ok = 0; J.caught = 0; X.flee(true); },
    step() { for (const c of J.cars) if (!c.done) c.m.position.copy(c.v.p); J.status = `Bussen verteilt ${J.ok} / ${J.cars.length}` + (J.caught ? ` · persönlich ${J.caught}` : ''); if (J.ok >= J.cars.length) return true; },
    use() { const me = X.me, c = J.cars.find(c => !c.done && Math.hypot(c.v.p.x - me.p.x, c.v.p.z - me.p.z) < 3.4); if (!c) return false;
      c.done = true; dropMarker(c.m); J.ok++; const t = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.35), toon('#F2C230')); t.position.set(0, 1.25, 0.6); t.rotation.x = -0.5; c.v.body.add(t); J.tickets.push(t); X.A.fun('pop'); say(pick(['gut', 'start'])); return true; },
    hint() { const me = X.me; return J.cars.some(c => !c.done && Math.hypot(c.v.p.x - me.p.x, c.v.p.z - me.p.z) < 3.4) ? 'E: Busse ankleben' : null; },
    grabbed(c) { if (c.kind === 'npc') { J.caught++; say('gut', true); } },
    end() { X.flee(false); for (const t of J.tickets) setTimeout(() => t.removeFromParent(), 40000); },
    score() { return { s: clamp01(J.ok / J.cars.length + J.caught * 0.05 + J.bonus * 0.15), rows: [['Bussen verteilt', `${J.ok} / ${J.cars.length}`], ['Dorfleute persönlich erwischt', J.caught]] }; },
  },
  glace: {
    time: 160, intro: 'Die Kundschaft will eine bestimmte Sorte. Bring sie, bevor sie schmilzt!',
    start() { const K = X.SPOTS.kiosk; for (const k of ['glaceV', 'glaceE', 'glaceS']) for (let i = 0; i < 3; i++) spawn(k, K.x - 1.2 + i * 1.2 + rnd(-0.2, 0.2), K.z + 2.6 + ['glaceV', 'glaceE', 'glaceS'].indexOf(k) * 0.7);
      J.ok = 0; J.bad = 0; J.melt = 0; J.n = 0; nextOrder(); },
    step() { const o = J.order; if (!o) return true; o.m.position.set(o.c.p.x, o.c.p.y, o.c.p.z); o.left -= J.dt;
      const K = X.SPOTS.kiosk; for (const b of active('glaceV', 'glaceE', 'glaceS')) if (!b.held && (b.lastBy || Math.hypot(b.p.x - K.x, b.p.z - K.z - 3) > 3.5) && Math.hypot(b.p.x - o.c.p.x, b.p.z - o.c.p.z) < 1.8 && b.p.y < o.c.p.y + 2.5) { free(b); if (b.pool === o.k) { J.ok++; say('gut', true); X.A.fun('collect'); } else { J.bad++; say('falsch', true); } nextOrder(); return; }
      if (o.left <= 0) { J.melt++; say('kaputt', true); nextOrder(); return; }
      J.status = `${o.c.name} will <b>${SORTE[o.k]}</b> · schmilzt in ${Math.ceil(o.left)} s · ${J.ok} / 5`; },
    end() { if (J.order) dropMarker(J.order.m); },
    score() { return { s: clamp01(J.ok / 5 - J.bad * 0.1 + J.bonus * 0.1), rows: [['Richtig bedient', `${J.ok} / 5`], ['Falsche Sorte', J.bad], ['Geschmolzen', J.melt]] }; },
  },
  bus: {
    time: 200, intro: 'Mit dem Dorfbus die Haltestellen nach Fahrplan anfahren. Zu früh ist auch falsch!',
    start() { J.stops = X.SPOTS.busStops.map((b, i) => ({ ...b, at: 25 + i * 32, m: null })); J.i = 0; J.dev = []; J.stops[0].m = marker(J.stops[0].x, terrainY(J.stops[0].x, J.stops[0].z), J.stops[0].z, '#2F4E8C'); },
    step() { const me = X.me, s = J.stops[J.i]; if (!s) return true; const v = me.inVeh, inBus = v && v.kind === 'bus' && v.driver === X.net.id;
      const due = s.at - J.t; J.status = `Nächster Halt: <b>${s.n}</b> · Abfahrt ${due >= 0 ? 'in ' + Math.ceil(due) + ' s' : 'vor ' + Math.ceil(-due) + ' s'}${inBus ? '' : ' · Steig in den Dorfbus!'}`;
      const atStop = inBus && Math.hypot(v.p.x - s.x, v.p.z - s.z) < 7 && Math.abs(v.speed) < 1.5; if (atStop && due > 3) { J.status = `Halt <b>${s.n}</b>: zu früh! Warten bis zur Abfahrt (${Math.ceil(due)} s)`; return; }
      if (atStop) { J.dev.push(due); dropMarker(s.m); X.A.fun('bell', 0, 0.6); say(Math.abs(due) < 6 ? 'gut' : 'falsch', true); J.i++; const n = J.stops[J.i]; if (n) n.m = marker(n.x, terrainY(n.x, n.z), n.z, '#2F4E8C'); else return true; } },
    score() { const sc = J.dev.map(d => clamp01(1 - Math.abs(d) / 25)); const avg = sc.length ? sc.reduce((a, b) => a + b, 0) / J.stops.length : 0; return { s: clamp01(avg), rows: [['Halte angefahren', `${J.dev.length} / ${J.stops.length}`], ['Mittlere Abweichung', J.dev.length ? Math.round(J.dev.reduce((a, b) => a + Math.abs(b), 0) / J.dev.length) + ' s' : '–']] }; },
  },
  zuegeln: {
    time: 170, intro: 'Möbel vom Balkon im 2. Stock in den Zügelwagen bringen. Werfen ist erlaubt, Vasen sind zerbrechlich.',
    start() { const B = X.HOUSES[0].balcony; const items = ['tisch', 'stuhl', 'stuhl', 'kiste', 'kiste', 'vase']; items.forEach((k, i) => spawn(k, B.x + (i - 2.5) * 0.9, B.z + rnd(-0.2, 0.2), B.y + 0.8)); J.n = items.length; J.ok = 0; J.broken = 0;
      J.bm = marker(B.x, B.y, B.z); J.zm = marker(X.SPOTS.zwagen.x, X.SPOTS.zwagen.y0, X.SPOTS.zwagen.z, '#2F4E8C'); },
    step() { const Z = X.SPOTS.zwagen; for (const b of active('tisch', 'stuhl', 'kiste', 'vase')) { if (b.held) continue; const dx = b.p.x - Z.x, dz = b.p.z - Z.z, c = Math.cos(Z.rot), s = Math.sin(Z.rot), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < Z.hx && Math.abs(lz) < Z.hz && b.p.y > Z.y0 - 0.2 && b.p.y < Z.y1 + 1 && resting(b)) { J.ok++; free(b); say('gut'); X.A.fun('wood', 0, 2); } }
      if (J.bm && !active('tisch', 'stuhl', 'kiste', 'vase').some(b => Math.hypot(b.p.x - X.HOUSES[0].balcony.x, b.p.z - X.HOUSES[0].balcony.z) < 4)) { dropMarker(J.bm); J.bm = null; }
      J.status = `Eingeladen ${J.ok} / ${J.n} · Bruch ${J.broken}`; if (J.ok + J.broken >= J.n) return true; },
    burst(b) { if (b.pool === 'vase') { J.broken++; say('kaputt', true); } },
    score() { return { s: clamp01(J.ok / J.n - J.broken * 0.12 + J.bonus * 0.15), rows: [['Eingeladen', `${J.ok} / ${J.n}`], ['Bruch', J.broken]] }; },
  },
  feuer: {
    time: 150, intro: 'Das Haus mit der Treppe brennt! Maus halten = spritzen. Der Schlauch reicht 30 m vom Hydranten. Oben über die Treppe löschen.',
    start() { const H = X.HOUSES[0]; J.fires = [...H.wins.map(w => ({ x: w.x, y: w.y, z: w.z })), { x: H.balcony.x, y: H.balcony.y + 1.4, z: H.balcony.z }, { x: H.x, y: H.roofY - 0.6, z: H.z }].map(f => ({ ...f, hp: 100, g: flame(f.x, f.y, f.z) })); J.water = []; J.hm = marker(X.SPOTS.hydrant.x, X.SPOTS.hydrant.y - 0.7, X.SPOTS.hydrant.z, '#C8302C');
      J.hose = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#C8302C' })); X.scene.add(J.hose); J.markers.push(J.hose); },
    step() { const me = X.me, Hy = X.SPOTS.hydrant, dh = Math.hypot(me.p.x - Hy.x, me.p.z - Hy.z), ok = dh < 30;
      J.hose.geometry.setFromPoints([new THREE.Vector3(Hy.x, Hy.y, Hy.z), new THREE.Vector3(me.p.x, me.p.y + 0.8, me.p.z)]); J.hose.visible = ok;
      if (X.spraying() && ok && !me.held) { const d = X.aimDir(); for (let k = 0; k < 2; k++) { const p = { p: new THREE.Vector3(me.p.x + d.x * 0.6, me.p.y + 1.1, me.p.z + d.z * 0.6), v: new THREE.Vector3(d.x * 17 + rnd(-1, 1), d.y * 17 + 3 + rnd(-1, 1), d.z * 17 + rnd(-1, 1)), t: 1.3 }; p.m = drop(); p.m.position.copy(p.p); J.water.push(p); } if (Math.random() < 0.2) X.A.fun('splash', 6, 0.3); }
      for (const w of J.water) { w.t -= J.dt; w.v.y -= 20 * J.dt; w.p.addScaledVector(w.v, J.dt); w.m.position.copy(w.p); for (const f of J.fires) if (f.hp > 0 && w.p.distanceTo(tmp.set(f.x, f.y, f.z)) < 1.8) { f.hp -= 2.2; w.t = 0; if (f.hp <= 0) { f.g.visible = false; say('gut', true); X.A.fun('splash', 0, 1); } } if (w.t <= 0 || w.p.y < terrainY(w.p.x, w.p.z)) { w.m.visible = false; dropPool.push(w.m); } }
      J.water = J.water.filter(w => w.t > 0 && w.m.visible);
      const T = performance.now() / 120; for (const f of J.fires) if (f.hp > 0) { f.g.scale.setScalar(0.55 + f.hp / 200 + Math.sin(T + f.x) * 0.08); f.g.children[1].position.y = 1.4 + (T % 3) * 0.6; }
      const left = J.fires.filter(f => f.hp > 0).length; J.status = `Brandherde ${J.fires.length - left} / ${J.fires.length} gelöscht` + (ok ? '' : ' · zu weit vom Hydranten!'); if (!left) return true; },
    end() { for (const f of J.fires) f.g.removeFromParent(); for (const w of J.water) { w.m.visible = false; dropPool.push(w.m); } },
    score() { const out = J.fires.filter(f => f.hp <= 0).length; return { s: clamp01(out / J.fires.length * 0.85 + J.bonus * 0.2), rows: [['Gelöscht', `${out} / ${J.fires.length}`]] }; },
  },
  schnee: {
    time: 160, intro: 'Im Bergdorf mit einem Fahrzeug (Traktor = Schneepflug) alle Schneehaufen wegräumen. Seilbahn oder Strasse nehmen!',
    start() { J.piles = []; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28 + rnd(-0.2, 0.2), r = i % 2 ? rnd(8, 18) : rnd(20, 32), x = -30 + Math.cos(a) * r, z = -350 + Math.sin(a) * r * 0.8, y = terrainY(x, z); const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 1), toon('#F3F1EA')); m.scale.set(1.2, 0.55, 1); m.position.set(x, y + 0.3, z); m.castShadow = true; X.scene.add(m); J.markers.push(m); J.piles.push({ x, z, y, m }); }
      J.vm = marker(-30, terrainY(-30, -350), -350, '#7FD6E6'); J.ok = 0; },
    step() { const me = X.me, v = me.inVeh; if (v && v.driver === X.net.id) for (const p of J.piles) if (!p.done && Math.hypot(v.p.x - p.x, v.p.z - p.z) < 2.9) { p.done = true; p.m.visible = false; J.ok++; X.burst(p.x, p.y + 0.6, p.z, '#F3F1EA', 14, 4, 5); X.A.fun('thud', 0, 2); if (J.ok % 4 === 0) say('gut'); }
      if (J.vm && Math.hypot(me.p.x + 30, me.p.z + 350) < 40) { dropMarker(J.vm); J.vm = null; }
      J.status = `Geräumt ${J.ok} / ${J.piles.length}` + (v ? '' : ' · zu Fuss geht das nicht!'); if (J.ok >= J.piles.length) return true; },
    score() { return { s: clamp01(J.ok / J.piles.length * 0.85 + J.bonus * 0.2), rows: [['Schneehaufen geräumt', `${J.ok} / ${J.piles.length}`]] }; },
  },
  bauamt: {
    time: 200, intro: 'Mit dem Kran die roten Balken genau auf die Markierungen des Rohbaus setzen. E am Steuerstand: A/D drehen, W/S Laufkatze, Leertaste/Shift Haken, E greifen/lösen.',
    start() { const K = X.SPOTS.kran, Z = X.SPOTS.zones.find(z => z.kind === 'baustelle');       for (let i = 0; i < 3; i++) spawn('balken', K.x + 5 + i * 1.6, K.z + 5, K.y + 0.6);
      J.tg = [[-2.5, -1.5], [0, 1.5], [2.5, -1.5]].map(([dx, dz], i) => { const x = Z.x + dx, z = Z.z + dz, y = Z.y + 3.35 + 0.3; const g = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.4, 0.4), new THREE.MeshBasicMaterial({ color: '#F2C230', transparent: true, opacity: 0.45, depthWrite: false })); g.position.set(x, y, z); X.scene.add(g); J.markers.push(g); return { x, y, z, g }; });
      J.cm = marker(K.x + 3, K.y, K.z, '#E8B83A'); K.arm.userData.manual = true; J.ang = K.arm.rotation.y; J.rad = 12; J.hy = K.y + 12; J.crane = false; J.held = null; J.placed = [];
      J.hook = new THREE.Group(); const blk = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.6), toon('#C8302C')); J.hook.add(blk); J.cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#22303A' })); X.scene.add(J.hook, J.cable); J.markers.push(J.hook, J.cable); },
    step() { const K = X.SPOTS.kran, me = X.me, k = X.keys, dt = J.dt;
      if (J.crane) { J.ang += ((k.KeyA ? 1 : 0) - (k.KeyD ? 1 : 0)) * dt * 0.5; J.rad = Math.max(5, Math.min(24, J.rad + ((k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0)) * dt * 4)); J.hy = Math.max(K.y + 1, Math.min(K.y + 24, J.hy + ((k.ShiftLeft ? 1 : 0) - (k.Space ? 1 : 0)) * dt * 4)); }
      K.arm.rotation.y = J.ang; const hx = K.x + Math.cos(J.ang) * J.rad, hz = K.z - Math.sin(J.ang) * J.rad; J.hook.position.set(hx, J.hy, hz); J.cable.geometry.setFromPoints([new THREE.Vector3(hx, K.y + 26, hz), new THREE.Vector3(hx, J.hy, hz)]);
      if (J.held) { if (X.net.host) { J.held.p.set(hx, J.hy - 0.6, hz); J.held.v.set(0, 0, 0); J.held.q.setFromAxisAngle(tmp.set(0, 1, 0), J.ang); } else X.toHost({ t: 'kran', id: J.held.id, p: [hx, J.hy - 0.6, hz], a: J.ang }); }
      for (const b of active('balken')) if (!b.held && !b.placed && resting(b)) for (const t of J.tg) if (!t.done && Math.hypot(b.p.x - t.x, b.p.z - t.z) < 1.6 && Math.abs(b.p.y - t.y) < 1) { t.done = true; b.placed = true; const acc = clamp01(1 - Math.hypot(b.p.x - t.x, b.p.z - t.z) / 1.6); J.placed.push(acc); t.g.material.color.set(acc > 0.6 ? '#3F7A3A' : '#E8B83A'); say(acc > 0.6 ? 'gut' : 'falsch', true); }
      J.status = `Balken gesetzt ${J.placed.length} / 3` + (J.crane ? ' · Kran: A/D W/S Leertaste/Shift, E greifen' : ''); if (J.placed.length >= 3) return true; },
    use() { const K = X.SPOTS.kran, me = X.me;
      if (!J.crane) { if (Math.hypot(me.p.x - K.x - 3, me.p.z - K.z) < 3) { J.crane = true; X.freeze(true); return true; } return false; }
      if (J.held) { if (!X.net.host) X.toHost({ t: 'kran', id: J.held.id, rel: 1 }); J.held.held = null; J.held = null; X.A.fun('thud', 0, 1); return true; }
      const b = active('balken').find(b => !b.placed && b.p.distanceTo(J.hook.position) < 2.2); if (b) { J.held = b; b.held = 'kran'; if (!X.net.host) X.toHost({ t: 'kran', id: b.id, p: [b.p.x, b.p.y, b.p.z], a: J.ang }); X.A.fun('pop'); return true; }
      J.crane = false; X.freeze(false); return true; },
    hint() { const K = X.SPOTS.kran, me = X.me; if (J.crane) return J.held ? 'E: Balken lösen' : 'E: greifen (nahe am Balken) / aussteigen'; return Math.hypot(me.p.x - K.x - 3, me.p.z - K.z) < 3 ? 'E: Kran steuern' : null; },
    end() { const K = X.SPOTS.kran; if (J.held) J.held.held = null; X.freeze(false); if (K) K.arm.userData.manual = false; for (const b of active('balken')) b.placed = false; },
    score() { const avg = J.placed.length ? J.placed.reduce((a, b) => a + b, 0) / 3 : 0; return { s: clamp01(avg * 0.85 + J.bonus * 0.2), rows: [['Balken gesetzt', `${J.placed.length} / 3`], ['Genauigkeit', Math.round(avg * 100) + ' %']] }; },
  },
};
const SORTE = { glaceV: 'Vanille', glaceE: 'Erdbeer', glaceS: 'Schoggi' };
const tmp = new THREE.Vector3();
function nextOrder() { if (J.order) dropMarker(J.order.m); J.n++; if (J.n > 5) { J.order = null; return; } const cs = X.npcs.filter(c => !c.lineal && Math.hypot(c.p.x, c.p.z) < 40); const c = pick(cs.length ? cs : X.npcs); const k = pick(['glaceV', 'glaceE', 'glaceS']); J.order = { c, k, left: 30, m: marker(c.p.x, c.p.y, c.p.z, k === 'glaceE' ? '#E58FA8' : k === 'glaceS' ? '#6B4A33' : '#F3E8C8') }; X.toast(`${c.name}: «${SORTE[k]}, bitte!»`); }
// Flammen und Wassertropfen
function flame(x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); const f = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2, 8), toon('#F28C28', { emissive: '#F28C28', emissiveIntensity: 1 })); f.position.y = 0.6; g.add(f); const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), toon('#5E5A58')); s.position.y = 1.6; g.add(s); const c = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 8), toon('#F2D27A', { emissive: '#F2D27A', emissiveIntensity: 1 })); c.position.y = 0.4; g.add(c); X.scene.add(g); return g; }
const dropPool = [], dropGeo = new THREE.SphereGeometry(0.12, 6, 4), dropMat = toon('#7FC8EA');
function drop() { const m = dropPool.pop() || new THREE.Mesh(dropGeo, dropMat); m.visible = true; if (!m.parent) X.scene.add(m); return m; }

// ---------------- Ablauf ----------------
export function startJob(def) {
  if (J) endJob(true);
  const D = DEFS[def.k]; if (!D) return;
  J = { def, D, t: 0, dt: 0, markers: [], tickets: [], bonus: 0, status: '', sayT: 0, pr: null };
  if (D.start() === 'abort') { J = null; return; }
  J.pr = makePruefer(def.p);
  $('jobBox').classList.remove('hidden'); $('jobTitle').textContent = def.t(); $('jobIntro').textContent = D.intro; $('jobSay').classList.add('hidden');
  setTimeout(() => say('start', true), 900);
}
export function stepJob(dt) {
  if (!J) return; J.dt = dt; J.t += dt;
  stepPruefer(dt);
  for (const m of J.markers) if (m.userData.arrow) m.userData.arrow.position.y = 2.6 + Math.sin(J.t * 4) * 0.3;
  const done = J.D.step();
  const left = Math.max(0, J.D.time - J.t);
  $('jobStatus').innerHTML = J.status; $('jobTime').textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
  $('jobTime').classList.toggle('late', left < 20);
  if (done) { J.bonus = clamp01(left / J.D.time * 1.6); endJob(); }
  else if (left <= 0) endJob();
}
export function endJob(cancel) {
  if (!J) return; const j = J;
  j.D.end && j.D.end(); j.result = cancel ? null : j.D.score();
  for (const m of j.markers) m.removeFromParent();
  if (X.me.held && X.me.held.pool) X.me.held = null;
  if (X.net.on && !X.net.host) X.toHost({ t: 'jfreeall' }); else for (const b of X.bodies) if (b.pool && b.alive && b.owner === (X.net.id || 'solo')) hostFree(b);
  if (j.pr) { j.pr.b.dispose(); const i = chars.indexOf(j.pr); if (i >= 0) chars.splice(i, 1); }
  $('jobBox').classList.add('hidden');
  J = null;
  if (cancel) { X.toast('Auftrag abgebrochen'); return; }
  report(j);
}
function report(j) {
  const r = j.result, s = r.s, P = PRUEFER[j.def.p], lohn = Math.round(j.def.lohn * (0.3 + s * 0.7) * (s > 0.05 ? 1 : 0));
  const sv = X.save; sv.jobs = (sv.jobs || 0) + 1; if (s >= 0.5) sv.good = (sv.good || 0) + 1;
  const old = sv.rang || 0, need = [0, 2, 5, 9, 14]; let rang = 0; for (let i = 0; i < need.length; i++) if ((sv.good || 0) >= need[i]) rang = i; sv.rang = Math.max(old, rang);
  X.marken(lohn); X.persist();
  $('repTitle').textContent = 'Prüfbericht: ' + j.def.t();
  $('repBy').textContent = `${prueferName(j.def.p)} · ${P.org}`;
  $('repRows').innerHTML = r.rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('') + `<tr><td>Zeit</td><td>${Math.round(Math.min(j.t, j.D.time))} s</td></tr><tr><td>${W('geld')}</td><td><b>+${lohn}</b></td></tr>`;
  $('repNote').textContent = note(s); $('repNoteL').textContent = noteLabel();
  $('repStamp').textContent = j.def.p === 'ruk' ? 'KLOPFMARKE' : 'LN 0815'; $('repStamp').className = 'stamp ' + j.def.p;
  $('repPromo').textContent = sv.rang > old ? `Beförderung! Neu: ${W('rang')[sv.rang]}` : ''; $('report').classList.remove('hidden');
  X.reportOpen(true); X.A.fun('achieve'); setTimeout(() => { if (j.pr) {} }, 0);
  if (sv.rang > old) X.toast('Beförderung!', 'gold', W('rang')[sv.rang]);
  X.ach('job'); if (s >= 0.95) X.ach('perfekt');
  if (X.net.on) X.sendTeamDone({ k: j.def.k, t: j.def.t(), s, note: note(s), lohn, by: X.myName() });
  X.showMarken();
  // Schlusssatz des Prüfers
  const line = prueferLine('ende'); X.A.speak(X.LG.syllables(X.LG.translate(line)), X.A.voiceFor(prueferName(j.def.p)), { gain: 0.8 }); $('repSay').textContent = '«' + line + '»';
}
// Prüfer für die anderen Spieler: Zustand zum Verschicken / Puppen anzeigen
export function prueferState() { if (!J || !J.pr) return null; const c = J.pr; return [J.def.p, +c.p.x.toFixed(2), +c.p.y.toFixed(2), +c.p.z.toFixed(2), +(c.b.root.rotation.y || 0).toFixed(2)]; }
// Team: Titel, Stand und Markierungen für die anderen
export function teamState() { if (!J) return null; return { k: J.def.k, t: J.def.t(), st: J.status, left: Math.max(0, Math.round(J.D.time - J.t)), m: J.markers.filter(m => m.userData.arrow && m.visible !== false && m.parent).slice(0, 14).map(m => [+m.position.x.toFixed(1), +m.position.y.toFixed(1), +m.position.z.toFixed(1)]) }; }
const ghosts = new Map();
export function showTeam(id, name, st) {
  let G = ghosts.get(id);
  if (!st) { if (G) { for (const m of G.ms) m.removeFromParent(); ghosts.delete(id); } if (!ghosts.size && !J) $('teamBox').classList.add('hidden'); return; }
  if (!G) { G = { ms: [] }; ghosts.set(id, G); }
  while (G.ms.length < st.m.length) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 24, 8, 1, true), new THREE.MeshBasicMaterial({ color: '#7FD6E6', transparent: true, opacity: 0.2, depthWrite: false })); b.position.y = 12; g.add(b); X.scene.add(g); G.ms.push(g); }
  G.ms.forEach((m, i) => { m.visible = i < st.m.length; if (i < st.m.length) m.position.set(...st.m[i]); });
  G.t = performance.now();
  if (!J) { $('teamBox').classList.remove('hidden'); $('teamBox').innerHTML = `<b>Team-Auftrag von ${name}:</b> ${st.t} · ${Math.floor(st.left / 60)}:${String(st.left % 60).padStart(2, '0')}<br>${st.st}`; }
}
export function teamTick() { const now = performance.now(); for (const [id, G] of ghosts) if (now - G.t > 3000) showTeam(id, null, null); }
const puppets = new Map();
export function showPuppet(id, s) {
  let P = puppets.get(id);
  if (!s) { if (P) { P.c.b.dispose(); const i = chars.indexOf(P.c); if (i >= 0) chars.splice(i, 1); puppets.delete(id); } return; }
  if (!P || P.k !== s[0]) { if (P) showPuppet(id, null); const k = s[0], Pd = PRUEFER[k], c = new Char(X.scene, Pd.col, { villager: true, hat: k === 'ruk' ? 'filz' : 'tuch', hatColor: Pd.hatCol, kind: 'puppet', name: prueferName(k) }); c.place(s[1], s[2], s[3]); P = { c, k, t: 0, to: new THREE.Vector3(s[1], s[2], s[3]) }; puppets.set(id, P); }
  P.to.set(s[1], s[2], s[3]); P.yaw = s[4]; P.t = performance.now();
}
export function stepPuppets(dt) { const now = performance.now(); for (const [id, P] of puppets) { if (now - P.t > 2500) { showPuppet(id, null); continue; } const c = P.c, dx = P.to.x - c.p.x, dz = P.to.z - c.p.z, d = Math.hypot(dx, dz); if (d > 15) c.place(P.to.x, P.to.y, P.to.z); c.tyawOverride = d > 0.3 ? Math.atan2(dx, dz) : P.yaw; c.step(dt, { x: d > 0.3 ? dx * 3 : 0, z: d > 0.3 ? dz * 3 : 0 }, false, X.hooks); } }
// Ereignisse aus main.js
export const jobEvent = {
  burst(b) { if (J && J.D.burst) J.D.burst(b); },
  thrown(b) { if (!J) return; if (J.D.thrown) J.D.thrown(b); else if (b.pool && Math.random() < 0.5) say('wurf'); },
  stumble() { if (J) say('stolper', true); },
  grabbed(c) { if (J && J.D.grabbed) J.D.grabbed(c); },
  use() { return !!(J && J.D.use && J.D.use()); },
  hint() { return J && J.D.hint ? J.D.hint() : null; },
  get active() { return !!J; },
  get kind() { return J && J.def.k; },
};
