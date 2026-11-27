// FEIERABEND – Hauptschleife: Welt, Eingabe, Kamera, Spiellogik, Netz.
import * as THREE from 'three';
import * as A from './audio.js';
import * as LG from './lingo.js';
import { PAL, PLAYER_COLS, rng } from './palette.js';
import { toon } from './toon.js';
import { buildTerrain, buildRoads, buildTrees, buildSky, updateChunks, buildDecor, C, LOCKS } from './world.js';
import { buildVillage, SPOTS, HOUSES } from './village.js';
import { RIDES, ANIM } from './regions.js';
import { CAVE } from './world.js';
import { initTutorial, startTutorial, stepTutorial, tutorialPending } from './tutorial.js';
import { initStory, teamStoryReset, soloStoryRestore, storyStart, applyStory, hostStoryReq, storyState, stepStory, nextLine, talking, storyAllowsRegion, storyAllowsRide, ST } from './story.js';
import { initJobs, startJob as runJob, stepJob, endJob, jobEvent, hostSpawn, hostFree, J as curJob, prueferState, showPuppet, stepPuppets, teamState, showTeam, teamTick } from './jobs.js';
import { LAND, setLand, DIA, setDialekt, LANDS, DIALEKTE, npcLines, prueferLine, prueferName, w as W } from './region.js';
import { terrainY, groundAt, near, SEA, solids } from './solid.js';
import { bodies, bodyById, stepBodies, drawBodies, populate, respawn, GRAV, KINDS, spawnProp } from './props.js';
import { Char, chars, RAD } from './chars.js';
import { Vehicle, vehicles, buildRamps, VKINDS } from './vehicles.js';
import { net, host as netHost, join as netJoin, bcast, toHost, toPeer, reset as netReset, slotOf, netAvailable, LOCALTEST } from './net.js';
import { clamp, smooth } from './geo.js';
import * as mg from './minigames.js';
import { buildLife, buildTraffic, stepTraffic, buildBirds, stepBirds, hikerRoute, FARMS } from './life.js';

const $ = id => document.getElementById(id);
const cv = $('cv');
const lowgfx = (() => { try { return localStorage.getItem('fa-low') === '1'; } catch (e) { return false; } })();
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !lowgfx, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, lowgfx ? 1 : 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#CBE6F2', 160, 680);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1500);
const hemi = new THREE.HemisphereLight('#E6F2FF', '#7A9A55', 1.15); scene.add(hemi);
const sun = new THREE.DirectionalLight('#FFF1D6', 2.1); sun.castShadow = !lowgfx;   // «Schnelle Grafik»: ohne Schatten
sun.shadow.mapSize.set(lowgfx ? 1024 : 2048, lowgfx ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 220 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---------------- Welt ----------------
const t0 = performance.now();
buildTerrain(scene);
buildRoads(scene);
const SKY = buildSky(scene);
buildVillage(scene);
buildRamps(scene);
buildTrees(scene, (x, z, r) => near(x, z).some(o => !o.circle && Math.abs(x - o.x) < o.hx + r + 2 && Math.abs(z - o.z) < o.hz + r + 2) || Math.hypot(x, z) < 40);
const LIFE = buildLife(scene); console.log('Strassenrand:', LIFE);
buildDecor(scene, (x, z, r) => near(x, z).some(o => !o.circle && Math.abs(x - o.x) < o.hx + r + 1 && Math.abs(z - o.z) < o.hz + r + 1));
populate(scene, SPOTS);
const FALSCH = [[27, 17, 1.0], [-26, -19, 2.3], [17, -28, -0.4], [-29, 15, 1.5], [-6, 29, 0.2]];
const vstart = [['auto', 6, 30, 0.2], ['auto', -38, -8, 1.6], ['traktor', -84, 30, 2.2], ['bus', 9, 40, 1.57], ['maeher', -12, 30, 0.5], ['kiste', 78, -66, -0.86], ['kiste', 74, -64, -0.9], ['auto', 30, 96, 1.3]];
for (const [k, x, z, y] of vstart.concat(SPOTS.vehicles)) new Vehicle(scene, k, x, z, y);
for (const [x, z, y] of FALSCH) new Vehicle(scene, 'auto', x, z, y).falsch = true;
for (const rd of RIDES) scene.add(rd.cabin);
buildTraffic(scene); buildBirds(scene);
console.log('Welt gebaut in', Math.round(performance.now() - t0), 'ms');

// Goldene Stempel zum Finden
const STAMPS = [[0, 2.9, 0], [-22, 0, -6, 'roof'], [22, 0, 10, 'roof'], [10, 0, 22, 'roof'], [-10, 0, -26, 'church'], [90, 8.2, -80], [37, 1.4, 117.5, 'pier'], [-46, 0, -62, 'pond'], [-92, 0, 40, 'roof'], [-104, 0, 18], [104, 0, 40], [60, 0, -95], [-86, 0, 18], [-70, 0, 60], [30, 0, 92], [-40, 0, -100], [-110, 0, -40], [0, 0, 64, 'ramp'], [-26, 0, 30, 'tramp'], [46, 0, 14], [70, 0, 86], [-120, 0, 10], [120, 0, -10], [8, 0, -80], [-60, 0, 100]];
STAMPS.push(...SPOTS.stamps);
const stampGeo = new THREE.CylinderGeometry(0.3, 0.38, 0.35, 12), stampMat = toon(C.gelb, { emissive: '#7A5A10', emissiveIntensity: 0.6 });
const stamps = STAMPS.map(([x, y, z, tag], i) => {
  let yy = y || terrainY(x, z) + 1.2;
  if (tag === 'roof') yy = groundAt(x, 40, z, 0)[0] + 0.9;
  if (tag === 'church') yy = groundAt(x, 40, z, 0)[0] + 0.9;
  if (tag === 'pond') yy = 0.6;
  if (tag === 'ramp') yy = terrainY(x, z) + 5.5;
  if (tag === 'tramp') yy = terrainY(x, z) + 7;
  if (tag === 'pier') yy = 1.4;
  const g = new THREE.Group(); const m = new THREE.Mesh(stampGeo, stampMat); m.castShadow = true; g.add(m);
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.4, 8), toon(C.holz)); h.position.y = 0.35; g.add(h);
  const k = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), toon(C.holz)); k.position.y = 0.58; g.add(k);
  g.position.set(x, yy, z); scene.add(g); return { g, x, y: yy, z, i };
});
$('stT').textContent = stamps.length;
// Gummienten (Easter Egg): überall versteckt
const DUCKS = SPOTS.ducks.concat([[0.6, 2.75, 0.4], [-46, 0.25, -62], [18, 1.2, 133.5], [90, 0, -86], [-26, 0, 35], [-104, 0, 24], [40, 0, -10], [-8, 0, 30]].map(([x, y, z]) => [x, y || terrainY(x, z) + 0.25, z]));
const duckGeo = [new THREE.SphereGeometry(0.2, 10, 8), new THREE.SphereGeometry(0.13, 10, 8), new THREE.ConeGeometry(0.06, 0.14, 6)], duckMat = [toon('#F2C230', { emissive: '#6A4A00', emissiveIntensity: 0.3 }), toon('#EE7A2C')];
const ducks = DUCKS.map(([x, y, z], i) => { const g = new THREE.Group(); const b = new THREE.Mesh(duckGeo[0], duckMat[0]); b.scale.set(1.2, 0.85, 1); g.add(b); const h = new THREE.Mesh(duckGeo[1], duckMat[0]); h.position.set(0.15, 0.17, 0); g.add(h); const k = new THREE.Mesh(duckGeo[2], duckMat[1]); k.rotation.z = -Math.PI / 2; k.position.set(0.3, 0.15, 0); g.add(k); g.position.set(x, y, z); g.rotation.y = i * 1.7; scene.add(g); return { g, x, y, z, i }; });
$('dkT').textContent = ducks.length;

// Partikel (Splitter, Spritzer, Staub)
const parts = []; const pGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
function burst(x, y, z, col, n = 10, sp = 4, up = 4) {
  for (let i = 0; i < n; i++) {
    let p = parts.find(q => q.life <= 0); if (!p) { if (parts.length > 220) break; p = { m: new THREE.Mesh(pGeo, toon(col)), v: new THREE.Vector3(), life: 0 }; scene.add(p.m); parts.push(p); }
    p.m.material = toon(col); p.m.visible = true; p.m.position.set(x, y, z); p.v.set((Math.random() - 0.5) * sp * 2, Math.random() * up + 1, (Math.random() - 0.5) * sp * 2); p.life = 0.6 + Math.random() * 0.6; const s = 0.6 + Math.random() * 0.9; p.m.scale.set(s, s, s);
  }
}
function stepParts(dt) { for (const p of parts) { if (p.life <= 0) continue; p.life -= dt; p.v.y -= 18 * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += dt * 5; p.m.rotation.y += dt * 4; if (p.m.position.y < terrainY(p.m.position.x, p.m.position.z)) { p.v.multiplyScalar(0.4); p.v.y = Math.abs(p.v.y); } if (p.life <= 0) p.m.visible = false; else if (p.life < 0.3) p.m.scale.multiplyScalar(0.92); } }

// ---------------- Figuren ----------------
const NAMES_NPC = ['Gerber', 'Moser', 'Zbinden', 'Elsbeth', 'Brunner', 'Käser', 'Frau Wyss', 'Sepp', 'Vreni', 'Ruedi'];
const HATS = ['filz', 'tuch', 'zipfel'], NPCCOL = ['#7A8F5A', '#B5654A', '#6E7FA6', '#C9A24A', '#8E6AA0', '#5E9A8A', '#C77A9A', '#9A7A5A', '#6F8F4E', '#A0524A'];
const npcs = NAMES_NPC.map((n, i) => {
  const c = new Char(scene, NPCCOL[i], { villager: true, hat: HATS[i % 3], hatColor: [PAL.chalet, C.rot, C.blau, PAL.tinte][i % 4], kind: 'npc', id: 'n' + i, name: n });
  const a = i / NAMES_NPC.length * 6.28, r = 8 + (i % 3) * 7; c.place(Math.cos(a) * r, terrainY(Math.cos(a) * r, Math.sin(a) * r), Math.sin(a) * r); c.yaw = a;
  c.voice = A.voiceFor(n); c.home = [c.p.x, c.p.z]; c.ai.wait = Math.random() * 3; return c;
});
// Frau Lineal (AFL) steht vor dem schiefen Haus und misst nach
if (SPOTS.schief) {
  const i = npcs.length, c = new Char(scene, '#9FB3C8', { villager: true, hat: 'tuch', hatColor: '#2F4E8C', kind: 'npc', id: 'n' + i, name: prueferName('afl') });
  const { x, z } = SPOTS.schief; c.place(x, terrainY(x, z), z); c.voice = A.voiceFor('Lineal'); c.home = [x, z]; c.lineal = true; c.ai.wait = 1e9;
  const rl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.02), toon('#F2C230')); rl.position.set(0, -0.32, 0.08); rl.rotation.x = 0.4; c.b.arms[1].add(rl);
  npcs.push(c);
}
// Herr Zwölf, der Dieb aus der Story (wartet unsichtbar, bis das Finale beginnt)
const thief = (() => { const i = npcs.length, c = new Char(scene, '#6E7FA6', { villager: true, hat: 'dienst', hatColor: '#22303A', kind: 'npc', id: 'n' + i, name: 'Herr Zwölf' }); c.place(300, terrainY(300, 300) + 1, 300); c.voice = A.voiceFor('Zwölf'); c.home = [300, 300]; c.thief = true; c.ai.wait = 1e9; npcs.push(c); return c; })();
let thiefOn = false;
// Leute in den Gebieten und Weilern (immer gleiche Reihenfolge → gleiche IDs bei allen)
const LOCALS = [['Kapitän Brändli', 420, -20, 25, 'dienst', ['Ahoi! Die MS Amtsschimmel legt nie pünktlich ab.', 'Auf See gibt es keine Formulare. Herrlich.']], ['Fischer Ueli', 432, 8, 14, 'zipfel', ['Frischer Fisch, kaum gestempelt!', 'Die Möwen klauen mir dauernd die Quittungen.']], ['Hafenmeisterin Gut', 405, -60, 20, 'filz', ['Container bitte nur in Dreierreihen stapeln.', 'Ohne Ladeschein läuft hier gar nichts.']], ['Matrose Pit', 380, -28, 22, 'tuch', ['Ich war schon dreimal auf der Insel!', 'Der Leuchtturm blinkt nach Vorschrift.']],
  ['Bergführer Toni', -30, -345, 22, 'filz', ['Ganz oben steht ein Gipfelkreuz. Und ein Stempel!', 'Mit dem Schlitten ist man schneller unten.']], ['Senn Köbi', -50, -368, 18, 'zipfel', ['Die Kühe hier oben haben keinen Passierschein.', 'Im Winter schaufeln wir jeden Tag.']], ['Wirtin Rosa', -12, -338, 14, 'tuch', ['Heisse Schoggi gibt es erst nach Feierabend.', 'Die Seilbahn hat heute schon zweimal geklemmt.']],
  ['Vorarbeiter Kurt', 300, 240, 25, 'helm', ['Hier werden Stempel gemacht, nicht Pausen.', 'Der Kran ist nur für Gemeindeschreiber!']], ['Lagerist Ivo', 268, 284, 16, 'helm', ['Glas ins Altglas, Papier ins Papier. So schwer ist das nicht.', 'Ich habe heute 400 Paletten gezählt.']], ['Ingenieurin Mia', 322, 262, 18, 'helm', ['Der Kamin ist 34 Meter hoch. Genau.', 'Wer hat schon wieder auf die Silos geklettert?']],
  ['Bauer Fritz', -390, 22, 30, 'filz', ['Die Hühner hauen dauernd ab.', 'Kühe werfen ist nicht normgerecht!']], ['Bäuerin Heidi', -378, 42, 20, 'tuch', ['Melonen gibt es beim Silo.', 'Der Traktor fährt nur vorwärts gut.']], ['Knecht Hans', -425, 62, 30, 'zipfel', ['Heu machen ist auch eine Art Feierabend.', 'Die Vogelscheuche heisst Ernst.']],
  ['Förster Grün', -282, 318, 34, 'filz', ['In der Höhle soll eine Truhe stehen …', 'Vom Hochsitz aus sieht man alles.']], ['Pilzsammlerin Erna', -322, 298, 30, 'tuch', ['Die roten Pilze nicht essen!', 'Pssst, ich habe eine Gummiente gesehen.']],
  ['Leuchtturmwärter Jens', 588, 238, 14, 'dienst', ['Oben ist die Aussicht am besten.', 'Das Licht dreht sich nach Fahrplan.']]];
for (const h of SPOTS.hamlets || []) LOCALS.push([['Frau', 'Herr', 'Grossmutter', 'Onkel'][LOCALS.length % 4] + ' ' + h.name.replace(/(wil|moos|bach|ried|au|hof|egg|ingen|berg|li|en|matt)$/i, '') + 'er', h.x + 4, h.z + 4, 14, HATS[LOCALS.length % 3], ['Willkommen in ' + h.name + '!', 'Hier ist es ruhiger als im Dorf.', 'Bis ins Dorf ist es weit zu Fuss.']]);
for (const [n, x, z, r, hat, lines] of LOCALS) { const i = npcs.length, c = new Char(scene, NPCCOL[i % NPCCOL.length], { villager: true, hat, hatColor: [PAL.chalet, C.rot, C.blau, PAL.tinte][i % 4], kind: 'npc', id: 'n' + i, name: n }); c.place(x, terrainY(x, z) + 0.5, z); c.voice = A.voiceFor(n); c.home = [x, z]; c.roam = [x, z, r]; c.lines = lines; c.ai.wait = Math.random() * 3; npcs.push(c); }
// Wanderer auf den Landstrassen
const HIKERS = ['Wanderer Beat', 'Wanderin Silvia', 'Velofahrer Marco', 'Joggerin Lea', 'Spaziergänger Otto', 'Pilger Franz', 'Wanderin Rosa', 'Hündeler Peter'];
HIKERS.forEach((n, k) => { const i = npcs.length, rd = hikerRoute(k), seg = (k * 3) % (rd.pts.length - 1), [x, z] = rd.pts[seg]; const c = new Char(scene, NPCCOL[(i + 3) % NPCCOL.length], { villager: true, hat: HATS[k % 3], hatColor: [C.rot, C.blau, PAL.tinte][k % 3], kind: 'npc', id: 'n' + i, name: n }); c.place(x + 4, terrainY(x + 4, z) + 0.5, z); c.voice = A.voiceFor(n); c.path = { rd, seg, dir: k % 2 ? 1 : -1, sp: n.startsWith('Jogg') ? 3.6 : n.startsWith('Velo') ? 4.2 : 1.7 }; c.lines = ['Schöner Tag zum Wandern!', 'Wie weit ist es noch bis zum Hafen?', 'Grüezi! Auch unterwegs?', 'Hier gibt es überall Gummienten, sagt man.', 'Ich laufe die ganze Insel ab!']; npcs.push(c); });
// Tiere auf den Höfen
for (const f of FARMS) { for (let k = 0; k < 3; k++) spawnProp(scene, 'kuh', f.pen[0] + (k - 1) * 3, f.pen[1]); for (let k = 0; k < 3; k++) spawnProp(scene, 'huhn', f.x + (k - 1), f.z + 7); }
const me = new Char(scene, PLAYER_COLS[0], { kind: 'me', id: 'host', name: 'Du' });
{ const [x, z] = SPOTS.spawns[0]; me.place(x, terrainY(x, z) + 0.2, z); me.yaw = Math.PI; }
const remotes = new Map(); // id -> Char

// ---------------- Eingabe ----------------
const keys = {}; let mouseDown = false, chargeT = 0, camYaw = 0, camPitch = 0.32, camDist = 6.5, lastMouse = 0, locked = false, playing = false;
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (amtOpen) { if (e.code === 'KeyE' || e.code === 'Escape') closeAmt(); return; }
  if (playing && e.code === 'KeyE' && talking()) { nextLine(); return; }
  if (reportOn) { if (e.code === 'KeyE' || e.code === 'Escape' || e.code === 'Enter') closeReport(); return; }
  if (shopOpen) { if (e.code === 'KeyE' || e.code === 'Escape') closeShop(); return; }
  if (formOpen) { if (e.code === 'Escape') closeForm(); return; }
  if (placing && playing) { if (e.code === 'KeyR') { placing.ry += Math.PI / 4; return; } if (e.code === 'Escape') { cancelPlacing(); return; } }
  if (mg.panelIsOpen()) { if (e.code === 'KeyG' || e.code === 'Escape') mg.closePanel(); return; }
  if (e.code === 'KeyG' && playing) { mg.togglePanel(); return; }
  if (e.code === 'KeyF' && playing && mg.action()) return;
  if (e.code === 'KeyT' && playing && mg.disguise()) return;
  if (e.code === 'KeyF' && playing && inHome() && !placing) { openHomePanel(); return; }
  if (!playing) return;
  if (e.code === 'Tab') { e.preventDefault(); toggleBook(); }
  if (e.code === 'KeyE') useAction();
  if (e.code === 'KeyR' && !me.inVeh) { me.stumble(hooks); sendFx('oops', me.p); }
  if (e.code === 'KeyQ') { me.waveT = 1.4; }
  if (e.code === 'KeyB') shout(me);
  if (e.code === 'KeyH' && me.inVeh) honk(me.inVeh, true);
  if (e.code === 'Escape') openMenu();
});
addEventListener('keyup', e => { keys[e.code] = false; });
cv.addEventListener('mousedown', e => {
  if (!playing) return;
  A.ensureAudio();
  if (!locked) { cv.requestPointerLock && cv.requestPointerLock(); }
  if (placing) { if (e.button === 0) placeNow(); return; }
  if (e.button === 2 && !me.held && inHome() && removeNearestFurn()) return;
  if (e.button === 0 && mg.mouse('down')) return;
  if (e.button === 0) { mouseDown = true; chargeT = 0; if (!me.held && jobEvent.kind !== 'feuer') { tryGrab(); mouseDown = false; } }
  if (e.button === 2) dropHeld(false);
});
addEventListener('mouseup', e => { if (e.button === 0 && playing && mg.mouse('up')) return; if (e.button === 0 && mouseDown) { mouseDown = false; if (me.held) throwHeld(); } });
cv.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === cv; if (!locked && playing && !LOCALTEST && !window.__test && !mg.panelIsOpen() && !amtOpen && !shopOpen && !formOpen && !reportOn) openMenu(); });
addEventListener('mousemove', e => { if (!locked) return; camYaw -= e.movementX * 0.0032; camPitch = clamp(camPitch + e.movementY * 0.0026, -0.5, 1.3); lastMouse = performance.now(); });
addEventListener('wheel', e => { camDist = clamp(camDist + Math.sign(e.deltaY) * 0.8, 3, 16); }, { passive: true });

// ---------------- Hooks für Physik (Geräusche, Effekte, Erlebnisse) ----------------
const dist = p => p.distanceTo(camera.position);
const hooks = {
  splash(o) { const p = o.p; A.fun('splash', dist(p), 1); burst(p.x, SEA + 0.1, p.z, '#BFE6F5', 14, 3, 5); if (o === me) ach('nass'); },
  boing(o, s) { A.fun('boing', dist(o.p)); const t = SPOTS.trampolines.find(q => q.box === s); if (t) t.k = 1; if (o === me) { me.boings = (me.boingT > 0 ? (me.boings || 0) + 1 : 1); me.boingT = 2.5; if (me.boings >= 3) ach('trampolin'); } },
  impact(b, imp) { if (b.K.burst && imp > b.K.burst && net.host) burstBody(b); else A.fun(b.kind === 'kiste' || b.kind === 'kegel' ? 'wood' : 'thud', dist(b.p), imp / 4); },
  clack(a, c, v) { if (a.kind === 'kegel' || c.kind === 'kegel') A.fun('pins', dist(a.p)); else A.fun('wood', dist(a.p), v / 4); },
  pin(b) { },
  cluck(b) { if (b.K.alive === 'kuh') A.fun('moo', dist(b.p)); else A.fun('hen', dist(b.p)); },
  nearestChar(p, r) { if (!r) return null; for (const c of allChars()) { if (c.inVeh) continue; if (Math.abs(c.p.x - p.x) < r && Math.abs(c.p.z - p.z) < r) return c.p; } return null; },
  jump(c) { if (c === me) A.sfx('jump'); },
  land(c) { if (c === me) A.sfx('land'); },
  thud(c, imp) { A.fun('thud', dist(c.p), 3); burst(c.p.x, c.p.y + 0.2, c.p.z, '#C9B48A', 5, 2, 2); if (c.kind === 'npc' && Math.random() < 0.6) A.gesture(Math.random() < 0.5 ? 'oh' : 'hmpf', c.voice, { gain: Math.max(0.1, 1 - dist(c.p) / 25) }); },
  tumble(c) { A.sfx('tumble'); if (c === me) { ach('stolper'); stats.trips++; jobEvent.stumble(); } },
  fellOff(c) { const [x, z] = SPOTS.spawns[0]; c.place(x, terrainY(x, z) + 1, z); },
  crash(v, k) { A.fun('crash', dist(v.p)); shake = Math.min(0.6, k * 0.04); burst(v.p.x, v.p.y + 0.6, v.p.z, '#C9B48A', 6, 3, 3); },
  land(v, imp, air) { if (v.p !== undefined && v.K) { A.fun('thud', dist(v.p), imp / 3); if (v.driver === net.id && air > 1.5) ach('rampe'); } else if (v === me) A.sfx('land'); },
};
// zwei Hooks heissen «land»: Figuren und Fahrzeuge unterscheiden
const charLand = c => { if (c === me) A.sfx('land'); };
const charHooks = Object.assign({}, hooks, { land: charLand });
const vehHooks = Object.assign({}, hooks);

function allChars() { const a = [me, ...npcs]; for (const r of remotes.values()) a.push(r); return a; }
function charById(id) { if (id === net.id) return me; if (id && id[0] === 'n' && !remotes.has(id)) return npcs[+id.slice(1)]; return remotes.get(id); }

// ---------------- Erlebnisse ----------------
const ACH = {
  tutorial: 'Tutorial geschafft',
  held: 'Held der Verwaltung (Stempelraub gelöst)',
  bunker: 'Den geheimen Bunker gefunden', formular: 'Formular Z-∞: Seite 10 geschafft', wohnung: 'Die Amtswohnung eingerichtet',
  job: 'Den ersten Auftrag erledigt', perfekt: 'Ein perfekter Prüfbericht',
  gipfel: 'Auf dem Gipfel gestanden', leuchtturm: 'Oben auf dem Leuchtturm', hoehle: 'Die Höhle entdeckt', seilbahn: 'Mit der Seilbahn gefahren', faehre: 'Mit der Fähre übergesetzt', ente: 'Eine Gummiente gefunden', enten: 'Alle Gummienten gefunden',
  drinnen: 'Ein Haus betreten', vase: 'Eine Vase zerdeppert', tonne: 'Eine Mülltonne geworfen',
  stolper: 'Über eine Schwelle gestolpert', nass: 'Ins Wasser geplumpst', kanone: 'Aus der Kanone geschossen', huhn: 'Ein Huhn geworfen',
  strike: 'Alle Kegel umgeworfen', rampe: 'Mit einem Fahrzeug weit geflogen', glocke: 'Die Kirchenglocke geläutet', umfahren: 'Jemanden umgefahren',
  melone: 'Eine Melone zerplatzen lassen', trampolin: 'Dreimal hintereinander aufs Trampolin', turm: 'Auf dem Aussichtsturm gestanden', dach: 'Auf einem Dach gestanden',
  bus: 'Mit dem Dorfbus zur Haltestelle', seifenkiste: 'Mit der Seifenkiste den Hügel hinunter', werfen: 'Ein anderes Beamtli geworfen', getragen: 'Einen Dorfbewohner herumgetragen', stempel: 'Alle goldenen Stempel gefunden',
};
const SAVE = 'feierabend-v1';
let save = { ach: {}, stamps: [], marken: 0, rang: 0, jobs: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch (e) {}
const stats = { trips: 0 };
function persist() { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) {} }
function ach(k) { if (save.ach[k]) return; save.ach[k] = Date.now(); persist(); toast('Erlebnis: ' + ACH[k], 'gold'); A.fun('achieve'); marken(3); }
// Stempelmarken: Währung, lokal pro Spieler gespeichert
function marken(n, why) { save.marken = Math.max(0, (save.marken || 0) + n); persist(); showMarken(); if (why) toast(`${n > 0 ? '+' : ''}${n} ${W('geld')}`, 'gold', why); }
function showMarken() { $('mkN').textContent = save.marken || 0; $('rang').textContent = '· ' + W('rang')[Math.min(4, save.rang || 0)]; }
function toast(txt, cls = '', sub = '') { const d = document.createElement('div'); d.className = 'toast ' + cls; d.innerHTML = txt + (sub ? '<small>' + sub + '</small>' : ''); $('toasts').appendChild(d); setTimeout(() => d.remove(), 3600); }
function toggleBook() { const b = $('book'); b.classList.toggle('hidden'); $('bookList').innerHTML = Object.entries(ACH).map(([k, t]) => `<div class="${save.ach[k] ? 'got' : 'no'}">${save.ach[k] ? '★' : '☆'} ${t}</div>`).join('') + `<div>Gefundene Stempel: <b>${save.stamps.length}</b> / ${stamps.length}</div>`; }
for (const s of stamps) if (save.stamps.includes(s.i)) s.g.visible = false;
save.ducks = save.ducks || []; for (const d of ducks) if (save.ducks.includes(d.i)) d.g.visible = false; $('dkN').textContent = save.ducks.length;
$('stN').textContent = save.stamps.length; showMarken();

// ---------------- Aufheben, Werfen ----------------
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
function fwd() { return [Math.sin(me.yaw), Math.cos(me.yaw)]; }
function grabTarget() {
  const [fx, fz] = fwd(); let best = null, bd = 2.4;
  for (const b of bodies) { if (!b.alive || b.K.heavy || (b.held && b.held !== net.id)) continue; const dx = b.p.x - me.p.x, dz = b.p.z - me.p.z, dy = b.p.y - me.p.y; if (dy > 2.2 || dy < -1) continue; const d = Math.hypot(dx, dz); if (d > 2.0) continue; const front = (dx * fx + dz * fz) / (d || 1); const s = d - front * 0.8; if (s < bd) { bd = s; best = { type: 'b', id: b.id, o: b }; } }
  for (const c of allChars()) { if (c === me || c.inVeh || c.heldBy) continue; const dx = c.p.x - me.p.x, dz = c.p.z - me.p.z, d = Math.hypot(dx, dz); if (d > 1.7 || Math.abs(c.p.y - me.p.y) > 1.5) continue; const front = (dx * fx + dz * fz) / (d || 1); const s = d - front * 0.8 + 0.2; if (s < bd) { bd = s; best = { type: 'c', id: c.id, o: c }; } }
  return best;
}
function tryGrab() {
  if (me.inVeh || me.busy) return;
  const t = grabTarget(); if (!t) return;
  me.held = { type: t.type, id: t.id }; me.heldBig = t.type === 'c' || (t.o.K && t.o.K.big);
  A.fun('grab');
  if (net.host) hostGrab(net.id, t.type, t.id); else toHost({ t: 'grab', k: t.type, id: t.id });
  if (t.type === 'b' && t.o.kind === 'huhn') A.fun('hen');
  if (t.type === 'c') jobEvent.grabbed(t.o);
}
function throwVec(power) {
  const cp = Math.cos(camPitch), dir = new THREE.Vector3(-Math.sin(camYaw) * 1, 0, -Math.cos(camYaw) * 1);
  const up = clamp(0.35 - (camPitch - 0.3) * 0.9, -0.2, 1.0);
  return [dir.x * power + me.v.x * 0.5, up * power + 2.5, dir.z * power + me.v.z * 0.5];
}
function throwHeld() {
  const h = me.held; if (!h) return;
  const power = 7 + Math.min(1, chargeT / 0.9) * 15;
  const v = throwVec(power);
  me.yaw = Math.atan2(v[0], v[2]);
  A.fun('throw', 0, power / 22); me.b.armS[0].v -= 20; me.b.armS[1].v -= 20;
  if (h.type === 'b') { const b = bodyById(h.id); if (b && b.kind === 'huhn') { ach('huhn'); A.fun('hen'); } if (b && b.kind.startsWith('tonne')) ach('tonne'); }
  if (h.type === 'c') { const c = charById(h.id); if (c && c.kind === 'remote') ach('werfen'); }
  if (h.type === 'b') { const b = bodyById(h.id); if (b) jobEvent.thrown(b); }
  me.held = null; chargeT = 0;
  if (net.host) hostRelease(net.id, h, v); else toHost({ t: 'throw', h, v });
}
function dropHeld() { const h = me.held; if (!h) return; me.held = null; const v = [me.v.x + Math.sin(me.yaw) * 1.5, 1.5, me.v.z + Math.cos(me.yaw) * 1.5]; if (net.host) hostRelease(net.id, h, v); else toHost({ t: 'throw', h, v }); }
me.dropHeld = dropHeld;

// Host: wer hält was
function hostGrab(holderId, type, id) {
  if (type === 'b') { const b = bodyById(id); if (!b || !b.alive || (b.held && b.held !== holderId)) return deny(holderId); b.held = holderId; b.sleep = 0; }
  else { const c = charById(id); if (!c || c.heldBy || c.inVeh) return deny(holderId); c.heldBy = holderId; if (c === me) { me.heldBy = holderId; if (me.held) dropHeld(); toast('Du wirst getragen!', '', 'Leertaste: zappeln'); } else if (c.kind === 'remote') toPeer(c.id, { t: 'carried', by: holderId }); else { A.gesture('oh', c.voice, { gain: 0.6 }); if (holderId === net.id) setTimeout(() => ach('getragen'), 2500); } }
}
function deny(holderId) { if (holderId === net.id) { me.held = null; } else toPeer(holderId, { t: 'deny' }); }
function hostRelease(holderId, h, v) {
  if (h.type === 'b') { const b = bodyById(h.id); if (!b || b.held !== holderId) return; b.held = null; b.v.set(v[0], v[1], v[2]); b.w.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8); b.sleep = 0; b.lastBy = holderId; b.thrownT = 1.2; }
  else { const c = charById(h.id); if (!c || c.heldBy !== holderId) return; c.heldBy = null; if (c === me) { me.heldBy = null; me.fling(v[0], v[1], v[2]); } else if (c.kind === 'remote') toPeer(c.id, { t: 'fling', v }); else c.fling(v[0], v[1], v[2]); }
}
function carriedPos(c) { const h = charById(c.heldBy); if (!h) return null; return h.hand(true, tmp2); }

// ---------------- Benutzen (E) ----------------
function nearestVehicle() { let best = null, bd = 1e9; for (const v of vehicles) { const d = Math.hypot(v.p.x - me.p.x, v.p.z - me.p.z) - v.K.hz * 0.6; if (d < 2.4 && d < bd) { bd = d; best = v; } } return best; }
function nearSpot(list, r) { return list.find(s => Math.hypot(s.x - me.p.x, s.z - me.p.z) < r); }
let inCannon = null;
// ---------------- Seilbahn und Fähre (fahren nach der Uhr, überall gleich) ----------------
const rideV = new THREE.Vector3();
function ridePos(rd, out) {
  const T = 2 * (rd.oneWay + rd.wait), t = (Date.now() / 1000) % T; let f, dir = 1;
  if (t < rd.wait) f = 0; else if (t < rd.wait + rd.oneWay) f = (t - rd.wait) / rd.oneWay; else if (t < 2 * rd.wait + rd.oneWay) f = 1; else { f = 1 - (t - 2 * rd.wait - rd.oneWay) / rd.oneWay; dir = -1; }
  f = f * f * (3 - 2 * f);
  const P = rd.pts; let L = 0; const seg = []; for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1], P[i + 1][2] - P[i][2]); seg.push(l); L += l; }
  let d = f * L, i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; } const k = Math.min(1, d / seg[i]);
  out.set(P[i][0] + (P[i + 1][0] - P[i][0]) * k, P[i][1] + (P[i + 1][1] - P[i][1]) * k, P[i][2] + (P[i + 1][2] - P[i][2]) * k);
  rd.yaw = Math.atan2(P[i + 1][0] - P[i][0], P[i + 1][2] - P[i][2]) + (dir < 0 ? Math.PI : 0); rd.f = f; rd.moving = f > 0 && f < 1;
  return out;
}
function stepRides(dt) {
  for (const rd of RIDES) { ridePos(rd, rd.cabin.position); if (rd.boat) { rd.cabin.rotation.y = rd.yaw; rd.cabin.position.y += Math.sin(Date.now() / 700) * 0.12; rd.cabin.rotation.z = Math.sin(Date.now() / 900) * 0.03; } }
  if (me.ride) { const rd = me.ride.rd, c = rd.cabin; const o = me.ride.off, cy = Math.cos(c.rotation.y), sy = Math.sin(c.rotation.y); me.p.set(c.position.x + o[0] * cy + o[1] * sy, c.position.y + rd.seatY, c.position.z - o[0] * sy + o[1] * cy); me.v.set(0, 0, 0); me.grounded = true; me.fly = 0; }
}
function nearRide() { for (const rd of RIDES) { const c = rd.cabin.position; if (Math.hypot(c.x - me.p.x, c.z - me.p.z) < (rd.boat ? 7 : 4.5) && Math.abs(c.y + rd.seatY - me.p.y) < 3.5) return rd; } return null; }
function boardRide(rd) { const need = rd.kind === 'seilbahn' ? 2 : 1; if (rank() < need && !storyAllowsRide(rd.kind))  { toast(`${rd.name}: kein Fahrschein`, '', `Ab Rang «${W('rang')[need]}»`); return; } if (me.held) dropHeld(); const c = rd.cabin; me.ride = { rd, off: [(Math.random() - 0.5) * (rd.boat ? 2.4 : 1.2), rd.boat ? 2 + Math.random() * 2 : (Math.random() - 0.5) * 0.8] }; A.fun('pop'); toast(rd.name + ': einsteigen bitte!', '', 'E zum Aussteigen'); ach(rd.kind === 'faehre' ? 'faehre' : 'seilbahn'); }
function leaveRide() { const rd = me.ride.rd; me.ride = null; const c = rd.cabin.position; const st = rd.stations.reduce((a, b) => Math.hypot(a.x - c.x, a.z - c.z) < Math.hypot(b.x - c.x, b.z - c.z) ? a : b); if (!rd.moving && Math.hypot(st.x - c.x, st.z - c.z) < 30) me.place(st.x, terrainY(st.x, st.z) + 2.5, st.z); else me.fling(Math.sin(me.yaw) * 3, 3, Math.cos(me.yaw) * 3); }
const atSpot = (s, r) => s && Math.hypot(s.x - me.p.x, s.z - me.p.z) < r && Math.abs(me.p.y - s.y) < 1.5;
// ---------------- Gemeindehaus: Nummer ziehen, Schalter, Formular ----------------
let ticket = null, amtOpen = false;
const CLERK = { CH: ['Grüezi. Händ Sie e Nummere zoge?', 'Sie sind no nöd dra.', 'Bitte, was dörfs sii?'], DE: ['Juten Tach. Ham Se ne Nummer jezogen?', 'Se sind noch nich dran.', 'Bitte, wat kann ick für Se tun?'], DE_S: ['Griaß Gott. Hen Sie a Nummer zoge?', 'Sie sin no net dra.', 'So, was derf\'s sei?'], AT: ['Grüß Gott. Haben S a Nummer zogn?', 'Sie san no net dran.', 'Bitte, was darf\'s sein?'] };
const clerkSay = i => { const l = CLERK[LANDKEY === 'DE_B' ? 'DE' : LANDKEY][i]; toast('Schalter 1', '', l); A.speak(LG.syllables(LG.translate(l)), A.voiceFor('Schalter'), { gain: 0.8 }); };
function pullTicket() {
  if (ticket) { toast(`Ihre Nummer: ${ticket.nr}`, '', 'Bitte warten Sie, bis Ihre Nummer aufgerufen wird.'); return; }
  const nr = 13 + (Math.random() * 9 | 0); ticket = { nr, cur: 12 }; A.fun('pop'); toast(`Nummer ${nr}`, 'gold', 'Bitte warten Sie, bis Ihre Nummer aufgerufen wird.');
  const t = setInterval(() => { ticket.cur++; A.chime && A.chime([660], 0.08); if (ticket.cur >= ticket.nr) { clearInterval(t); toast(`Nummer ${nr} an Schalter 1`, 'gold'); } }, 700);
}
function atCounter() {
  if (!ticket) { clerkSay(0); return; }
  if (ticket.cur < ticket.nr) { clerkSay(1); return; }
  clerkSay(2); openAmt();
}
// Alle Jobs als kurze Minispiele. rang = ab welcher Beförderung (0 Praktikant … 4 Präsident)
const JOBS = [
  { k: 'post', t: () => W('postJob'), d: 'Pakete werfen – aber Zerbrechliches vorsichtig abgeben.', lohn: 12, p: 'ruk', rang: 0 },
  { k: 'kehricht', t: () => W('muellJob'), d: W('sack') + 'e in den Wagen schleudern. Glas gehört ins ' + W('glas') + '.', lohn: 14, p: 'ruk', rang: 0 },
  { k: 'huhn', t: () => W('huhnJob'), d: 'Beim Bauern die entlaufenen Hühner einfangen und ins Gehege bringen.', lohn: 10, p: 'afl', rang: 0 },
  { k: 'busse', t: () => 'Parkbussen verteilen', d: 'Falschparkern eine Busse ankleben. Die Dorfleute rennen weg!', lohn: 12, p: 'afl', rang: 0 },
  { k: 'glace', t: () => 'Glacé-Verkäufer', d: 'Mit dem Glacéwagen herumfahren und die richtige Sorte bringen, bevor sie schmilzt.', lohn: 15, p: 'afl', rang: 1 },
  { k: 'bus', t: () => 'Dorfbus nach Fahrplan', d: 'Haltestellen pünktlich anfahren. Zu früh ist auch falsch.', lohn: 18, p: 'ruk', rang: 1 },
  { k: 'zuegeln', t: () => 'Zügelhilfe', d: 'Möbel aus dem 2. Stock in den Zügelwagen tragen. Oder werfen.', lohn: 18, p: 'ruk', rang: 1 },
  { k: 'feuer', t: () => 'Feuerwehr', d: 'Mit Wasserschlauch und Leiter das brennende Haus löschen.', lohn: 22, p: 'ruk', rang: 2 },
  { k: 'schnee', t: () => 'Schneeräumung im Bergdorf', d: 'Mit dem Schneepflug die Strassen im Bergdorf freiräumen.', lohn: 22, p: 'afl', rang: 2 },
  { k: 'bauamt', t: () => 'Bauamt', d: 'Auf der Baustelle mit dem Kran Bauteile genau nach Plan setzen.', lohn: 28, p: 'afl', rang: 3 },
];
function openAmt() {
  amtOpen = true; playing = false; if (document.pointerLockElement) document.exitPointerLock();
  $('apAmt').textContent = W('amt'); $('apStamp').classList.add('hidden'); $('apRead').checked = false;
  $('apInfo').textContent = `Rang: ${W('rang')[Math.min(4, save.rang || 0)]} · ${save.marken || 0} ${W('geld')} · Prüfung durch ${prueferName('ruk')} (RUK) oder ${prueferName('afl')} (AFL)`;
  $('apJobs').innerHTML = (save.storyDone || net.on ? (net.on ? '<div class="job story"><h3>🎲 Spielesaal</h3><p>Online gibt es statt der Story Minispiele: Stempeldieb, Skirennen, Hindernislauf, Kegeln. Taste G.</p></div>' : '') : `<div class="job story"><h3>Sonderauftrag: Der grosse Stempelraub</h3><button data-story="1">${ST.step >= 0 ? 'Weiter' : net.on ? 'Gemeinsam starten' : 'Annehmen'}</button><p>${net.on ? 'Online spielt ihr eine eigene Team-Runde ab Kapitel 1. Euer eigener Spielstand bleibt erhalten.' : 'Geheim! 8 Kapitel quer durch die Gemeinde.'}</p></div>`) + JOBS.map(j => `<div class="job${(save.rang || 0) < j.rang ? ' locked' : ''}"><h3>${j.t()}</h3>${(save.rang || 0) < j.rang ? `<button disabled>ab ${W('rang')[j.rang]}</button>` : `<button data-job="${j.k}">Stempeln</button>`}<p>${j.d}<br><b>Lohn:</b> bis ${j.lohn} ${W('geld')} · <b>Prüfer:</b> ${prueferName(j.p)}</p></div>`).join('');
  { const sb = $('apJobs').querySelector('[data-story]'); if (sb) sb.onclick = () => { closeAmt(); storyStart(); }; }
  for (const b of $('apJobs').querySelectorAll('button[data-job]')) b.onclick = () => {
    if (!$('apRead').checked) { toast('Formular unvollständig', '', 'Bitte bestätigen Sie, dass Sie das Formular gelesen haben.'); A.fun('thud', 0, 1); return; }
    $('apStamp').classList.remove('hidden'); A.fun('wood', 0, 2); setTimeout(() => { closeAmt(); startJob(b.dataset.job); }, 900);
  };
  $('amtPanel').classList.remove('hidden');
}
function closeAmt() { amtOpen = false; ticket = null; $('amtPanel').classList.add('hidden'); start(); }
$('apClose').onclick = closeAmt;
// Jobs: werden im nächsten Schritt gebaut (Pöstler, Kehricht, Hühnerfänger)
function startJob(k) { const j = JOBS.find(q => q.k === k); toast(j.t() + ': Antrag bewilligt', 'gold', 'Esc → Menü: Auftrag abbrechen'); runJob(j); }
let frozen = false, fleeOn = false, reportOn = false, prT = 0, prWas = false, storyT = 0;
function reportOpen(on) { reportOn = on; if (on) { playing = false; if (document.pointerLockElement) document.exitPointerLock(); } }
function closeReport() { reportOn = false; $('report').classList.add('hidden'); start(); }
$('repOk').onclick = closeReport;
function aimDir() { const p = clamp(0.45 - (camPitch - 0.3) * 0.9, -0.3, 1.1), c = Math.cos(p); return new THREE.Vector3(-Math.sin(camYaw) * c, Math.sin(p), -Math.cos(camYaw) * c); }
function useAction() {
  if (me.heldBy) return;
  if (jobEvent.use()) return;
  if (useExtras()) return;
  if (me.inVeh) { exitVehicle(); return; }
  if (me.ride) { leaveRide(); return; }
  { const rd = nearRide(); if (rd && !me.busy) { boardRide(rd); return; } }
  if (me.busy) return;
  const v = mg.active() ? null : nearestVehicle(); if (v) { if (me.held) dropHeld(); if (net.host) { hostEnter(net.id, v.id); if (!me.inVeh) toast('Fahrzeug ist voll'); } else { toHost({ t: 'enter', id: v.id }); setTimeout(() => { if (!me.inVeh) toast('Einsteigen klappt nicht', '', 'Keine Antwort vom Raum-Eröffner oder Fahrzeug voll'); }, 1500); } return; }
  const c = nearSpot(SPOTS.cannons, 2.4); if (c && !inCannon) { if (me.held) dropHeld(); inCannon = { c, t: 1.1 }; me.b.root.visible = false; A.fun('pop'); toast('3… 2… 1…'); return; }
  if (atSpot(SPOTS.ticket, 1.5)) { pullTicket(); return; }
  if (atSpot(SPOTS.schalter, 1.6)) { atCounter(); return; }
  const bl = nearSpot(SPOTS.bells, 2); if (bl) { ringBell(); sendFx('bell', bl); ach('glocke'); return; }
  const kz = SPOTS.zones.find(z => z.kind === 'kegel'); if (kz && Math.hypot(kz.x - me.p.x, kz.z - me.p.z) < 4) { if (net.host) resetPins(); else toHost({ t: 'pins' }); toast('Kegel neu aufgestellt'); }
}
function hintText() {
  { const jh = jobEvent.hint(); if (jh) return jh; }
  { const eh = hintExtras(); if (eh) return eh; }
  if (me.heldBy) return 'Leertaste: zappeln, um loszukommen';
  if (me.ride) return me.ride.rd.moving ? me.ride.rd.name + ' fährt … · E abspringen' : 'E: Aussteigen';
  { const rd = nearRide(); if (rd) return 'E: ' + rd.name + ' einsteigen'; }
  if (me.inVeh) return me.inVeh.driver === net.id ? 'W/S Gas · A/D lenken · Leertaste Handbremse · H hupen · E aussteigen' : 'Mitfahrer · E aussteigen · B rufen';
  if (me.held) return 'Klick halten und loslassen: werfen · Rechtsklick: ablegen';
  if (inCannon) return '';
  const v = mg.active() ? null : nearestVehicle(); if (v) return `E: ${v.driver ? 'Mitfahren' : 'Einsteigen'} (${v.K.name})`;
  if (nearSpot(SPOTS.cannons, 2.4)) return 'E: In die Kanone klettern';
  if (atSpot(SPOTS.ticket, 1.5)) return ticket ? `Ihre Nummer: ${ticket.nr} · Aktuell: ${ticket.cur}` : 'E: Nummer ziehen';
  if (atSpot(SPOTS.schalter, 1.6)) return 'E: Am Schalter vorsprechen';
  if (nearSpot(SPOTS.bells, 2)) return 'E: Glocke läuten';
  const kz = SPOTS.zones.find(z => z.kind === 'kegel'); if (kz && Math.hypot(kz.x - me.p.x, kz.z - me.p.z) < 4) return 'E: Kegel neu aufstellen';
  const t = grabTarget(); if (t) return 'Klick: ' + (t.type === 'c' ? (t.o.name || 'Beamtli') + ' hochheben' : 'aufheben');
  return '';
}
function ringBell() { A.fun('bell', 0); A.churchBells(4); const b = SPOTS.bells[0]; if (b) b.t = 3; }

// Fahrzeuge betreten
function hostEnter(pid, vid) {
  const v = vehicles.find(q => q.id === vid); if (!v) return;
  let seat = -1;
  if (!v.driver) { v.driver = pid; seat = 0; } else if (v.pass.length < v.K.seats - 1 && !v.pass.includes(pid)) { v.pass.push(pid); seat = v.pass.length; }
  if (seat < 0) return;
  if (pid === net.id) sitIn(v, seat); else toPeer(pid, { t: 'seat', id: vid, seat });
}
function hostExit(pid) { for (const v of vehicles) { if (v.driver === pid) { v.driver = null; v.speed *= 0.5; } v.pass = v.pass.filter(q => q !== pid); } }
let engine = null;
function sitIn(v, seat) {
  me.inVeh = v; me.seat = seat; me.v.set(0, 0, 0); A.fun('pop');
  if (seat === 0) { if (v.net) { v.p.copy(v.net.p); v.yaw = v.net.yaw; } v.net = null; v.driver = net.id; engine = A.engine(); }
  if (v.kind === 'bus') toast('Fahr zur Haltestelle im Dorf!', '', 'Mitspieler können mit E mitfahren');
  if (v.kind === 'kiste') toast('Seifenkiste: kein Motor', '', 'Lass sie den Hügel hinunterrollen');
}
function exitVehicle() {
  const v = me.inVeh; if (!v) return;
  me.inVeh = null; if (engine) { engine.stop(); engine = null; }
  const s = Math.sin(v.yaw), c = Math.cos(v.yaw); const side = v.K.hx + 0.9;
  me.place(v.p.x + c * side, v.p.y + 0.5, v.p.z - s * side); me.v.set(v.v.x * 0.6, 2, v.v.z * 0.6);
  if (Math.abs(v.speed) > 6) me.fling(v.v.x * 0.8, 4, v.v.z * 0.8);
  if (net.host) hostExit(net.id); else toHost({ t: 'exit' });
}
function honk(v, mine) { v.horn = 0.35; A.fun('horn', dist(v.p), v.kind === 'bus' ? 0.75 : v.kind === 'traktor' ? 0.6 : 1); if (mine) sendFx('horn', { x: v.id }); }

// Rufen (Wolkwilisch)
const CALLS = ['Hoppla!', 'Hallo zusammen!', 'Feierabend!', 'Wirf mir das!', 'Achtung!', 'Wo bist du?', 'Komm her!', 'Juhuu!', 'Nicht schon wieder!', 'Mir nach!'];
function shout(c, line) {
  line = line || CALLS[(Math.random() * CALLS.length) | 0];
  const voice = c === me || c.kind === 'remote' ? Object.assign(A.voiceFor('Spieler' + (c === me ? slotOf(net.id) : c.slot || 0)), {}) : c.voice;
  A.speak(LG.syllables(LG.translate(line)), voice, { gain: Math.max(0.1, 1 - dist(c.p) / 30), mood: line.endsWith('!') ? '!' : line.endsWith('?') ? '?' : '', interrupt: false });
  c.bubble = { txt: LG.translate(line), t: 2.5 };
  if (c === me) sendFx('shout', { line });
}

// Kegel
function pinsDown() { const pins = bodies.filter(b => b.kind === 'kegel'); return pins.length && pins.every(b => b.fallen || tilt(b) > 0.6) ; }
function tilt(b) { tmp.set(0, 1, 0).applyQuaternion(b.q); return 1 - tmp.y; }
function resetPins() { for (const b of bodies) if (b.kind === 'kegel' || b.kind === 'kugel') respawn(b); strikeDone = false; }
let strikeDone = false;

// Melonen zerplatzen
function burstBody(b) { b.alive = false; b.held = null; sendFx('splat', b.p); splat(b.p, b.K.splat); jobEvent.burst(b); if (b.pool) hostFree(b); else setTimeout(() => respawn(b), 25000); if (b.kind === 'vase') { if (b.lastBy === net.id) ach('vase'); } else if (b.kind !== 'melone') {} else if (b.lastBy === net.id) ach('melone'); else if (b.lastBy) toPeer(b.lastBy, { t: 'ach', k: 'melone' }); }
function splat(p, cols) { A.fun('splat', dist(p)); const [a, b] = cols || ['#E0473A', C.gruen]; burst(p.x, p.y, p.z, a, 10, 3, 4); burst(p.x, p.y, p.z, b, 6, 3, 3); }

// ---------------- Netz ----------------
function sendFx(k, d) { const m = { t: 'fx', k, d: d.x !== undefined && d.isVector3 ? { x: d.x, y: d.y, z: d.z } : d, from: net.id }; if (!net.on) return; if (net.host) bcast(m); else toHost(m); }
function onFx(m) {
  const c = charById(m.from);
  if (m.k === 'bell') ringBell();
  else if (m.k === 'splat') splat(new THREE.Vector3(m.d.x, m.d.y, m.d.z));
  else if (m.k === 'boom') { A.fun('boom', Math.hypot(m.d.x - camera.position.x, m.d.z - camera.position.z)); burst(m.d.x, m.d.y, m.d.z, '#E9E6DA', 12, 3, 4); }
  else if (m.k === 'horn') { const v = vehicles.find(q => q.id === m.d.x); if (v) honk(v, false); }
  else if (m.k === 'shout' && c) shout(c, m.d.line);
  else if (m.k === 'oops' && c) { }
}
function myState() {
  const f = (me.grounded ? 1 : 0) | (me.down > 0 ? 2 : 0) | (me.fly > 0 ? 4 : 0) | (me.heldBy ? 8 : 0) | (me.wet ? 16 : 0) | (me.waveT > 0 ? 32 : 0) | (me.heldBig ? 64 : 0) | (inCannon ? 128 : 0);
  return [+me.p.x.toFixed(2), +me.p.y.toFixed(2), +me.p.z.toFixed(2), +me.yaw.toFixed(2), +me.v.x.toFixed(1), +me.v.y.toFixed(1), +me.v.z.toFixed(1), f, me.held ? me.held.type + me.held.id : 0, me.inVeh ? me.inVeh.id : 0];
}
function vehState(v) { return [v.id, +v.p.x.toFixed(2), +v.p.y.toFixed(2), +v.p.z.toFixed(2), +v.yaw.toFixed(3), +v.pitch.toFixed(2), +v.roll.toFixed(2), +v.speed.toFixed(1), v.driver || 0, v.pass.join(',')]; }
function applyRemote(id, s) {
  let r = remotes.get(id);
  if (!r) { r = new Char(scene, PLAYER_COLS[slotOf(id) % PLAYER_COLS.length], { kind: 'remote', id, name: (net.players.find(p => p.id === id) || {}).name || '?' }); if (remoteLooks.has(id)) r.b.setLook(remoteLooks.get(id)); setTimeout(sendLook, 300); r.slot = slotOf(id); r.place(s[0], s[1], s[2]); remotes.set(id, r); r.tgt = new THREE.Vector3(); }
  if (r.slot !== slotOf(id)) { r.slot = slotOf(id); const old = r.b; const nb = new (old.constructor)(PLAYER_COLS[r.slot % PLAYER_COLS.length]); old.dispose(); r.b = nb; scene.add(nb.root); r.name = (net.players.find(p => p.id === id) || {}).name || r.name; }
  r.tgt.set(s[0], s[1], s[2]); r.tyaw = s[3]; r.v.set(s[4], s[5], s[6]); const f = s[7];
  r.grounded = !!(f & 1); r.wet = !!(f & 16); r.heldBig = !!(f & 64); r.hidden = !!(f & 128);
  if ((f & 2 || f & 4) && !r.b.down) r.b.tumble();
  r.fly = f & 4 ? 1 : 0; r.flagHeld = !!(f & 8);
  if (f & 32 && !(r.waveT > 0)) r.waveT = 1.4;
  r.held = s[8] ? { type: s[8][0], id: s[8][0] === 'b' ? +s[8].slice(1) : s[8].slice(1) } : null;
  r.inVeh = s[9] ? vehicles.find(v => v.id === s[9]) : null;
  r.last = performance.now();
}
// Host → alle: Weltstand
let netT = 0, fullT = 0;
function hostSend(dt) {
  netT += dt; if (netT < 1 / 15) return; netT = 0; fullT += 1 / 15;
  const full = fullT > 1.5; if (full) fullT = 0;
  const B = [];
  for (const b of bodies) { if (!full && b.sleep > 1.2 && !b.held && b.sentAsleep) continue; b.sentAsleep = b.sleep > 1.2; B.push([b.id, +b.p.x.toFixed(2), +b.p.y.toFixed(2), +b.p.z.toFixed(2), +b.q.x.toFixed(3), +b.q.y.toFixed(3), +b.q.z.toFixed(3), +b.q.w.toFixed(3), b.held || 0, b.alive ? 1 : 0, b.fallen ? 1 : 0]); }
  const N = npcs.map(c => [+c.p.x.toFixed(2), +c.p.y.toFixed(2), +c.p.z.toFixed(2), +c.yaw.toFixed(2), +c.v.x.toFixed(1), +c.v.z.toFixed(1), (c.grounded ? 1 : 0) | (c.down > 0 ? 2 : 0) | (c.fly > 0 ? 4 : 0) | (c.heldBy ? 8 : 0), c.heldBy || 0]);
  const P = [[net.id, ...myState()]]; for (const [id, r] of remotes) if (r.raw) P.push([id, ...r.raw]);
  const V = vehicles.map(vehState);
  bcast({ t: 'w', B, N, P, V });
}
function clientSend(dt) {
  netT += dt; if (netT < 1 / 15) return; netT = 0;
  const m = { t: 's', s: myState() };
  if (me.inVeh && me.inVeh.driver === net.id) m.v = vehState(me.inVeh);
  toHost(m);
}
net.on_msg = (from, m) => {
  lastMsg[from] = performance.now();
  if (m.t && m.t.startsWith('mg') && mg.onMsg(from, m)) return;
  if (net.host) {
    const r = remotes.get(from);
    if (m.t === 's') { if (!r) applyRemote(from, m.s); const rr = remotes.get(from); rr.raw = m.s; applyRemote(from, m.s); if (m.v) adoptVeh(m.v, from); }
    else if (m.t === 'grab') hostGrab(from, m.k, m.id);
    else if (m.t === 'throw') hostRelease(from, m.h, m.v);
    else if (m.t === 'enter') hostEnter(from, m.id);
    else if (m.t === 'exit') hostExit(from);
    else if (m.t === 'pins') resetPins();
    else if (m.t === 'jspawn') hostSpawn(m.k, m.p[0], m.p[1], m.p[2], from);
    else if (m.t === 'jfreeall') { for (const b of bodies) if (b.pool && b.alive && b.owner === from) hostFree(b); }
    else if (m.t === 'jobdone') { onTeamDone(m); bcast(m, from); }
    else if (m.t === 'storyReq') hostStoryReq(m.s);
    else if (m.t === 'jfree') { const b = bodyById(m.id); if (b && b.pool) hostFree(b); }
    else if (m.t === 'free') { const c = charById(m.id); if (c && c.heldBy) { const h = charById(c.heldBy); if (h === me) { me.held = null; } else if (h) toPeer(h.id, { t: 'lost' }); c.heldBy = null; } }
    else if (m.t === 'hitb') { const b = bodyById(m.id); if (b) { b.v.x += m.v[0]; b.v.y += m.v[1]; b.v.z += m.v[2]; b.sleep = 0; } }
    else if (m.t === 'fx') { onFx(m); bcast(m, from); }
    else if (m.t === 'look') { m.id = from; onLook(m); bcast(m, from); }
    else if (m.t === 'pr') { m.id = from; showPuppet(from, m.s); showTeam(from, m.n, m.j); bcast(m, from); }
    else if (m.t === 'kran') { const b = bodyById(m.id); if (b) { if (m.rel) b.held = null; else { b.held = 'kran'; b.p.set(m.p[0], m.p[1], m.p[2]); b.v.set(0, 0, 0); b.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), m.a || 0); b.sleep = 0; } } }
    return;
  }
  // Client
  if (m.t === 'w') clientWorld(m);
  else if (m.t === 'seat') { const v = vehicles.find(q => q.id === m.id); if (v) sitIn(v, m.seat); }
  else if (m.t === 'carried') { me.heldBy = m.by; if (me.held) dropHeld(); toast('Du wirst getragen!', '', 'Leertaste: zappeln'); }
  else if (m.t === 'fling') { me.heldBy = null; me.fling(m.v[0], m.v[1], m.v[2]); }
  else if (m.t === 'deny' || m.t === 'lost') { me.held = null; }
  else if (m.t === 'ach') ach(m.k);
  else if (m.t === 'fx') onFx(m);
  else if (m.t === 'look') onLook(m);
  else if (m.t === 'pr') { if (m.id !== net.id) { showPuppet(m.id, m.s); showTeam(m.id, m.n, m.j); } }
  else if (m.t === 'jobdone') onTeamDone(m);
  else if (m.t === 'story') applyStory(m.s);
  else if (m.t === 'roster') updateRoster();
};
function adoptVeh(s, from) { const v = vehicles.find(q => q.id === s[0]); if (!v || v.driver !== from) return; v.net = v.net || { p: new THREE.Vector3() }; v.net.p.set(s[1], s[2], s[3]); v.net.yaw = s[4]; v.net.pitch = s[5]; v.net.roll = s[6]; v.net.speed = s[7]; v.v.set(Math.sin(s[4]) * s[7], 0, Math.cos(s[4]) * s[7]); }
function clientWorld(m) {
  for (const s of m.B) { const b = bodyById(s[0]); if (!b) continue; b.net = b.net || { p: new THREE.Vector3(), q: new THREE.Quaternion() }; b.net.p.set(s[1], s[2], s[3]); b.net.q.set(s[4], s[5], s[6], s[7]); b.held = s[8] || null; b.alive = !!s[9]; b.fallen = !!s[10]; if (b.held === net.id && !(me.held && me.held.id === b.id)) { b.held = null; } }
  m.N.forEach((s, i) => { const c = npcs[i]; c.tgt = c.tgt || new THREE.Vector3(); c.tgt.set(s[0], s[1], s[2]); c.tyaw = s[3]; c.v.set(s[4], 0, s[5]); c.grounded = !!(s[6] & 1); if ((s[6] & 6) && !c.b.down) c.b.tumble(); c.fly = s[6] & 4 ? 1 : 0; c.heldBy = s[7] || null; });
  const seen = new Set();
  for (const s of m.P) { const id = s[0]; if (id === net.id) { // eigener Zustand vom Host: nur Tragen übernehmen
      continue; } seen.add(id); applyRemote(id, s.slice(1)); }
  for (const [id, r] of remotes) if (!seen.has(id)) { r.dispose(); remotes.delete(id); }
  for (const s of m.V) { const v = vehicles.find(q => q.id === s[0]); if (!v) continue; const mine = me.inVeh === v && me.seat === 0; v.driver = s[8] || null; v.pass = s[9] ? String(s[9]).split(',') : []; if (mine) { v.driver = net.id; continue; } v.net = v.net || { p: new THREE.Vector3() }; v.net.p.set(s[1], s[2], s[3]); v.net.yaw = s[4]; v.net.pitch = s[5]; v.net.roll = s[6]; v.net.speed = s[7]; }
  if (me.inVeh && me.inVeh.driver !== net.id && me.seat === 0) { me.inVeh = null; }
}
net.on_close = (id) => { const r = remotes.get(id); if (r) { r.dispose(); remotes.delete(id); } hostExit(id); for (const b of bodies) if (b.held === id) b.held = null; for (const c of npcs) if (c.heldBy === id) c.heldBy = null; if (me.heldBy === id) me.heldBy = null; updateRoster(); toast('Jemand hat den Raum verlassen'); };
net.on_join = () => { updateRoster(); toast('Ein Beamtli ist dazugekommen!'); };
net.on_lost = () => { soloStoryRestore(); toast('Verbindung zum Raum verloren'); for (const [, r] of remotes) r.dispose(); remotes.clear(); for (const b of bodies) b.net = null; for (const v of vehicles) v.net = null; updateRoster(); };
// Verbindungsanzeige: kommen noch Daten an?
const lastMsg = {}; let statusT = 0;
function netStatus() {
  if (!net.on) return; const now = performance.now(); if (now - statusT < 500) return; statusT = now;
  for (const el of document.querySelectorAll('#room .p')) { const id = el.dataset.id; if (!id || id === net.id) continue; const src = net.host ? id : 'host'; const ok = lastMsg[src] && now - lastMsg[src] < 2500; el.classList.toggle('lag', !ok); }
  const warn = !net.host && (!lastMsg.host || now - lastMsg.host > 2500);
  const nw = $('netwarn'); if (nw) nw.textContent = warn ? 'Keine Daten vom Raum-Eröffner. Ist sein Spiel offen?' : '';
}
function updateRoster() {
  const el = $('room'); if (!net.on) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  el.innerHTML = `Raum <b>${net.code}</b>` + '<span id="netwarn"></span>' + net.players.map(p => `<span class="p" data-id="${p.id}"><i class="dot" style="background:${PLAYER_COLS[p.slot % PLAYER_COLS.length]}"></i>${esc(p.name)}${p.id === net.id ? ' (du)' : ''}</span>`).join('');
  const col = PLAYER_COLS[slotOf(net.id) % PLAYER_COLS.length]; if (me.b.color !== col) { const old = me.b; old.dispose(); me.b = new (old.constructor)(col); scene.add(me.b.root); }
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------------- Dorfleute (nur Host) ----------------
const R = rng(3);
const NPC_LINES = npcLines();
function stepNpc(c, dt) {
  if (c.roam && !c.heldBy && !c.busy) { let near = Math.hypot(me.p.x - c.p.x, me.p.z - c.p.z) < 200; if (!near) for (const r of remotes.values()) if (Math.hypot(r.p.x - c.p.x, r.p.z - c.p.z) < 200) { near = true; break; } if (!near) return; }   // weit weg: Pause
  const A2 = c.ai; let wish = { x: 0, z: 0 };
  if (c.path && !c.busy && !c.heldBy) { // Wanderer folgen der Strasse am Rand
    const W = c.path, P = W.rd.pts, a = P[W.seg], b = P[W.seg + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L, off = W.rd.w + 1.6;
    const tgt = W.dir > 0 ? b : a, tx = tgt[0] + nx * off * W.dir, tz = tgt[1] + nz * off * W.dir, dx = tx - c.p.x, dz = tz - c.p.z, dd = Math.hypot(dx, dz);
    if (dd < 2.5 || (A2.stuck || 0) > 4) { A2.stuck = 0; W.seg += W.dir; if (W.seg < 0 || W.seg >= P.length - 1) { W.dir *= -1; W.seg = Math.max(0, Math.min(P.length - 2, W.seg)); } }
    else { wish = { x: dx / dd * W.sp, z: dz / dd * W.sp }; c.tyawOverride = Math.atan2(dx, dz); if (Math.hypot(c.v.x, c.v.z) < 0.4) A2.stuck = (A2.stuck || 0) + dt; else A2.stuck = 0; }
    const d = Math.hypot(me.p.x - c.p.x, me.p.z - c.p.z); A2.talk = (A2.talk || 0) - dt;
    if (d < 3.5 && A2.talk <= 0) { A2.talk = 14; const line = c.lines[(R() * c.lines.length) | 0]; A.speak(LG.syllables(LG.translate(line)), c.voice, { gain: 0.6, mood: line.endsWith('?') ? '?' : '!' }); c.bubble = { txt: line, t: 3.4 }; }
    c.step(dt, wish, false, charHooks); return;
  }
  if (!c.busy) {
    const d = Math.hypot(me.p.x - c.p.x, me.p.z - c.p.z);
    if (c.thief) { if (!thiefOn) { const hx = 300, hz = 300; if (Math.hypot(c.p.x - hx, c.p.z - hz) > 3) c.place(hx, terrainY(hx, hz) + 1, hz); c.step(dt, { x: 0, z: 0 }, false, charHooks); return; }
      let nx = 0, nz = 0, nd = 1e9; for (const p of [me, ...remotes.values()]) { const dd = Math.hypot(p.p.x - c.p.x, p.p.z - c.p.z); if (dd < nd) { nd = dd; nx = p.p.x; nz = p.p.z; } }
      let wx = c.p.x - nx, wz = c.p.z - nz; const l = Math.hypot(wx, wz) || 1; wx /= l; wz /= l; const cx = 300 - c.p.x, cz = 255 - c.p.z, cd = Math.hypot(cx, cz);
      if (cd > 45) { wx += cx / cd * 1.5; wz += cz / cd * 1.5; } wx += Math.sin(performance.now() / 900) * 0.4; const sp = nd < 14 ? 6.3 : 2.5, wl = Math.hypot(wx, wz) || 1;
      c.step(dt, { x: wx / wl * sp, z: wz / wl * sp }, false, charHooks); c.tyawOverride = Math.atan2(wx, wz); if (Math.random() < dt * 0.5) c.bubble = { txt: ['Ihr kriegt mich nie!', 'Nummer 12 haut ab!', 'Ich habe Feierabend!', 'Formular? Welches Formular?'][(Math.random() * 4) | 0], t: 2 }; return; }
    if (fleeOn && !c.lineal && d < 11) { const dx = c.p.x - me.p.x, dz = c.p.z - me.p.z, l = Math.hypot(dx, dz) || 1; c.step(dt, { x: dx / l * 5.6, z: dz / l * 5.6 }, false, charHooks); c.tyawOverride = Math.atan2(dx, dz); if (Math.random() < dt * 0.4) { c.bubble = { txt: ['Hilfe, die Busse!', 'Ich parkiere nur kurz!', 'Nöd mis Auto!', 'Ich war das nicht!'][(Math.random() * 4) | 0], t: 2 }; } return; }
    if (c.lineal) { const S = SPOTS.schief; if (Math.hypot(S.x - c.p.x, S.z - c.p.z) > 1) wish = { x: (S.x - c.p.x) * 0.8, z: (S.z - c.p.z) * 0.8 }; else if (d > 6) c.tyawOverride = Math.atan2(S.hx - c.p.x, S.hz - c.p.z); if (A2.talk > 0 && A2.talk < 4) A2.talk = Math.min(A2.talk, 3.5); }
    if (A2.wait > 0) { A2.wait -= dt; if (d < (c.lineal ? 6 : 3.2) && A2.talk <= 0) { A2.talk = c.lineal ? 5 + R() * 3 : 9 + R() * 8; c.tyawOverride = Math.atan2(me.p.x - c.p.x, me.p.z - c.p.z); const line = c.lineal ? prueferLine('schief') : c.lines && R() < 0.7 ? c.lines[(R() * c.lines.length) | 0] : NPC_LINES[(R() * NPC_LINES.length) | 0]; A.speak(LG.syllables(LG.translate(line)), c.voice, { gain: 0.7, mood: line.endsWith('?') ? '?' : '!' }); c.bubble = { txt: line, t: 3.6 }; if (c.lineal) c.b.armS[1].v += 6; } }
    else {
      const dx = A2.tx - c.p.x, dz = A2.tz - c.p.z, dd = Math.hypot(dx, dz);
      if (dd < 0.6 || A2.stuck > 3) { A2.wait = 2 + R() * 6; A2.stuck = 0; const a = R() * 6.28; if (c.roam) { const r = 2 + R() * c.roam[2]; A2.tx = c.roam[0] + Math.cos(a) * r; A2.tz = c.roam[1] + Math.sin(a) * r; } else { const r = 3 + R() * 26; A2.tx = Math.cos(a) * r; A2.tz = Math.sin(a) * r; } }
      else { wish = { x: dx / dd * 1.9, z: dz / dd * 1.9 }; c.tyawOverride = Math.atan2(dx, dz); if (Math.hypot(c.v.x, c.v.z) < 0.4) A2.stuck = (A2.stuck || 0) + dt; else A2.stuck = 0; }
    }
    A2.talk -= dt;
  }
  c.step(dt, wish, false, charHooks);
}

// ---------------- Kamera ----------------
let inside = null, insideK = 0;
function houseAt(p) { for (const h of HOUSES) { const dx = p.x - h.x, dz = p.z - h.z, c = Math.cos(h.rot), s = Math.sin(h.rot), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < h.hw && Math.abs(lz) < h.hd && p.y > h.y0 && p.y < h.y1) return h; } return null; }
function stepInside(dt) {
  const h = me.inVeh ? null : houseAt(me.p);
  if (h !== inside) { if (inside) { inside.up.visible = true; inside.up.userData.hidden = false; } inside = h; if (h) { h.up.visible = false; h.up.userData.hidden = true; if (!h.cave && !me.wasInside) { ach('drinnen'); me.wasInside = true; } } }
  insideK += ((inside ? 1 : 0) - insideK) * Math.min(1, dt * 5);
}
let camD = 1; function blocked(x, y, z) { for (const o of near(x, z)) { if (o.circle || o.y1 - o.y0 < 1.2 || (inside && o.house === inside.id)) continue; const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c; if (Math.abs(lx) < o.hx + 0.2 && Math.abs(lz) < o.hz + 0.2 && y > o.y0 && y < (o.rise ? o.y0 + (o.y1 - o.y0) * ((lz / o.hz + 1) / 2) : o.y1) + 0.2) return true; } return false; }
let shake = 0; const camTarget = new THREE.Vector3(), camPos = new THREE.Vector3();
function stepCamera(dt) {
  const v = me.inVeh;
  const mgf = mg.camFocus(tmp);
  const focus = mgf ? mgf : v ? tmp.copy(v.p).add(new THREE.Vector3(0, v.kind === 'bus' ? 2.6 : 1.6, 0)) : (inCannon ? tmp.set(inCannon.c.x, inCannon.c.y + 2, inCannon.c.z) : tmp.copy(me.p).add(new THREE.Vector3(0, 1.35, 0)));
  if (v && performance.now() - lastMouse > 1200 && Math.abs(v.speed) > 2) { let d = (v.yaw + Math.PI) - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d * Math.min(1, dt * 2.2); camPitch += (0.28 - camPitch) * Math.min(1, dt * 1.5); }
  camTarget.lerp(focus, Math.min(1, dt * (v ? 10 : 14)));
  stepInside(dt);
  const dd = camDist * (v ? (v.kind === 'bus' ? 2.0 : 1.4) : 1) * (1 + insideK * 0.15);
  const pitch = camPitch + (Math.max(camPitch, 1.05) - camPitch) * insideK, cp = Math.cos(pitch);
  camPos.set(camTarget.x + Math.sin(camYaw) * cp * dd, camTarget.y + Math.sin(pitch) * dd, camTarget.z + Math.cos(camYaw) * cp * dd);
  // Kamera nicht in Wände und Dächer schieben
  { const steps = 14; let k = 1; for (let i = 1; i <= steps; i++) { const t = i / steps; const x = camTarget.x + (camPos.x - camTarget.x) * t, y = camTarget.y + (camPos.y - camTarget.y) * t, z = camTarget.z + (camPos.z - camTarget.z) * t; if (blocked(x, y, z)) { k = Math.max(0.15, (i - 1.5) / steps); break; } } camD = camD + (k - camD) * Math.min(1, dt * (k < camD ? 20 : 3)); camPos.lerpVectors(camTarget, camPos, camD); }
  const gy = terrainY(camPos.x, camPos.z) + 0.6; if (camPos.y < gy) camPos.y = gy;
  camera.position.copy(camPos);
  if (shake > 0) { shake = Math.max(0, shake - dt * 1.5); camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; }
  camera.lookAt(camTarget);
  sun.position.set(camTarget.x + 60, camTarget.y + 90, camTarget.z + 35); sun.target.position.copy(camTarget);
}

// ---------------- Namensschilder und Sprechblasen ----------------
const labels = new Map();
function drawLabels() {
  const show = [];
  for (const c of allChars()) { if (c === me && !c.bubble) continue; if (c.kind === 'npc' && !(c.bubble && c.bubble.t > 0)) continue; show.push(c); }
  const used = new Set();
  for (const c of show) {
    tmp.copy(c.p); tmp.y += 2.0; tmp.project(camera); if (tmp.z > 1) continue;
    let el = labels.get(c); if (!el) { el = document.createElement('div'); el.className = 'name3d'; $('hud').appendChild(el); labels.set(c, el); }
    used.add(c); el.style.left = ((tmp.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - tmp.y) / 2 * innerHeight) + 'px';
    const txt = c.bubble && c.bubble.t > 0 ? '💬 ' + c.bubble.txt : c.name; if (el.textContent !== txt) el.textContent = txt;
  }
  for (const [c, el] of labels) if (!used.has(c)) { el.remove(); labels.delete(c); }
}

// ---------------- Hauptschleife ----------------
let last = performance.now(), wiggle = 0;
const wish = { x: 0, z: 0 };
const fixed = 1 / 60; let acc = 0;
function frame(dtRaw) {
  const dt = Math.max(0, Math.min(0.05, dtRaw || 0));
  acc += dt; let n = 0;
  while (acc >= fixed && n < 7) { tick(fixed); acc -= fixed; n++; }
  if (n === 7) acc = 0;
  render(dt);
}
function tick(dt) {
  // Eingabe → Wunschgeschwindigkeit relativ zur Kamera
  const ix = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), iz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  const sprint = keys.ShiftLeft || keys.ShiftRight;
  const spd = (sprint ? 7.8 : 4.6) * (me.held && me.heldBig ? 0.75 : 1);
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = -fz, rz = fx;
  let wx = (fx * iz + rx * ix), wz = (fz * iz + rz * ix); const wl = Math.hypot(wx, wz); if (wl > 0) { wx /= wl; wz /= wl; }
  const stop = frozen || mg.panelIsOpen(); wish.x = playing && !stop ? wx * spd : 0; wish.z = playing && !stop ? wz * spd : 0;
  const jump = playing && !frozen && keys.Space;

  stepRides(dt);
  stepJob(dt);
  mg.tick(dt);
  stepLocks(); stepPlacing(); stepPuppets(dt); teamTick(); stepStory(dt); stepTutorial(dt);
  if (net.on && net.host && ST.step >= 0 && (storyT -= dt) < 0) { storyT = 4; bcast({ t: 'story', s: storyState() }); }
  if (net.on && (prT -= dt) < 0) { prT = 0.15; const ps = prueferState(); if (ps || prWas) { const m = { t: 'pr', id: net.id, s: ps, j: teamState(), n: myName() }; if (net.host) bcast(m); else toHost(m); prWas = !!ps; } }
  // eigene Figur
  if (me.ride) { me.step(dt, { x: 0, z: 0 }, false, charHooks); stepRides(0); }
  else if (me.heldBy) {
    const p = carriedPos(me); if (p) { me.p.copy(p); me.v.set(0, 0, 0); }
    if (jump && !keys._sp) { wiggle++; me.b.squash.v += 3; if (wiggle >= 6) { wiggle = 0; const by = me.heldBy; me.heldBy = null; if (net.host) { const h = charById(by); if (h === me) {} else if (h && h.kind === 'remote') toPeer(h.id, { t: 'lost' }); else if (h) h.held = null; } else toHost({ t: 'free', id: net.id }); me.fling(Math.sin(me.yaw) * 2, 5, Math.cos(me.yaw) * 2); } }
  } else if (me.inVeh) {
    const v = me.inVeh;
    if (v.driver === net.id) {
      const t = playing ? (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) : 0, s = playing ? (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) : 0;
      v.step(dt, t, s, jump, vehHooks);
      if (engine) engine.set(Math.min(1, Math.abs(v.speed) / v.K.vmax), v.K.tone ? 1 : 0, v.K.tone);
      if (v.kind === 'kiste' && Math.abs(v.speed) > 14) ach('seifenkiste');
      if (v.kind === 'bus') { const z = SPOTS.zones.find(q => q.kind === 'bus'); if (z && Math.hypot(z.x - v.p.x, z.z - v.p.z) < 5 && Math.abs(v.speed) < 1.5) ach('bus'); }
    }
    v.seatPos(me.seat, me.p); me.yaw = v.yaw; me.v.copy(v.v);
  } else if (inCannon) {
    inCannon.t -= dt;
    const c = inCannon.c; me.p.set(c.x, c.y + 0.5, c.z);
    if (inCannon.t <= 0) {
      me.b.root.visible = true; me.p.copy(c.mouth); me.fling(c.dir.x * c.power, c.dir.y * c.power, c.dir.z * c.power); me.fly = 1;
      A.fun('boom', 0); A.fun('whee', 0); shake = 0.8; burst(c.mouth.x, c.mouth.y, c.mouth.z, '#E9E6DA', 16, 3, 4); sendFx('boom', c.mouth); ach('kanone'); inCannon = null;
    }
  } else {
    const mgFrozen = mg.steer(dt, wish, ix, iz);
    me.step(dt, wish, jump && !mgFrozen, charHooks);
    // über Kleinzeug stolpern
    if (me.grounded && me.down <= 0 && Math.hypot(me.v.x, me.v.z) > 5.5 && me.tripCd <= 0) for (const b of bodies) { if (!b.alive || b.held || b.r > 0.36) continue; if (Math.abs(b.p.x - me.p.x) < 0.55 && Math.abs(b.p.z - me.p.z) < 0.55 && b.p.y < me.p.y + 0.6) { me.tripCd = 2; if (Math.random() < 0.4) { me.stumble(charHooks); } break; } }
    // Dach / Turm
    if (me.grounded) { const [gy, o] = groundAt(me.p.x, me.p.y + 0.1, me.p.z, 0.2); if (o && o.rise && gy > 4 && o.hz < 6) ach('dach'); if (Math.hypot(me.p.x - 90, me.p.z + 80) < 2.3 && me.p.y > terrainY(90, -80) + 6) ach('turm'); }
  }
  { const G = SPOTS.gipfel; if (G && Math.hypot(me.p.x - G.x, me.p.z - G.z) < 6 && me.p.y > G.y - 2) ach('gipfel');
    const L = SPOTS.zones.find(q => q.kind === 'leuchtturm'); if (L && Math.hypot(me.p.x - L.x, me.p.z - L.z) < 3.2 && me.p.y > L.y - 0.5) ach('leuchtturm');
    if (inside && inside.id === 'cave') ach('hoehle'); }
  // Gummienten
  for (const d of ducks) { if (!d.g.visible) continue; if (Math.abs(d.x - me.p.x) < 0.9 && Math.abs(d.z - me.p.z) < 0.9 && Math.abs(d.y - (me.p.y + 0.4)) < 1.2) { d.g.visible = false; save.ducks.push(d.i); persist(); $('dkN').textContent = save.ducks.length; A.fun('collect'); A.fun('boing', 0, 0.6); marken(2); ach('ente'); toast(`Gummiente ${save.ducks.length} / ${ducks.length}`, 'gold', 'Quietsch!'); if (save.ducks.length >= ducks.length) ach('enten'); } }
  keys._sp = keys.Space;
  if (me.boingT > 0) me.boingT -= dt;
  if (mouseDown && me.held) chargeT += dt;
  // getragene Dinge folgen der Hand (Host rechnet für alle, Client zeigt das eigene sofort)
  for (const b of bodies) {
    if (!b.held || b.held === 'kran') continue;
    const h = charById(b.held); if (!h) { if (net.host) b.held = null; continue; }
    if (net.host || b.held === net.id) { h.hand(b.K.big, b.p); b.p.y += b.K.big ? 0.2 : 0; b.v.set(0, 0, 0); if (b.K.alive) b.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), h.yaw); if (b.net && b.held === net.id) b.net.p.copy(b.p); }
  }
  if (me.held && me.held.type === 'b') { const b = bodyById(me.held.id); if (b && !b.alive) me.held = null; }

  if (net.host) {
    for (const c of npcs) { if (c.heldBy) { const p = carriedPos(c); if (p) { c.p.copy(p); c.v.set(0, 0, 0); c.heldT = (c.heldT || 0) + dt; if (c.heldT > 7) { const h = charById(c.heldBy); c.heldBy = null; c.heldT = 0; if (h === me) me.held = null; else if (h) toPeer(h.id, { t: 'lost' }); c.fling(0, 5, 0); } } else c.heldBy = null; } else { c.heldT = 0; stepNpc(c, dt); } }
    // geparkte Fahrzeuge rollen aus (und Seifenkisten den Hang hinunter)
    stepTraffic(dt, allChars(), { honk: v => honk(v, false) });
    for (const v of vehicles) if (!v.driver) v.step(dt, 0, 0, true, vehHooks); else if (v.driver !== net.id) { /* von Client gesteuert */ }
    stepBodies(dt, hooks);
    interact(dt);
    if (!strikeDone && pinsDown()) { strikeDone = true; const k = bodies.find(b => b.kind === 'kugel' && b.lastBy); const by = k ? k.lastBy : net.id; A.fun('pins'); if (by === net.id) ach('strike'); else toPeer(by, { t: 'ach', k: 'strike' }); setTimeout(resetPins, 9000); }
  }
  // Stempel einsammeln
  for (const s of stamps) { if (!s.g.visible) continue; if (Math.abs(s.x - me.p.x) < 1.1 && Math.abs(s.z - me.p.z) < 1.1 && Math.abs(s.y - (me.p.y + 0.8)) < 1.4) { s.g.visible = false; save.stamps.push(s.i); marken(5); persist(); $('stN').textContent = save.stamps.length; A.fun('collect'); burst(s.x, s.y, s.z, C.gelb, 12, 2, 4); toast(`Goldener Stempel! ${save.stamps.length} / ${stamps.length}`, 'gold'); if (save.stamps.length >= stamps.length) ach('stempel'); } }
}

// Host: Figuren und Fahrzeuge schubsen Requisiten, Fahrzeuge und Würfe hauen Figuren um
function interact(dt) {
  const cs = allChars();
  for (const c of cs) {
    if (c.inVeh || c.heldBy || c.hidden) continue;
    const cp = c.kind === 'remote' && c.tgt ? c.tgt : c.p;
    for (const b of bodies) {
      if (!b.alive || b.held) continue;
      const dx = b.p.x - cp.x, dz = b.p.z - cp.z, dy = b.p.y - (cp.y + 0.5);
      const m = RAD + b.r; if (Math.abs(dx) > m || Math.abs(dz) > m || Math.abs(dy) > 0.6 + b.r) continue;
      const d = Math.hypot(dx, dz) || 0.01; if (d > m) continue;
      // fliegender Gegenstand trifft Figur
      const sp = b.v.length();
      if (sp > 7.5 && b.thrownT > 0 && b.lastBy !== c.id && !b.K.heavy) {
        const k = Math.min(1, b.m / 2); hitChar(c, b.v.x * 0.5 * k, 4 + sp * 0.12, b.v.z * 0.5 * k); b.v.multiplyScalar(-0.3); A.fun('thud', dist(b.p), 4); continue;
      }
      if (b.K.heavy) { c.p.x -= dx / d * (m - d) * (c.kind === 'remote' ? 0 : 1); c.p.z -= dz / d * (m - d) * (c.kind === 'remote' ? 0 : 1); continue; }
      const push = (m - d); b.p.x += dx / d * push; b.p.z += dz / d * push;
      const cv2 = c.v; const along = cv2.x * dx / d + cv2.z * dz / d;
      if (along > 0) { b.v.x += dx / d * along * (1.3 / Math.max(0.5, b.m)); b.v.z += dz / d * along * (1.3 / Math.max(0.5, b.m)); if (along > 5) b.v.y += 2; }
      b.sleep = 0;
    }
  }
  for (const b of bodies) if (b.thrownT > 0) b.thrownT -= dt;
  // Fahrzeuge
  for (const v of vehicles) {
    const sp = Math.abs(v.speed) + Math.hypot(v.v.x, v.v.z) * 0.3; if (sp < 1) continue;
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    const inBox = (p, r) => { const dx = p.x - v.p.x, dz = p.z - v.p.z, lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) < v.K.hx + r && Math.abs(lz) < v.K.hz + r && p.y > v.p.y - 1 && p.y < v.p.y + 2.5 ? [lx, lz] : null; };
    for (const ch of cs) {
      if (ch.inVeh || ch.heldBy || ch.fly > 0 || (ch.down > 0.8 && ch.kind !== 'remote')) continue;
      const cp = ch.kind === 'remote' && ch.tgt ? ch.tgt : ch.p;
      if (!inBox(cp, RAD)) continue;
      if (sp > 3.5) { hitChar(ch, v.v.x * 1.1, 5 + sp * 0.35, v.v.z * 1.1); A.fun('thud', dist(v.p), 5); A.fun('horn', dist(v.p), 0.5); if (v.driver === net.id) ach('umfahren'); else if (v.driver) toPeer(v.driver, { t: 'ach', k: 'umfahren' }); }
    }
    for (const b of bodies) {
      if (!b.alive || b.held) continue; const l = inBox(b.p, b.r); if (!l) continue;
      const k = b.K.heavy ? 0.3 : 1;
      b.v.set(v.v.x * 1.25 * k + (Math.random() - 0.5) * 2, (2.5 + sp * 0.25) * k, v.v.z * 1.25 * k + (Math.random() - 0.5) * 2); b.w.set(Math.random() * 10, Math.random() * 10, Math.random() * 10);
      b.p.x += (b.p.x - v.p.x) * 0.1; b.p.z += (b.p.z - v.p.z) * 0.1; b.sleep = 0; b.thrownT = 0.5; b.lastBy = v.driver;
      if (b.K.burst && sp > 6) burstBody(b); else A.fun(b.kind === 'kiste' ? 'wood' : 'thud', dist(b.p), 3);
      if (b.K.heavy) { v.speed *= 0.3; v.v.multiplyScalar(0.3); A.fun('moo', dist(b.p)); }
    }
  }
}
function hitChar(c, vx, vy, vz) { if (c === me) me.fling(vx, vy, vz); else if (c.kind === 'remote') toPeer(c.id, { t: 'fling', v: [vx, vy, vz] }); else { c.fling(vx, vy, vz); if (Math.random() < 0.7) A.gesture(Math.random() < 0.5 ? 'oh' : 'hmpf', c.voice, { gain: Math.max(0.1, 1 - dist(c.p) / 25) }); } }

const vel = new THREE.Vector3();
function render(dt) {
  if (!net.host) {
    // Client: Dorfleute und entfernte Spieler weich nachziehen
    for (const c of npcs) { if (c.tgt) { if (c.heldBy) { const p = carriedPos(c); if (p) c.p.copy(p); } else c.p.lerp(c.tgt, Math.min(1, dt * 12)); } }
  }
  for (const r of remotes.values()) {
    if (r.tgt) { if (r.flagHeld) { /* Position kommt vom Träger */ r.p.lerp(r.tgt, Math.min(1, dt * 14)); } else r.p.lerp(r.tgt, Math.min(1, dt * 12)); }
    if (r.inVeh) r.inVeh.seatPos(r.inVeh.driver === r.id ? 0 : Math.max(1, r.inVeh.pass.indexOf(r.id) + 1), r.p);
    r.b.root.visible = !r.hidden && !mg.hidden(r.id);
    r.yaw = r.tyaw ?? r.yaw;
  }
  for (const c of allChars()) {
    if (c.bubble) c.bubble.t -= dt;
    if (c === me) { const hs = Math.hypot(me.v.x, me.v.z); const ty = me.held && mouseDown ? Math.atan2(-Math.sin(camYaw), -Math.cos(camYaw)) : hs > 0.4 ? Math.atan2(me.v.x, me.v.z) : undefined; me.animate(dt, me.inVeh ? vel.set(0, 0, 0) : me.v, me.grounded || !!me.inVeh, ty); continue; }
    const ty = c.kind === 'npc' ? (net.host ? (Math.hypot(c.v.x, c.v.z) > 0.4 ? Math.atan2(c.v.x, c.v.z) : c.tyawOverride) : c.tyaw) : undefined;
    if (c.kind === 'remote') { c.animate(dt, c.inVeh ? vel.set(0, 0, 0) : c.v, c.grounded || !!c.inVeh); c.b.yaw = c.yaw; c.b.root.rotation.y = c.yaw; }
    else c.animate(dt, c.v, c.grounded, ty);
  }
  for (const v of vehicles) v.draw(dt);
  drawBodies(dt);
  { const cx = camera.position.x, cz = camera.position.z; for (const b of bodies) if (b.mesh.visible) { const dx = b.p.x - cx, dz = b.p.z - cz; if (dx * dx + dz * dz > 75 * 75) b.mesh.visible = false; }
    for (const v of vehicles) { const dx = v.p.x - cx, dz = v.p.z - cz; v.root.visible = dx * dx + dz * dz < 230 * 230 || me.inVeh === v; } }
  // eigenes gehaltenes Ding sofort an der Hand
  if (me.held && me.held.type === 'b') { const b = bodyById(me.held.id); if (b) { me.hand(b.K.big, b.mesh.position); if (b.K.big) b.mesh.position.y += 0.2; } }
  stepParts(dt);
  // Trampoline federn, Stempel drehen, Wolken ziehen, Glocke schwingt
  for (const t of SPOTS.trampolines) { t.k = Math.max(0, t.k - dt * 3); t.mesh.position.y = t.y - 0.02 - Math.sin(t.k * 9) * t.k * 0.25 - (t.y - 0.7 - t.mesh.position.y) * 0; }
  const T = performance.now() / 1000;
  for (const s of stamps) if (s.g.visible) { s.g.rotation.y = T * 2 + s.i; s.g.position.y = s.y + Math.sin(T * 2.5 + s.i) * 0.12; }
  stepBirds(dt, T);
  for (const cl of SKY.clouds.children) { cl.position.x += cl.userData.v * dt; if (cl.position.x > 700) cl.position.x = -700; }
  for (const b of SPOTS.bells) { if (b.t > 0) b.t -= dt; b.bell.rotation.z = Math.sin(T * 5) * Math.max(0, b.t) * 0.15; }
  { const T = performance.now() / 1000; for (const a of ANIM) { if (a.smoke !== undefined) { const k = ((T * 0.15 + a.smoke / 7) % 1); a.obj.position.y = a.base0 ?? (a.base0 = a.obj.position.y); a.obj.position.y = a.base0 + k * 14 - 7; a.obj.scale.setScalar(0.6 + k * 1.4); a.obj.position.x += Math.sin(T + a.smoke) * 0.003; } else if (a.swing) a.obj.rotation.y = Math.sin(T * a.speed) * a.swing; else a.obj.rotation.y += a.speed * dt; }
    for (const d of ducks) if (d.g.visible) d.g.rotation.y += dt * 0.8; }
  stepDay(); stepMusic(dt);
  for (const c of npcs) { const dx = c.p.x - camera.position.x, dz = c.p.z - camera.position.z; c.b.root.visible = dx * dx + dz * dz < 150 * 150 && (!c.thief || thiefOn || Math.hypot(c.p.x - 300, c.p.z - 300) > 4); } thief.b.root.visible = thiefOn || Math.hypot(thief.p.x - 300, thief.p.z - 300) > 4;
  SKY.sky.position.copy(camera.position); updateChunks(camera.position.x, camera.position.z);
  stepCamera(dt);
  // Netz
  if (net.on) { if (net.host) hostSend(dt); else clientSend(dt); }
  // Anzeige
  $('hint').textContent = playing ? hintText() : '';
  const ch = $('charge'); if (me.held && mouseDown) { ch.style.display = 'block'; ch.firstElementChild.style.width = Math.min(100, chargeT / 0.9 * 100) + '%'; } else ch.style.display = 'none';
  const bg = performance.now() - lastRaf > 250; if (!bg) drawLabels();
  // Ton: Umgebung, Musik
  A.ambient('village', dt, { nearHens: false });
  if (!bg) renderer.render(scene, camera);
  netStatus();
}

// ---------------- Menü ----------------
const nameIn = $('name'); try { nameIn.value = localStorage.getItem('fa-name') || ''; } catch (e) {}
$('mute').checked = A.sound.muted; $('mute').onchange = e => A.setMuted(e.target.checked);
$('vMusic').value = A.volume.music; $('vMusic').oninput = e => A.setVolume('music', +e.target.value);
$('lowgfx').checked = lowgfx; $('lowgfx').onchange = e => { try { localStorage.setItem('fa-low', e.target.checked ? '1' : '0'); } catch (er) {} $('msg').textContent = 'Wird beim nächsten Laden übernommen.'; };
// Land und Dialekt: die Welt wird beim Laden gebaut, darum lädt ein Wechsel die Seite neu
const FLAG = { CH: 'background:#D52B1E linear-gradient(#fff,#fff) center/60% 22% no-repeat', DE: 'background:linear-gradient(#1E1E1E 33%,#D0302A 33% 66%,#F2C230 66%)', AT: 'background:linear-gradient(#C8102E 33%,#fff 33% 66%,#C8102E 66%)' };
function relaunch(extra = '') { const q = new URLSearchParams(location.search); q.delete('join'); if (extra) q.set('join', extra); location.search = q.toString(); }
function landMenu() {
  const lr = $('landRow'), dr = $('diaRow');
  for (const [k, n] of Object.entries(LANDS)) { const b = document.createElement('button'); b.innerHTML = `<i class="fl" style="${FLAG[k]}"></i>${n}`; b.classList.toggle('on', k === LAND); b.onclick = () => { if (k === LAND) return; setLand(k); if (net.on) netReset(); $('msg').textContent = 'Die Welt wird umgebaut …'; relaunch(); }; lr.appendChild(b); }
  for (const [k, n] of Object.entries(DIALEKTE)) { const b = document.createElement('button'); b.textContent = n; b.classList.toggle('on', k === DIA); b.onclick = () => { if (k === DIA) return; setDialekt(k); if (net.on) netReset(); $('msg').textContent = 'Die Welt wird umgebaut …'; relaunch(); }; dr.appendChild(b); }
  dr.classList.toggle('hidden', LAND !== 'DE');
  $('landRow').title = 'Ändert Begrüssung, Häuser, Dialekt und Noten';
}
landMenu();
const LANDKEY = LAND === 'DE' ? 'DE_' + DIA : LAND;
const myName = () => { const n = (nameIn.value || 'Beamtli').trim().slice(0, 14); try { localStorage.setItem('fa-name', n); } catch (e) {} return n; };
let greeted = false;
function start() { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); if (!greeted) { greeted = true; setTimeout(() => toast(W('hallo'), '', 'Willkommen in ' + LANDS[LAND] + (LAND === 'DE' ? ' (' + DIALEKTE[DIA] + ')' : '')), 600); if (tutorialPending()) setTimeout(startTutorial, 1500); } playing = true; $('menu').classList.add('hidden'); $('hud').classList.remove('hidden'); A.ensureAudio(); A.setMusic('fun'); if (!window.__test) cv.requestPointerLock && cv.requestPointerLock(); }
function openMenu() { $('bQuit').classList.toggle('hidden', !jobEvent.active); playing = false; $('menu').classList.remove('hidden'); $('resume').classList.remove('hidden'); $('bLeave').classList.toggle('hidden', !net.on); if (document.pointerLockElement) document.exitPointerLock(); }
$('bBack').onclick = () => { A.ui && A.ui('click'); start(); };
$('bTut').onclick = () => { start(); setTimeout(startTutorial, 300); };
$('bQuit').onclick = () => { endJob(true); $('bQuit').classList.add('hidden'); start(); };
$('bLeave').onclick = () => { netReset(); soloStoryRestore(); for (const [, r] of remotes) r.dispose(); remotes.clear(); for (const b of bodies) b.net = null; for (const v of vehicles) { v.net = null; v.driver = v.driver === net.id ? v.driver : null; } updateRoster(); $('msg').textContent = 'Raum verlassen. Du spielst allein weiter.'; $('bLeave').classList.add('hidden'); };
$('bSolo').onclick = () => { me.name = myName(); start(); };
$('bHost').onclick = () => {
  if (!netAvailable()) { $('msg').textContent = 'Online geht gerade nicht (PeerJS fehlt).'; return; }
  $('msg').textContent = 'Raum wird eröffnet…';
  netHost(myName(), { ok(code) { teamStoryReset(); $('msg').innerHTML = `Raum <b>${code}</b> ist offen. Gib den Code deinen Freunden.`; updateRoster(); start(); toast(`Raum ${code} offen`, 'gold', 'Freunde geben den Code im Menü ein'); }, fail(e) { $('msg').textContent = 'Raum konnte nicht eröffnet werden (' + e + ').'; } }, LANDKEY);
};
$('bJoin').onclick = () => {
  const code = $('code').value.trim().toUpperCase(); if (code.length !== 4) { $('msg').textContent = 'Der Code hat 4 Zeichen.'; return; }
  if (!netAvailable()) { $('msg').textContent = 'Online geht gerade nicht (PeerJS fehlt).'; return; }
  $('msg').textContent = 'Verbinde…';
  netJoin(code, myName(), {
    ok() { teamStoryReset(); $('msg').textContent = 'Verbunden!'; for (const v of vehicles) { v.driver = null; } const s = SPOTS.spawns[1 + (Math.random() * (SPOTS.spawns.length - 1) | 0)]; me.place(s[0], terrainY(s[0], s[1]) + 0.3, s[1]); start(); setTimeout(updateRoster, 400); },
    fail(e) { if (String(e).startsWith('land:')) { const [l, d] = e.slice(5).split('_'); setLand(l); if (d) setDialekt(d); $('msg').textContent = `Der Raum spielt in ${LANDS[l]}. Die Welt wird angepasst …`; setTimeout(() => relaunch(code), 900); return; }
      $('msg').textContent = e === 'full' ? 'Der Raum ist voll (8 Spieler).' : e === 'peer-unavailable' ? 'Raum nicht gefunden. Stimmt der Code, und ist das Spiel des Raum-Eröffners noch offen?' : e === 'blocked' ? 'Raum gefunden, aber dein Netz blockiert die Verbindung (oft Schul-/Firmen-WLAN). Versuch ein anderes Netz, z. B. den Handy-Hotspot, oder lass einen anderen den Raum eröffnen.' : e === 'timeout' ? 'Keine Antwort vom Vermittlungsserver. Prüf deine Internetverbindung und versuch es nochmals.' : 'Verbindung fehlgeschlagen (' + e + ').'; },
  }, LANDKEY);
};
{ const jc = new URLSearchParams(location.search).get('join'); if (jc) { $('code').value = jc; $('msg').textContent = 'Klick auf «Beitreten», um wieder in den Raum zu kommen.'; } }
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('bJoin').click(); });

// ---------------- Ladebildschirm (Duchy Games) ----------------
(function intro() {
  const el = $('intro'); if (!el) return;
  const bar = $('iBar'), txt = $('iTxt');
  const LINES = ['Die Insel wird aufgebaut …', 'Schwellen werden montiert …', 'Hühner werden gezählt …', 'Formulare werden gestempelt …', 'Feierabend!'];
  const MIN = window.__test ? 0 : 3600, t0 = performance.now(); let gone = false, li = 0;
  const show = () => { bar.style.width = Math.round(Math.min(1, 0.15 + (performance.now() - t0) / MIN * 0.85) * 100) + '%'; };
  const lt = setInterval(() => { if (li < LINES.length - 2) txt.textContent = LINES[++li]; show(); }, 850);
  const end = () => { if (gone) return; gone = true; clearInterval(lt); bar.style.width = '100%'; txt.textContent = LINES[LINES.length - 1]; setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 950); }, 300); };
  setTimeout(end, MIN);
  setTimeout(() => { try { A.chime([392, 523, 659], 0.18); } catch (e) {} }, 1000);
  el.addEventListener('click', () => { A.ensureAudio(); end(); });
  addEventListener('keydown', function k() { if (gone) return removeEventListener('keydown', k); end(); });
})();

// ================= Kleider-Laden, Amtswohnung, Gebietssperren, Bunker, Formular Z-∞, Tag/Nacht, Musik =================
const SHOP_HATS = [['standard', 'Amtsmütze', 0, 0], ['ohne', 'Ohne Hut', 0, 0], ['filz', 'Filzhut', 15, 0], ['zipfel', 'Zipfelmütze', 15, 0], ['tuch', 'Kopftuch', 10, 0], ['dienst', 'Dienstmütze', 25, 0], ['helm', 'Bauhelm', 30, 1], ['koch', 'Kochmütze', 35, 1], ['propeller', 'Propellermütze', 80, 1], ['feuerhelm', 'Feuerwehrhelm', 40, 2], ['zylinder', 'Zylinder', 60, 2], ['krone', 'Duchy-Krone', 200, 4]];
const COLS = ['#C8302C', '#7FB8D6', '#C99A3B', '#6E8B5A', '#2F4E8C', '#8B5A35', '#C77A9A', '#E9E6DA', '#3F7A3A', '#22303A', '#F2C230', '#B58AE0'];
const FURN = [['sofa', 'Sofa', 40, 0], ['bett', 'Bett', 50, 0], ['tisch', 'Tisch', 20, 0], ['stuhl', 'Stuhl', 10, 0], ['pflanze', 'Zimmerpflanze', 12, 0], ['lampe', 'Stehlampe', 18, 0], ['teppich', 'Teppich', 15, 0], ['regal', 'Aktenregal', 25, 0], ['tv', 'Fernseher', 60, 1], ['aquarium', 'Aquarium', 70, 1], ['ente', 'Riesen-Gummiente', 90, 1], ['poster', 'Duchy-Poster', 30, 0], ['statue', 'Goldener Stempel', 150, 3]];
save.look = save.look || { hat: 'standard', hatCol: '#22303A', col: PLAYER_COLS[0] };
save.own = save.own || { hats: ['standard', 'ohne'], cols: [], furn: {} };
save.home = save.home || [];
const remoteRanks = new Map();
const rank = () => Math.max(save.rang || 0, ...remoteRanks.values());   // Team: höchster Rang im Raum öffnet die Schlagbäume
function myLook() { return save.look; }
function applyMyLook() { const L = { ...save.look }; if (!save.own.cols.includes(L.col)) L.col = null; me.b.setLook(L); }
function sendLook() { if (!net.on) return; const m = { t: 'look', id: net.id, look: { ...save.look, col: save.own.cols.includes(save.look.col) ? save.look.col : null }, rang: save.rang || 0 }; if (net.host) bcast(m); else toHost(m); }
applyMyLook(); setInterval(sendLook, 6000);
const remoteLooks = new Map();
function onLook(m) { remoteLooks.set(m.id, m.look); if (m.rang != null) remoteRanks.set(m.id, m.rang); const r = remotes.get(m.id); if (r) { r.b.setLook({ ...m.look, col: m.look.col || PLAYER_COLS[(r.slot || 0) % PLAYER_COLS.length] }); } }

// ---- Laden ----
let shopOpen = false, shopTab = 'hats';
function openShop() { shopOpen = true; playing = false; if (document.pointerLockElement) document.exitPointerLock(); renderShop(); $('shopPanel').classList.remove('hidden'); A.fun('bell', 0, 0.5); }
function closeShop() { shopOpen = false; $('shopPanel').classList.add('hidden'); start(); }
function buy(price, need, ok) { if (rank() < need) { toast('Noch nicht befördert', '', 'Ab ' + W('rang')[need]); return; } if ((save.marken || 0) < price) { toast('Zu wenig ' + W('geld'), '', `Es fehlen ${price - (save.marken || 0)}`); A.fun('thud', 0, 1); return; } marken(-price); ok(); persist(); A.fun('collect'); renderShop(); }
function renderShop() {
  $('shopInfo').textContent = `${save.marken || 0} ${W('geld')} · ${W('rang')[Math.min(4, rank())]}`;
  for (const b of document.querySelectorAll('#shopTabs button')) b.classList.toggle('on', b.dataset.t === shopTab);
  const L = save.look, el = $('shopItems'); let h = '';
  if (shopTab === 'hats') {
    h = SHOP_HATS.map(([k, n, p, need]) => { const own = save.own.hats.includes(k); return `<div class="it${L.hat === k ? ' on' : ''}${rank() < need ? ' locked' : ''}"><b>${n}</b><span>${own ? (L.hat === k ? 'getragen' : 'tragen') : p + ' ' + W('geld') + (need ? ' · ab ' + W('rang')[need] : '')}</span><button data-h="${k}">${own ? 'Tragen' : 'Kaufen'}</button></div>`; }).join('');
    h += `<p class="dim">Hutfarbe (gratis):</p><div class="sw">` + COLS.map(c => `<i data-hc="${c}" style="background:${c}" class="${L.hatCol === c ? 'on' : ''}"></i>`).join('') + '</div>';
  } else if (shopTab === 'cols') {
    h = `<p class="dim">Körperfarbe: ${COLS.length} Farben zu je 20 ${W('geld')}. Online sehen die anderen deine Farbe.</p><div class="sw big">` + `<i data-c="" style="background:${PLAYER_COLS[0]}" title="Spielerfarbe (gratis)" class="${!save.own.cols.includes(L.col) ? 'on' : ''}">★</i>` + COLS.map(c => `<i data-c="${c}" style="background:${c}" class="${L.col === c && save.own.cols.includes(c) ? 'on' : ''}">${save.own.cols.includes(c) ? '' : '20'}</i>`).join('') + '</div>';
  } else {
    h = `<p class="dim">Möbel für deine Amtswohnung (Haus «AMTSWOHNUNG» beim Dorfplatz). Drinnen F drücken zum Einrichten.</p>` + FURN.map(([k, n, p, need]) => `<div class="it${rank() < need ? ' locked' : ''}"><b>${n}</b><span>${p} ${W('geld')}${need ? ' · ab ' + W('rang')[need] : ''} · hast ${save.own.furn[k] || 0}</span><button data-f="${k}">Kaufen</button></div>`).join('');
  }
  el.innerHTML = h;
  for (const b of el.querySelectorAll('[data-h]')) b.onclick = () => { const [k, , p, need] = SHOP_HATS.find(q => q[0] === b.dataset.h); const wear = () => { save.look.hat = k; persist(); applyMyLook(); sendLook(); renderShop(); }; if (save.own.hats.includes(k)) wear(); else buy(p, need, () => { save.own.hats.push(k); wear(); }); };
  for (const b of el.querySelectorAll('[data-hc]')) b.onclick = () => { save.look.hatCol = b.dataset.hc; persist(); applyMyLook(); sendLook(); renderShop(); };
  for (const b of el.querySelectorAll('[data-c]')) b.onclick = () => { const c = b.dataset.c; const wear = () => { save.look.col = c || PLAYER_COLS[0]; persist(); applyMyLook(); if (!c) me.b.setLook({ col: me.b.baseCol || PLAYER_COLS[0], hat: save.look.hat, hatCol: save.look.hatCol }); sendLook(); renderShop(); }; if (!c || save.own.cols.includes(c)) wear(); else buy(20, 0, () => { save.own.cols.push(c); wear(); }); };
  for (const b of el.querySelectorAll('[data-f]')) b.onclick = () => { const [k, n, p, need] = FURN.find(q => q[0] === b.dataset.f); buy(p, need, () => { save.own.furn[k] = (save.own.furn[k] || 0) + 1; toast(n + ' gekauft', 'gold', 'Wird in die Amtswohnung geliefert'); }); };
}
for (const b of document.querySelectorAll('#shopTabs button')) b.onclick = () => { shopTab = b.dataset.t; renderShop(); };
$('shopClose').onclick = closeShop;

// ---- Amtswohnung: Möbel aufstellen ----
function furnModel(k) {
  const g = new THREE.Group(), add = (geo, col, x, y, z, o = {}) => { const m = new THREE.Mesh(geo, toon(col)); m.position.set(x, y, z); if (o.ry) m.rotation.y = o.ry; if (o.rx) m.rotation.x = o.rx; m.castShadow = true; g.add(m); return m; }, Bx = (a, b, c) => new THREE.BoxGeometry(a, b, c);
  if (k === 'sofa') { add(Bx(2, 0.45, 0.9), '#6E7FA6', 0, 0.3, 0); add(Bx(2, 0.6, 0.2), '#6E7FA6', 0, 0.75, -0.35); for (const s of [-1, 1]) add(Bx(0.2, 0.55, 0.9), '#5A6A90', s * 0.95, 0.5, 0); }
  else if (k === 'bett') { add(Bx(1.2, 0.4, 2.1), C.holz, 0, 0.2, 0); add(Bx(1.1, 0.16, 1.6), '#C8302C', 0, 0.46, 0.2); add(Bx(0.9, 0.16, 0.4), C.weiss, 0, 0.47, -0.75); add(Bx(1.2, 0.9, 0.08), C.holz, 0, 0.45, -1.02); }
  else if (k === 'pflanze') { add(new THREE.CylinderGeometry(0.25, 0.2, 0.45, 10), '#B5654A', 0, 0.22, 0); for (let i = 0; i < 4; i++) add(new THREE.IcosahedronGeometry(0.3, 0), '#3F7A3A', Math.sin(i * 1.6) * 0.15, 0.7 + i * 0.18, Math.cos(i * 1.6) * 0.15); }
  else if (k === 'lampe') { add(new THREE.CylinderGeometry(0.2, 0.25, 0.05, 10), C.tinte, 0, 0.03, 0); add(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), C.tinte, 0, 0.8, 0); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 0.35, 10), toon('#F2D27A', { emissive: '#F2D27A', emissiveIntensity: 0.6 })); sh.position.y = 1.65; g.add(sh); }
  else if (k === 'teppich') { add(Bx(2.4, 0.02, 1.6), '#B5654A', 0, 0.01, 0); add(Bx(2.0, 0.025, 1.2), '#C99A3B', 0, 0.012, 0); }
  else if (k === 'regal') { add(Bx(1.4, 2, 0.45), C.holz, 0, 1, 0); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) add(Bx(0.25, 0.38, 0.35), ['#E9E6DA', '#C99A3B', '#2F4E8C'][(i + j) % 3], -0.5 + i * 0.33, 0.3 + j * 0.47, 0.06); }
  else if (k === 'tv') { add(Bx(1.2, 0.5, 0.45), C.holz, 0, 0.25, 0); add(Bx(1.1, 0.65, 0.08), '#22303A', 0, 0.85, 0); const s = new THREE.Mesh(Bx(1.0, 0.56, 0.02), toon('#7FD6E6', { emissive: '#7FD6E6', emissiveIntensity: 0.6 })); s.position.set(0, 0.85, 0.05); g.add(s); }
  else if (k === 'aquarium') { add(Bx(1.2, 0.7, 0.5), C.tinte, 0, 0.35, 0); const w = new THREE.Mesh(Bx(1.1, 0.6, 0.45), new THREE.MeshToonMaterial({ color: '#7FC8EA', transparent: true, opacity: 0.55 })); w.position.y = 1.0; g.add(w); for (let i = 0; i < 3; i++) add(new THREE.SphereGeometry(0.07, 6, 4), ['#F28C28', '#F2C230', '#C8302C'][i], -0.3 + i * 0.3, 0.95 + (i % 2) * 0.12, 0); }
  else if (k === 'ente') { add(new THREE.SphereGeometry(0.6, 14, 10), '#F2C230', 0, 0.55, 0).scale.set(1.2, 0.85, 1); add(new THREE.SphereGeometry(0.38, 12, 8), '#F2C230', 0.45, 1.05, 0); add(new THREE.ConeGeometry(0.16, 0.4, 8), '#EE7A2C', 0.9, 1.0, 0, {}).rotation.z = -Math.PI / 2; }
  else if (k === 'poster') { add(Bx(1.2, 0.9, 0.04), '#22303A', 0, 1.6, 0); for (let i = 0; i < 5; i++) add(new THREE.ConeGeometry(0.06, 0.18, 4), '#F2C230', -0.24 + i * 0.12, 1.7, 0.03); add(new THREE.SphereGeometry(0.06, 6, 4), '#C8302C', 0, 1.55, 0.04); }
  else if (k === 'statue') { add(new THREE.CylinderGeometry(0.4, 0.45, 0.5, 12), C.tinte, 0, 0.25, 0); const gm = toon('#F2C230', { emissive: '#8A6A10', emissiveIntensity: 0.4 }); for (const [geo, y] of [[new THREE.CylinderGeometry(0.12, 0.15, 0.7, 10), 0.85], [new THREE.SphereGeometry(0.22, 10, 8), 1.35], [new THREE.CylinderGeometry(0.35, 0.35, 0.1, 14), 0.55]]) { const m = new THREE.Mesh(geo, gm); m.position.y = y; g.add(m); } }
  else if (KINDS[k]) { const inner = new THREE.Group(); KINDS[k].make(inner); inner.position.y = KINDS[k].r; g.add(inner); }
  return g;
}
const HOME = SPOTS.wohnung, homeMeshes = [];
function homeWorld(lx, lz) { const g = HOME.g, c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); return [g.position.x + lx * c + lz * s, g.position.z - lx * s + lz * c]; }
function homeLocal(x, z) { const g = HOME.g, dx = x - g.position.x, dz = z - g.position.z, c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); return [dx * c - dz * s, dx * s + dz * c]; }
function buildHome() { for (const m of homeMeshes) m.removeFromParent(); homeMeshes.length = 0; if (!HOME) return; for (const it of save.home) { const m = furnModel(it.k), [x, z] = homeWorld(it.lx, it.lz); m.position.set(x, HOME.g.position.y + HOME.FL, z); m.rotation.y = HOME.g.rotation.y + it.ry; scene.add(m); m.userData.it = it; homeMeshes.push(m); } }
buildHome();
let placing = null;
const inHome = () => HOME && inside && inside.id === HOME.id;
function freeFurn(k) { return (save.own.furn[k] || 0) - save.home.filter(i => i.k === k).length; }
function openHomePanel() { playing = false; if (document.pointerLockElement) document.exitPointerLock(); const items = FURN.filter(([k]) => freeFurn(k) > 0);
  $('homeItems').innerHTML = items.length ? items.map(([k, n]) => `<button data-k="${k}">${n} (${freeFurn(k)})</button>`).join('') : `<p class="dim">Keine Möbel auf Lager. Kauf welche im Kleider-Laden (Tab «Möbel»).</p>`;
  for (const b of $('homeItems').querySelectorAll('button')) b.onclick = () => { $('homePanel').classList.add('hidden'); placing = { k: b.dataset.k, ry: 0, g: furnModel(b.dataset.k) }; scene.add(placing.g); start(); toast('Einrichten', '', 'Klick: hinstellen · R: drehen · Esc: abbrechen'); };
  $('homePanel').classList.remove('hidden'); }
$('homeClose').onclick = () => { $('homePanel').classList.add('hidden'); start(); };
function stepPlacing() { if (!placing) return; if (!inHome()) { cancelPlacing(); return; } const fx = me.p.x - Math.sin(camYaw) * 1.8, fz = me.p.z - Math.cos(camYaw) * 1.8; let [lx, lz] = homeLocal(fx, fz); lx = clamp(lx, -HOME.ix + 0.5, HOME.ix - 0.5); lz = clamp(lz, -HOME.iz + 0.5, HOME.iz - 0.5); placing.lx = lx; placing.lz = lz; const [x, z] = homeWorld(lx, lz); placing.g.position.set(x, HOME.g.position.y + HOME.FL, z); placing.g.rotation.y = HOME.g.rotation.y + placing.ry; }
function placeNow() { save.home.push({ k: placing.k, lx: placing.lx, lz: placing.lz, ry: placing.ry }); persist(); placing.g.removeFromParent(); placing = null; buildHome(); A.fun('wood', 0, 1.5); ach('wohnung'); }
function cancelPlacing() { if (placing) { placing.g.removeFromParent(); placing = null; } }
function removeNearestFurn() { let best = null, bd = 1.6; for (const m of homeMeshes) { const d = Math.hypot(m.position.x - me.p.x, m.position.z - me.p.z); if (d < bd) { bd = d; best = m; } } if (!best) return false; save.home = save.home.filter(i => i !== best.userData.it); persist(); buildHome(); A.fun('pop'); toast('Möbel eingepackt'); return true; }

// ---- Gebietssperren ----
const lastOk = new THREE.Vector3().copy(me.p); let lockToast = 0;
function lockAt(x, z) { for (const L of LOCKS) if (rank() < L[4] && !storyAllowsRegion(L[0]) && Math.hypot(x - L[1], z - L[2]) < L[3]) return L; return null; }
function stepLocks() {
  if (me.ride) return; const L = lockAt(me.p.x, me.p.z);
  if (!L) { lastOk.copy(me.p); return; }
  const v = me.inVeh; if (v && v.driver === net.id) { const dx = v.p.x - L[1], dz = v.p.z - L[2], d = Math.hypot(dx, dz) || 1; v.p.x = L[1] + dx / d * (L[3] + 1); v.p.z = L[2] + dz / d * (L[3] + 1); v.speed = 0; }
  else me.place(lastOk.x, lastOk.y + 0.2, lastOk.z);
  const now = performance.now(); if (now - lockToast > 3500) { lockToast = now; toast(`Kein Passierschein für ${L[0]}`, '', `Zutritt ab Rang «${W('rang')[L[4]]}». Jobs erledigen → Beförderung!`); A.fun('thud', 0, 1); }
}

// ---- Bunker und Formular Z-∞ ----
let formOpen = false, formPage = 1;
const FQ = ['Begründung für die Begründung', 'Datum des letzten Feierabends', 'Anzahl Stempel auf diesem Formular (geschätzt)', 'Ich bestätige, dass ich bestätige', 'Unterschrift der Unterschrift', 'Name des Hutes', 'Wie viele Formulare haben Sie heute schon ausgefüllt?', 'Ist dies ein Formular? (ja/nein/vielleicht)', 'Grund für das Lesen dieser Frage', 'Bitte leer lassen', 'Lieblingsparagraf', 'Gemeindenummer der Ente'];
function openForm() { formOpen = true; playing = false; if (document.pointerLockElement) document.exitPointerLock(); renderForm(); $('formPanel').classList.remove('hidden'); }
function closeForm() { formOpen = false; $('formPanel').classList.add('hidden'); start(); }
function renderForm() { $('fzPage').textContent = `Seite ${formPage} von ${formPage + 1}`; const qs = [0, 1, 2].map(i => FQ[(formPage * 3 + i * 5) % FQ.length]);
  $('fzFields').innerHTML = qs.map((q, i) => q.startsWith('Ich ') ? `<label class="chk"><input type="checkbox" data-r="1"> ${q}</label>` : `<label>${q} <input data-r="${q === 'Bitte leer lassen' ? 0 : 1}"></label>`).join(''); }
$('fzNext').onclick = () => { for (const f of $('fzFields').querySelectorAll('input')) { const req = f.dataset.r === '1'; if (req && (f.type === 'checkbox' ? !f.checked : !f.value.trim())) { toast('Formular unvollständig', '', 'Ein Pflichtfeld fehlt.'); A.fun('thud', 0, 1); return; } if (!req && f.value) { toast('Feld muss leer bleiben', '', 'Bitte von vorne beginnen.'); formPage = 1; renderForm(); return; } }
  formPage++; A.fun('wood', 0, 1.5); if (formPage === 11) { ach('formular'); marken(5); } renderForm(); };
$('fzClose').onclick = closeForm;
function useExtras() {
  if (atSpot(SPOTS.laden, 1.8)) { openShop(); return true; }
  if (atSpot(SPOTS.luke, 1.0)) { const B = SPOTS.bunker; me.place(B.cx, B.y + 1.2, B.cz + 1); toast('Psst …', 'gold', 'Ein geheimer Bunker!'); ach('bunker'); A.fun('thud', 0, 2); return true; }
  if (SPOTS.bunker && atSpot({ x: SPOTS.bunker.x, z: SPOTS.bunker.z, y: SPOTS.bunker.y }, 1.6)) { const L2 = SPOTS.luke; me.place(L2.x + 0.8, L2.y + 0.5, L2.z); A.fun('thud', 0, 1); return true; }
  if (atSpot(SPOTS.formular, 1.6)) { openForm(); return true; }
  return false;
}
function hintExtras() {
  if (placing) return 'Klick: hinstellen · R: drehen · Esc: abbrechen';
  if (atSpot(SPOTS.laden, 1.8)) return 'E: Kleider-Laden';
  if (atSpot(SPOTS.luke, 1.0)) return 'E: Luke öffnen';
  if (SPOTS.bunker && atSpot({ x: SPOTS.bunker.x, z: SPOTS.bunker.z, y: SPOTS.bunker.y }, 1.6)) return 'E: Leiter hochklettern';
  if (atSpot(SPOTS.formular, 1.6)) return 'E: Formular Z-∞ ausfüllen';
  if (inHome()) return 'F: Einrichten · Rechtsklick nahe einem Möbel: einpacken';
  return null;
}

// ---- Tag und Nacht (24 Minuten pro Tag, für alle gleich) ----
const dayCols = { fogDay: new THREE.Color('#CBE6F2'), fogNight: new THREE.Color('#1E2A44'), sunDay: new THREE.Color('#FFF1D6'), sunLow: new THREE.Color('#FFB070') };
const lampMats = new Set(), winMat = toon('#2B3A45');
scene.traverse(o => { if (o.isMesh && o.material && o.material.emissive && o.material.emissiveIntensity === 0.4 && o.material.emissive.getHexString() === new THREE.Color(PAL.lampe).getHexString()) lampMats.add(o.material); });
const stars = (() => { const n = 600, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, b = Math.random() * 1.3 + 0.1, r = 1200; p[i * 3] = Math.cos(a) * Math.cos(b) * r; p[i * 3 + 1] = Math.sin(b) * r; p[i * 3 + 2] = Math.sin(a) * Math.cos(b) * r; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: '#FFFFFF', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); scene.add(m); return m; })();
let dayK = 1;
function stepDay() {
  const f = ((Date.now() / 1000) / 1440 + 0.3) % 1, ang = f * Math.PI * 2, el = Math.sin(ang) + 0.3;
  dayK = smooth(-0.15, 0.35, el);
  sun.intensity = 0.25 + 1.85 * dayK; hemi.intensity = 0.4 + 0.75 * dayK;
  sun.color.copy(dayCols.sunLow).lerp(dayCols.sunDay, smooth(0.2, 0.6, el));
  scene.fog.color.copy(dayCols.fogNight).lerp(dayCols.fogDay, dayK); SKY.sky.material.color.copy(dayCols.fogNight).lerp(new THREE.Color('#FFFFFF'), dayK);
  stars.material.opacity = (1 - dayK) * 0.9; stars.position.copy(camera.position);
  for (const m of lampMats) m.emissiveIntensity = 0.4 + (1 - dayK) * 2.2;
  winMat.emissive.set('#F2C870'); winMat.emissiveIntensity = (1 - dayK) * 0.7;
  sun.position.set(camTarget.x + Math.cos(ang) * 80, camTarget.y + Math.max(0.2, Math.sin(ang) + 0.3) * 90, camTarget.z + 35);
}

// ---- Musik je Gebiet ----
let musicT = 0;
function stepMusic(dt) {
  musicT -= dt; if (musicT > 0 || (!playing && !reportOn)) return; musicT = 1;
  const p = me.p, d = (x, z) => Math.hypot(p.x - x, p.z - z); let m = 'village';
  if (jobEvent.active) m = 'fun';
  else if (inside && (inside.bunker || [SPOTS.wohnung && SPOTS.wohnung.id].includes(inside.id))) m = 'office';
  else if (d(-30, -390) < 210) m = 'berg'; else if (d(400, -30) < 150 || d(340, 36) < 20) m = 'hafen'; else if (d(600, 250) < 90) m = 'insel'; else if (d(300, 260) < 130) m = 'industrie'; else if (d(-300, 330) < 190) m = 'wald';
  else if (dayK < 0.35) m = 'nacht';
  if (reportOn) m = 'report';
  A.setMusic(m);
}

// Team-Auftrag erledigt (von einem anderen Spieler): alle bekommen Lohn und Beförderungsfortschritt
function onTeamDone(m) { if (m.by === myName() && m.from === net.id) return; const l = Math.round(m.lohn * 0.8); marken(l); save.jobs = (save.jobs || 0) + 1; if (m.s >= 0.5) save.good = (save.good || 0) + 1; const need = [0, 2, 5, 9, 14]; let rg = 0; for (let i = 0; i < need.length; i++) if ((save.good || 0) >= need[i]) rg = i; if (rg > (save.rang || 0)) { save.rang = rg; toast('Beförderung!', 'gold', W('rang')[rg]); } persist(); showMarken(); sendLook(); toast(`Team-Auftrag erledigt: ${m.t}`, 'gold', `Note ${m.note} · +${l} ${W('geld')} (von ${m.by})`); $('teamBox').classList.add('hidden'); }
function setThief(on) { thiefOn = on; if (on && net.host) thief.place(305, terrainY(305, 250) + 1, 250); }
mg.initMinigames({ camYaw: () => camYaw, scene, SPOTS_ALL: SPOTS, me, net, bcast, toHost, toPeer, A, toast, marken, hooks: charHooks, SPOTS, bodies, resetPins, respawn, tilt, charById, setCam(y, p, d) { camYaw = y; camPitch = p; if (d) camDist = d; }, panel(on) { if (on && document.pointerLockElement) document.exitPointerLock(); }, leaveVehicle() { if (me.inVeh) exitVehicle(); }, dropHeld() { if (me.held) dropHeld(); } });
initStory({ scene, me, SPOTS, CAVE, A, LG, save, net, toast, marken, ach, persist, sendLook, toHost, broadcast: m => { if (net.on && net.host) bcast(m); },
  thief: setThief, thiefCaught: () => !!thief.heldBy || (me.held && me.held.type === 'c' && me.held.id === thief.id), urStempel: v => { if (SPOTS.urstempel) SPOTS.urstempel.visible = v; } });
if (save.story && save.story.step >= 0) applyStory(save.story);
initTutorial({ scene, me, SPOTS, bodies, keys, A, save, persist, toast, ach, hasTicket: () => !!ticket, jobActive: () => jobEvent.active, storyStarted: () => ST.step >= 0 });
initJobs({ teamSize: () => net.on ? net.players.length : 1, myName, sendTeamDone: d => { const m = { t: 'jobdone', from: net.id, ...d }; if (net.host) bcast(m); else toHost(m); }, scene, me, npcs, bodies, vehicles, SPOTS, HOUSES, net, A, LG, keys, hooks: charHooks, toHost, toast, marken, ach, save, persist, showMarken, burst, reportOpen, aimDir,
  spraying: () => mouseDown && playing, freeze: on => { frozen = on; }, flee: on => { fleeOn = on; } });
// Testschnittstelle
window.__fa = { thief, ST, applyStory, storyStart, keys, get chars() { return chars; }, get J() { return curJob; }, buildHome, openShop, openForm, stepDay, get dayK() { return dayK; }, startJob, endJob, jobEvent, get acc() { return acc; }, get last() { return last; }, stepRides, RIDES, renderer, HOUSES, insideNow: () => inside && inside.id, me, npcs, bodies, vehicles, net, SPOTS, start, ach, save, remotes, keys, setCam(y, p, d) { camYaw = y; camPitch = p; if (d) camDist = d; }, grab: tryGrab, throwHeld, use: useAction, get playing() { return playing; } };

// Läuft das Spiel im Hintergrund (anderer Tab, minimiert), bleibt die Welt für die Mitspieler am Leben:
// ein Worker gibt den Takt, gezeichnet wird nicht.
try {
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' })));
  let lastH = performance.now();
  w.onmessage = () => { const now = performance.now(); if (net.on && now - lastRaf > 250) { frame(Math.min(0.1, (now - lastH) / 1000)); last = now; } lastH = now; };
} catch (e) {}
let lastRaf = 0;
function loop(now) { lastRaf = performance.now(); const dt = (now - last) / 1000; last = now; frame(dt); requestAnimationFrame(loop); }
window.__frame = dt => frame(dt);
if (!window.__offline) requestAnimationFrame(loop);
