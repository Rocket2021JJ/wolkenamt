// Minispiele: Stempeldieb (Murder Mystery), Skirennen, Hindernislauf (Jump & Run), Kegeln.
// Allein (soweit möglich) oder online. Der Host führt den Ablauf und verschickt den Stand; jeder Spieler
// steuert seine eigene Figur und meldet Ergebnisse ('mgEv').
import * as THREE from 'three';
import { toon, outline } from './toon.js';
import { addBox, groundAt, terrainY, SEA } from './solid.js';

let X = null;
const $ = id => document.getElementById(id);
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function mesh(geo, col, parent, x, y, z, o = {}) { const m = new THREE.Mesh(geo, toon(col)); m.position.set(x, y, z); if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz; m.castShadow = o.shadow !== false; m.receiveShadow = true; parent.add(m); if (o.ol) outline(m, o.ol); return m; }

export const GAMES = {
  dieb: { name: 'Stempeldieb', icon: '🕵️', min: 3, time: 180, desc: 'Einer ist heimlich der Stempeldieb und stempelt die anderen ab (F). Eine Prüferin hat das Lineal und darf einmal prüfen (F). Findet den Dieb, bevor alle abgestempelt sind!' },
  ski: { name: 'Skirennen', icon: '⛷️', min: 1, time: 150, desc: 'Den Hang hinunter durch die Tore. W anschieben, A/D lenken, S bremsen, Leertaste springen. Verpasstes Tor = 3 Sekunden Strafe.' },
  parkour: { name: 'Hindernislauf', icon: '🏃', min: 1, time: 240, desc: 'Springen, balancieren, Trampoline. Wer ins Wasser fällt, startet am letzten Kontrollpunkt. Wer ist zuerst im Ziel?' },
  kegeln: { name: 'Kegeln', icon: '🎳', min: 1, time: 600, desc: 'Der Reihe nach: Kugel aufheben (Klick), zielen und werfen. 3 Runden, je 2 Würfe. Wer wirft am meisten Kegel um?' },
};

// ---------------- Arenen (weit draussen über dem Meer) ----------------
const SKI = { x: 0, z: 860, top: 110, len: 300, w: 26 };     // Hang läuft Richtung -z
const PK = { x: -860, z: 0 };                                  // Hindernislauf läuft Richtung +z
let skiGates = [], skiStart, skiFinishZ, pkChecks = [], pkFinish, pkStart, built = false;

function buildSki(scene) {
  const g = new THREE.Group(); scene.add(g);
  const segs = [0.34, 0.30, 0.42, 0.18, 0.38, 0.26, 0.45, 0.22, 0.36, 0.30, 0.15, 0.40];
  const L = SKI.len / segs.length; let z = SKI.z + SKI.len / 2, y = SKI.top;
  const snow = toon('#FFFFFF'), blue = '#5E86A8';
  // Startplattform
  mesh(B(SKI.w, 1, 14), snow, g, SKI.x, y - 0.5, z + 7); addBox({ x: SKI.x, z: z + 7, rot: 0, hx: SKI.w / 2, hz: 7, y0: y - 1, y1: y });
  skiStart = { x: SKI.x, y: y + 0.2, z: z + 4 };
  for (const sx of [-1, 1]) mesh(B(0.5, 6, 0.5), '#22303A', g, SKI.x + sx * (SKI.w / 2 - 1), y + 3, z + 1);
  mesh(B(SKI.w - 1.5, 1.2, 0.4), '#C8352B', g, SKI.x, y + 5.6, z + 1, { ol: 0.04 }); // Starttor oben
  for (let i = 0; i < segs.length; i++) {
    const drop = L * segs[i], z1 = z - L, cz = (z + z1) / 2, y0 = y - drop;
    const len = Math.hypot(L, drop), a = Math.atan2(drop, L);
    const m = new THREE.Mesh(B(SKI.w, 1, len), snow); m.position.set(SKI.x, (y + y0) / 2 - 0.5, cz); m.rotation.x = -a; m.receiveShadow = true; g.add(m);
    addBox({ x: SKI.x, z: cz, rot: 0, hx: SKI.w / 2, hz: L / 2, y0, y1: y, rise: 1 });
    // Banden links/rechts
    for (const s of [-1, 1]) { const b = new THREE.Mesh(B(0.5, 1.2, len), toon(i % 2 ? '#C8352B' : '#F6F7F9')); b.position.set(SKI.x + s * (SKI.w / 2 + 0.25), (y + y0) / 2 + 0.3, cz); b.rotation.x = -a; g.add(b); addBox({ x: SKI.x + s * (SKI.w / 2 + 0.25), z: cz, rot: 0, hx: 0.25, hz: L / 2, y0: y0 - 2, y1: y + 1.4 }); }
    // Tor in jedem Abschnitt, Mitte wechselt
    const gx = SKI.x + (i % 2 ? 1 : -1) * (3 + (i * 37 % 5)), gz = cz, gy = (y + y0) / 2;
    if (i > 0) { for (const s of [-1, 1]) { mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.8, 6), i % 2 ? '#C8352B' : blue, g, gx + s * 3, gy + 0.9, gz); mesh(B(0.9, 0.6, 0.04), i % 2 ? '#C8352B' : blue, g, gx + s * 3 + (s > 0 ? -0.45 : 0.45), gy + 1.4, gz, { shadow: false }); } skiGates.push({ x: gx, z: gz, w: 3 }); }
    // ein paar Tannen und Schneehaufen als Hindernisse
    if (i > 1 && i % 3 === 0) { const ox = SKI.x - gx + SKI.x; const ty = (y + y0) / 2; mesh(new THREE.ConeGeometry(1.2, 3.2, 8), '#3F7A43', g, ox, ty + 1.6, gz - 3, { ol: 0.03 }); addBox({ circle: true, x: ox, z: gz - 3, r: 0.6, y0: ty - 2, y1: ty + 3 }); }
    if (i === 4 || i === 8) { // Sprungschanze
      const jz = z1 + 4, jy = y0 + drop * 0.1; mesh(B(8, 0.6, 4), snow, g, SKI.x, jy + 0.3, jz, { rx: 0.25 }); addBox({ x: SKI.x, z: jz, rot: Math.PI, hx: 4, hz: 2, y0: jy - 0.2, y1: jy + 1.1, rise: 1 });
    }
    z = z1; y = y0;
  }
  skiFinishZ = z + 2;
  mesh(B(SKI.w, 1, 30), snow, g, SKI.x, y - 0.5, z - 15); addBox({ x: SKI.x, z: z - 15, rot: 0, hx: SKI.w / 2, hz: 15, y0: y - 1, y1: y });
  for (const s of [-1, 1]) mesh(B(0.5, 5, 0.5), '#22303A', g, SKI.x + s * 10, y + 2.5, z);
  mesh(B(20.5, 1.2, 0.3), '#C99A3B', g, SKI.x, y + 5, z, { ol: 0.04 });
  SKI.bottom = { x: SKI.x, y: y + 0.2, z: z - 20 };
}

function buildParkour(scene) {
  const g = new THREE.Group(); scene.add(g);
  const plat = (x, z, w, d, y, col = '#B07A48', o = {}) => { mesh(B(w, 0.5, d), col, g, PK.x + x, y - 0.25, PK.z + z, { ol: 0.03 }); addBox({ x: PK.x + x, z: PK.z + z, rot: 0, hx: w / 2, hz: d / 2, y0: y - 0.5, y1: y, ...o }); };
  pkStart = { x: PK.x, y: 4.2, z: PK.z };
  plat(0, 0, 10, 10, 4, '#C99A3B');
  let z = 8; const H = [4, 4.5, 5, 5.5, 6];
  // 1: Trittsteine
  for (let i = 0; i < 6; i++) { plat((i % 2 ? 1.5 : -1.5), z, 2.2, 2.2, 4 + i * 0.4); z += 3.4; }
  plat(0, z + 2, 8, 6, 6.6, '#5E86A8'); pkChecks.push({ x: PK.x, y: 7, z: PK.z + z + 2 }); z += 7;
  // 2: Balken
  plat(0, z + 5, 0.6, 10, 6.6, '#8B5A35'); z += 11;
  plat(0, z + 1, 4, 4, 6.6); z += 4;
  plat(2.5, z + 1, 0.6, 6, 7.2, '#8B5A35'); z += 7;
  plat(0, z + 2, 8, 6, 7.4, '#5E86A8'); pkChecks.push({ x: PK.x, y: 7.8, z: PK.z + z + 2 }); z += 7;
  // 3: Trampoline hinauf
  for (let i = 0; i < 3; i++) { const x = PK.x + (i - 1) * 3, zz = PK.z + z + 2 + i * 5, y = 7.4 + i * 3; mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.3, 16), '#22303A', g, x, y, zz); mesh(new THREE.TorusGeometry(1.3, 0.12, 6, 18), '#C8352B', g, x, y + 0.15, zz, { rx: Math.PI / 2 }); addBox({ circle: true, x, z: zz, r: 1.3, y0: y - 1, y1: y + 0.15, bouncy: 15 }); }
  z += 17; plat(0, z + 3, 8, 8, 16, '#5E86A8'); pkChecks.push({ x: PK.x, y: 16.4, z: PK.z + z + 3 }); z += 8;
  // 4: Formularstapel-Treppe mit Lücken
  for (let i = 0; i < 7; i++) { plat((i % 3 - 1) * 2.4, z + 1, 2, 2, 16 + i * 0.9, i % 2 ? '#F3F1EA' : '#E8D39A'); z += 3.1; }
  plat(0, z + 3, 10, 8, 22.5, '#C8352B'); pkFinish = { x: PK.x, y: 23, z: PK.z + z + 3 };
  mesh(B(0.4, 4, 0.4), '#22303A', g, PK.x - 4, 24.5, PK.z + z + 3); mesh(B(0.4, 4, 0.4), '#22303A', g, PK.x + 4, 24.5, PK.z + z + 3); mesh(B(8.4, 1, 0.2), '#C99A3B', g, PK.x, 26.5, PK.z + z + 3, { ol: 0.04 });
  // Wasser darunter sichtbar machen: kleine Bojen
  for (let i = 0; i < 10; i++) mesh(new THREE.SphereGeometry(0.4, 8, 6), i % 2 ? '#C8352B' : '#F3F1EA', g, PK.x + (i % 2 ? 8 : -8), 0.2, PK.z + i * 12);
}

// ---------------- Zustand ----------------
// MG (geteilt): { id, phase: 'intro'|'play'|'end', t (Restzeit), order: [ids], scores: {id:n}, fin: {id:zeit}, dead: [ids], turn, frame, roll, winner, msg }
export const MG = { id: null, phase: null };
let role = null, local = {}, skiGear = null, panelOpen = false;
export const active = () => !!MG.id;

export function initMinigames(ctx) {
  X = ctx; window.__mg = { MG, get local() { return local; } };
  if (!built) { buildSki(X.scene); buildParkour(X.scene); built = true; }
  const box = document.createElement('div'); box.id = 'mgHud'; box.className = 'hidden'; box.innerHTML = '<div id="mgTitle"></div><div id="mgInfo"></div><div id="mgBoard"></div>'; $('hud').appendChild(box);
  const p = document.createElement('div'); p.id = 'mgPanel'; p.className = 'hidden'; document.body.appendChild(p);
  const big = document.createElement('div'); big.id = 'mgBig'; big.className = 'hidden'; document.body.appendChild(big);
}
const ids = () => X.net.on ? X.net.players.map(p => p.id) : [X.net.id];
const nameOf = id => id === X.net.id ? X.me.name || 'Du' : ((X.net.players.find(p => p.id === id) || {}).name || '?');
const isHost = () => !X.net.on || X.net.host;
function send(m) { if (!X.net.on) return; if (X.net.host) X.bcast(m); else X.toHost(m); }
function share() { if (X.net.on && X.net.host) X.bcast({ t: 'mg', s: MG }); }

// ---------------- Menü ----------------
export function togglePanel() { panelOpen ? closePanel() : openPanel(); }
export function panelIsOpen() { return panelOpen; }
export function closePanel() { panelOpen = false; $('mgPanel').classList.add('hidden'); X.panel(false); }
function openPanel() {
  panelOpen = true; X.panel(true);
  const n = ids().length, host = isHost();
  const el = $('mgPanel');
  el.innerHTML = `<h2>Spielesaal</h2><p class="dim">${X.net.on ? (host ? 'Du hast den Raum eröffnet und startest die Spiele.' : 'Der Raum-Eröffner startet die Spiele. Du kannst eines vorschlagen.') : 'Allein spielbar sind Skirennen, Hindernislauf und Kegeln. Stempeldieb braucht mindestens 3 Spieler online.'}</p>` +
    Object.entries(GAMES).map(([k, G]) => { const ok = n >= G.min; return `<div class="mgCard${ok ? '' : ' off'}"><h3>${G.icon} ${G.name}</h3><p>${G.desc}</p><button data-mg="${k}" ${ok ? '' : 'disabled'}>${!ok ? `ab ${G.min} Spielern` : host ? 'Starten' : 'Vorschlagen'}</button></div>`; }).join('') +
    (MG.id && host ? '<button id="mgStop" class="big">Laufendes Spiel abbrechen</button>' : '') + '<p class="dim">G oder Esc schliesst</p>';
  for (const b of el.querySelectorAll('[data-mg]')) b.onclick = () => { const k = b.dataset.mg; closePanel(); if (isHost()) start(k); else { X.toHost({ t: 'mgWish', k, n: X.me.name }); X.toast('Vorschlag geschickt', '', GAMES[k].name); } };
  const s = $('mgStop'); if (s) s.onclick = () => { closePanel(); finish('Abgebrochen'); };
  el.classList.remove('hidden');
}

// ---------------- Ablauf (Host) ----------------
function start(k) {
  const order = ids(); if (order.length < GAMES[k].min) return;
  Object.assign(MG, { id: k, phase: 'intro', t: 5, order, scores: {}, fin: {}, dead: [], turn: 0, frame: 1, roll: 1, winner: null, msg: '', seq: (MG.seq || 0) + 1 });
  for (const id of order) MG.scores[id] = 0;
  if (k === 'dieb') { // Rollen heimlich verteilen
    const sh = order.slice().sort(() => Math.random() - 0.5); MG.roles = {}; MG.roles[sh[0]] = 'dieb'; MG.roles[sh[1]] = 'pruefer'; for (const id of sh.slice(2)) MG.roles[id] = 'beamtli';
    for (const id of order) { const r = MG.roles[id]; if (id === X.net.id) setRole(r); else X.toPeer(id, { t: 'mgRole', r }); }
  }
  if (k === 'kegeln') { X.resetPins(); MG.pins = 0; }
  const roles = MG.roles; delete MG.roles; share(); MG.roles = roles;
  enter();
}
function finish(msg) {
  if (!MG.id) return;
  MG.phase = 'end'; MG.t = 9; MG.msg = msg || MG.msg; const roles = MG.roles; delete MG.roles; share(); MG.roles = roles; showEnd();
}
function hostTick(dt) {
  if (!MG.id) return;
  MG.t -= dt;
  if (MG.phase === 'intro' && MG.t <= 0) { MG.phase = 'play'; MG.t = GAMES[MG.id].time; if (MG.id === 'kegeln') { MG.turnT = 25; } share(); X.A.fun('ding', 0); }
  else if (MG.phase === 'play') {
    if (MG.id === 'ski' || MG.id === 'parkour') { if (MG.order.every(id => MG.fin[id] !== undefined || !ids().includes(id)) || MG.t <= 0) finish(MG.t <= 0 ? 'Zeit abgelaufen' : 'Alle im Ziel'); }
    if (MG.id === 'dieb') {
      const alive = MG.order.filter(id => !MG.dead.includes(id) && ids().includes(id));
      const dieb = Object.keys(MG.roles || {}).find(id => MG.roles[id] === 'dieb');
      if (!alive.includes(dieb)) { MG.winner = 'beamtli'; finish('Der Stempeldieb wurde erwischt! Die Beamtli gewinnen.'); }
      else if (alive.length <= 1) { MG.winner = 'dieb'; finish(`${nameOf(dieb)} war der Stempeldieb und hat alle abgestempelt!`); }
      else if (MG.t <= 0) { MG.winner = 'beamtli'; finish(`Zeit um! ${nameOf(dieb)} war der Dieb, ist aber nicht davongekommen.`); }
    }
    if (MG.id === 'kegeln') kegelTick(dt);
    if ((MG.sync = (MG.sync || 0) - dt) < 0) { MG.sync = 1; share(); }
  } else if (MG.phase === 'end' && MG.t <= 0) { MG.id = null; MG.phase = null; share(); leave(); }
}
// Kegeln: Würfe zählen
function kegelTick(dt) {
  const id = MG.order[MG.turn]; if (!ids().includes(id)) return nextTurn();
  MG.turnT -= dt;
  const ball = X.bodies.find(b => b.kind === 'kugel' && b.lastBy === id && b.thrownT !== undefined && !b.held && b.counted !== MG.seq * 100 + MG.turn * 10 + MG.roll && b.v.length() > 0.5);
  if (ball && !MG.waitT) MG.waitT = 5;
  if (MG.waitT) { MG.waitT -= dt; if (MG.waitT <= 0) { MG.waitT = 0; for (const b of X.bodies) if (b.kind === 'kugel') b.counted = MG.seq * 100 + MG.turn * 10 + MG.roll; countRoll(id); return; } }
  if (MG.turnT <= 0) { MG.waitT = 0; countRoll(id); }
}
function countRoll(id) {
  const down = X.bodies.filter(b => b.kind === 'kegel' && (b.fallen || X.tilt(b) > 0.6)).length;
  const got = down - (MG.pins || 0); MG.pins = down; MG.scores[id] = (MG.scores[id] || 0) + Math.max(0, got);
  MG.msg = got >= 10 && MG.roll === 1 ? `${nameOf(id)}: ALLE NEUNE… äh, ZEHNE! Strike!` : `${nameOf(id)}: ${got} Kegel`;
  if (got > 0) X.A.fun('pins', 0);
  if (MG.roll === 1 && down < 10) { MG.roll = 2; MG.turnT = 20; for (const b of X.bodies) if (b.kind === 'kugel') X.respawn(b); }
  else nextTurn();
  share();
}
function nextTurn() {
  MG.roll = 1; MG.pins = 0; MG.turn++; MG.turnT = 25; X.resetPins();
  if (MG.turn >= MG.order.length) { MG.turn = 0; MG.frame++; }
  if (MG.frame > 3) { const best = Object.entries(MG.scores).sort((a, b) => b[1] - a[1])[0]; finish(`${nameOf(best[0])} gewinnt mit ${best[1]} Kegeln!`); }
  share();
}

// Netz
export function onMsg(from, m) {
  if (m.t === 'mg') { const was = MG.id, wasPhase = MG.phase, seq = MG.seq; Object.assign(MG, m.s); if (!m.s.id) { MG.id = null; if (was) leave(); return; } if (!was || seq !== MG.seq) enter(); if (MG.phase === 'end' && wasPhase !== 'end') showEnd(); if (MG.phase === 'play' && wasPhase === 'intro') X.A.fun('ding', 0); return true; }
  if (m.t === 'mgRole') { setRole(m.r); return true; }
  if (m.t === 'mgWish' && X.net.host) { X.toast(`${m.n} möchte ${GAMES[m.k].name} spielen`, 'gold', 'G drücken zum Starten'); return true; }
  if (m.t === 'mgEv' && isHost()) { hostEv(from, m); return true; }
  if (m.t === 'mgOut') { if (m.id === X.net.id) { local.ghost = true; X.toast(m.why, '', 'Du bist jetzt ein Geist und schaust zu.'); X.A.fun('boom', 0); } return true; }
  return false;
}
function hostEv(from, m) {
  if (!MG.id || MG.phase !== 'play') return;
  if (m.k === 'fin' && MG.fin[from] === undefined) { MG.fin[from] = m.time; const place = Object.keys(MG.fin).length; MG.scores[from] = Math.max(0, 4 - place); MG.msg = `${nameOf(from)} ist im Ziel: ${m.time.toFixed(1)} s`; share(); }
  if (MG.id === 'dieb' && m.k === 'act') {
    const r = MG.roles[from], t = m.target; if (MG.dead.includes(from) || MG.dead.includes(t) || !MG.order.includes(t)) return;
    if (r === 'dieb') { kill(t, `Du wurdest vom Stempeldieb abgestempelt!`); }
    else if (r === 'pruefer' && !MG.used) { MG.used = true; if (MG.roles[t] === 'dieb') kill(t, 'Erwischt! Die Prüferin hat dich überführt.'); else { kill(from, 'Falsch geprüft! Das war kein Dieb. Du bist raus.'); } }
  }
}
function kill(id, why) { MG.dead.push(id); MG.msg = `${nameOf(id)} wurde abgestempelt!`; if (id === X.net.id) onMsg('host', { t: 'mgOut', id, why }); else X.toPeer(id, { t: 'mgOut', id, why }); X.A.fun('thud', 0, 4); share(); }

// ---------------- Lokal: Eintreten, Rollen, Steuerung ----------------
function setRole(r) { role = r; const T = { dieb: ['Du bist der STEMPELDIEB', 'Stemple heimlich alle ab: nah hingehen und F drücken. Lass dich nicht erwischen!'], pruefer: ['Du bist die PRÜFERIN', 'Du hast das Lineal: einmal F bei jemandem drücken. Ist es der Dieb, gewinnt ihr. Sonst bist du raus.'], beamtli: ['Du bist ein BEAMTLI', 'Überlebe! Beobachte, wer sich verdächtig benimmt, und sag es der Prüferin.'] }[r]; big(T[0], T[1], r === 'dieb' ? 'red' : r === 'pruefer' ? 'blue' : ''); }
function big(h, p, cls = '') { const el = $('mgBig'); el.className = cls; el.innerHTML = `<h1>${h}</h1><p>${p}</p>`; clearTimeout(big.t); big.t = setTimeout(() => el.classList.add('hidden'), 5200); }
function slotIdx() { return Math.max(0, (MG.order || []).indexOf(X.net.id)); }
function enter() {
  local = { gate: 0, cp: -1, t0: 0, ghost: false, done: false, pen: 0, lastV: 0 };
  if (MG.id !== 'dieb') role = null;
  X.leaveVehicle(); X.dropHeld();
  const i = slotIdx();
  if (MG.id === 'ski') { X.me.place(skiStart.x - 9 + (i % 8) * 2.6, skiStart.y + 0.5, skiStart.z); X.setCam(0, 0.35, 7); wearSkis(true); }
  else if (MG.id === 'parkour') { X.me.place(pkStart.x - 3 + (i % 4) * 2, pkStart.y + 0.3, pkStart.z - 2 + Math.floor(i / 4) * 2); X.setCam(Math.PI, 0.4, 7); }
  else if (MG.id === 'kegeln') { kegelSpectate(); }
  else if (MG.id === 'dieb') { const a = i / Math.max(1, MG.order.length) * 6.28; X.me.place(Math.cos(a) * 9, terrainY(Math.cos(a) * 9, Math.sin(a) * 9) + 0.4, Math.sin(a) * 9); }
  $('mgHud').classList.remove('hidden');
  if (MG.id !== 'dieb') big(`${GAMES[MG.id].icon} ${GAMES[MG.id].name}`, GAMES[MG.id].desc);
}
function kegelSpectate() { const z = X.SPOTS.zones.find(q => q.kind === 'kegel'), [kx, kz] = X.SPOTS.kegelStart; const i = slotIdx(); const s = Math.sin(z.rot), c = Math.cos(z.rot); const lx = 3 + (i % 4) * 0.9, lz = -1 - Math.floor(i / 4); X.me.place(kx + lx * c + lz * s, terrainY(kx, kz) + 0.4, kz - lx * s + lz * c); }
function leave() {
  wearSkis(false); role = null; local = {}; $('mgHud').classList.add('hidden'); $('mgBig').classList.add('hidden');
  const s = X.SPOTS.spawns[slotIdx() % X.SPOTS.spawns.length]; X.me.place(s[0], terrainY(s[0], s[1]) + 0.4, s[1]); X.me.b.root.visible = true;
}
function showEnd() {
  const sc = Object.entries(MG.scores || {}).sort((a, b) => b[1] - a[1]);
  const myRank = sc.findIndex(e => e[0] === X.net.id);
  let pay = 5; if (MG.id === 'dieb') pay = (MG.winner === 'dieb') === (role === 'dieb') ? 30 : 8; else pay = [30, 20, 12][myRank] || 6;
  X.marken(pay, 'Minispiel: ' + GAMES[MG.id].name);
  big('Ende', (MG.msg || '') + (MG.id !== 'dieb' ? '<br><br>' + sc.map(([id, n], k) => `${k + 1}. ${nameOf(id)}: ${MG.id === 'kegeln' ? n + ' Kegel' : MG.fin[id] !== undefined ? MG.fin[id].toFixed(1) + ' s' : 'nicht im Ziel'}`).join('<br>') : ''), 'gold');
}
function wearSkis(on) {
  if (skiGear) { skiGear.removeFromParent(); skiGear = null; }
  if (!on) return; skiGear = new THREE.Group(); for (const s of [-1, 1]) { const k = mesh(B(0.12, 0.05, 1.7), '#C8352B', skiGear, s * 0.16, 0.02, 0.15); k.castShadow = false; } X.me.b.root.add(skiGear);
}

// Bewegung im Minispiel anpassen (vor me.step). Gibt true zurück, wenn die Figur eingefroren ist.
export function steer(dt, wish, ix, iz) {
  if (!MG.id) return false;
  if (MG.phase === 'intro') { wish.x = wish.z = 0; return true; }
  if (MG.phase !== 'play') return false;
  const me = X.me;
  if (MG.id === 'ski' && !local.done) {
    if (!local.t0) local.t0 = performance.now();
    const [g1] = groundAt(me.p.x, me.p.y + 0.5, me.p.z + 0.6, 0.8), [g2] = groundAt(me.p.x, me.p.y + 0.5, me.p.z - 0.6, 0.8);
    const slope = (g1 - g2) / 1.2; // >0: bergab Richtung -z
    local.vz = local.vz || 0; local.vx = local.vx || 0;
    local.vz = local.vz + (me.grounded ? slope * 22 * dt : 0) - (iz < 0 ? 9 * dt : 0) + (iz > 0 && local.vz < 9 && me.grounded ? 7 * dt : 0) - local.vz * 0.04 * dt;
    local.vz = Math.max(0, Math.min(38, local.vz)); local.vx = (local.vx || 0) + (ix * 14 - (local.vx || 0)) * Math.min(1, dt * 4);
    if (Math.abs(ix) > 0) local.vz *= 1 - 0.15 * dt;
    wish.x = local.vx; wish.z = -local.vz;
    me.yaw = Math.atan2(local.vx, -local.vz);
    // Sturz bei harter Kollision
    const sp = Math.hypot(me.v.x, me.v.z); if (local.lastV > 12 && sp < local.lastV * 0.4 && me.down <= 0) { me.stumble(X.hooks); local.vz *= 0.2; X.toast('Autsch!', '', 'Weiterfahren'); }
    local.lastV = sp;
    if (me.down > 0) { local.vz *= 1 - 2 * dt; }
    return false;
  }
  return false;
}
function skiCheck() {
  const me = X.me, g = skiGates[local.gate];
  if (g && me.p.z < g.z) { if (Math.abs(me.p.x - g.x) > g.w) { local.pen += 3; X.toast('Tor verpasst! +3 s', ''); X.A.fun('thud', 0, 1); } else X.A.fun('pop', 0); local.gate++; }
  if (me.p.z < skiFinishZ && !local.done) { local.done = true; const t = (performance.now() - local.t0) / 1000 + local.pen; report(t); }
  if (me.p.y < SEA + 1 && !local.done) { const g2 = skiGates[Math.max(0, local.gate - 1)]; me.place(g2 ? g2.x : skiStart.x, (g2 ? groundAt(g2.x, 200, g2.z + 2, 0)[0] : skiStart.y) + 1, g2 ? g2.z + 2 : skiStart.z); local.vz = 0; local.pen += 2; X.toast('Ins Wasser gefahren! +2 s'); }
}
function pkCheck() {
  const me = X.me; if (!local.t0) local.t0 = performance.now();
  pkChecks.forEach((c, i) => { if (i > local.cp && Math.hypot(me.p.x - c.x, me.p.z - c.z) < 4 && me.p.y > c.y - 1.5) { local.cp = i; X.toast(`Kontrollpunkt ${i + 1}`, 'gold'); X.A.fun('collect', 0); } });
  if (me.p.y < SEA + 1.5 || me.wet) { const c = pkChecks[local.cp] || pkStart; me.place(c.x, c.y + 0.6, c.z); me.v.set(0, 0, 0); X.A.fun('splash', 0, 0.6); }
  if (!local.done && Math.hypot(me.p.x - pkFinish.x, me.p.z - pkFinish.z) < 4.5 && me.p.y > pkFinish.y - 1) { local.done = true; report((performance.now() - local.t0) / 1000); }
}
function report(t) { X.toast(`Im Ziel! ${t.toFixed(1)} s`, 'gold'); X.A.fun('achieve', 0); if (isHost()) hostEv(X.net.id, { k: 'fin', time: t }); else X.toHost({ t: 'mgEv', k: 'fin', time: t }); }

// F: Aktion im Stempeldieb
export function action() {
  if (MG.id !== 'dieb' || MG.phase !== 'play' || local.ghost || !role || role === 'beamtli') return false;
  if (role === 'dieb' && local.cd > 0) { X.toast('Stempel muss trocknen…', '', Math.ceil(local.cd) + ' s'); return true; }
  let best = null, bd = 2.2; for (const id of MG.order) { if (id === X.net.id || MG.dead.includes(id)) continue; const c = X.charById(id); if (!c) continue; const d = c.p.distanceTo(X.me.p); if (d < bd) { bd = d; best = id; } }
  if (!best) { X.toast('Niemand in Reichweite'); return true; }
  if (role === 'dieb') local.cd = 8;
  X.me.b.armS[0].v -= 25; X.A.fun(role === 'dieb' ? 'thud' : 'ding', 0, 3);
  if (isHost()) hostEv(X.net.id, { k: 'act', target: best }); else X.toHost({ t: 'mgEv', k: 'act', target: best });
  return true;
}

// pro Bild
export function tick(dt) {
  if (isHost()) hostTick(dt);
  document.body.classList.toggle('mgOn', !!MG.id);
  if (!MG.id) return;
  if (local.cd > 0) local.cd -= dt;
  if (MG.phase === 'play') {
    if (MG.id === 'ski') skiCheck();
    if (MG.id === 'parkour') pkCheck();
    if (MG.id === 'dieb' && Math.hypot(X.me.p.x, X.me.p.z) > 70) { const d = Math.hypot(X.me.p.x, X.me.p.z); X.me.p.x *= 68 / d; X.me.p.z *= 68 / d; }
    if (MG.id === 'kegeln') { const id = MG.order[MG.turn]; if (id === X.net.id && !local.myTurn) { local.myTurn = true; const [kx, kz] = X.SPOTS.kegelStart; X.me.place(kx, terrainY(kx, kz) + 0.4, kz); X.toast('Du bist dran!', 'gold', 'Kugel aufheben und werfen'); } if (id !== X.net.id && local.myTurn) { local.myTurn = false; kegelSpectate(); } }
  }
  if (local.ghost) X.me.b.root.visible = (performance.now() / 200 | 0) % 2 === 0;
  hud();
}
// Ist ein Spieler für andere unsichtbar (Geist im Stempeldieb)?
export const hidden = id => MG.id === 'dieb' && MG.phase === 'play' && (MG.dead || []).includes(id);
export const blocksVehicles = () => !!MG.id;
// Story ist online aus
function hud() {
  const G = GAMES[MG.id]; if (!G) return;
  const t = Math.max(0, Math.ceil(MG.t));
  $('mgTitle').textContent = `${G.icon} ${G.name} · ${MG.phase === 'intro' ? 'Start in ' + t : MG.phase === 'end' ? 'Ende' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')}`;
  let info = '';
  if (MG.id === 'dieb') info = local.ghost ? '👻 Du bist ein Geist' : role === 'dieb' ? '🔴 Stempeldieb · F = abstempeln' + (local.cd > 0 ? ` (${Math.ceil(local.cd)} s)` : '') : role === 'pruefer' ? (MG.used ? '📏 Lineal benutzt' : '📏 Prüferin · F = prüfen (einmal)') : '🙂 Beamtli · überleben';
  if (MG.id === 'ski') info = local.done ? 'Im Ziel!' : `Tor ${Math.min(local.gate, skiGates.length)}/${skiGates.length}` + (local.pen ? ` · Strafe +${local.pen} s` : '') + (local.t0 ? ` · ${((performance.now() - local.t0) / 1000).toFixed(1)} s` : '');
  if (MG.id === 'parkour') info = local.done ? 'Im Ziel!' : `Kontrollpunkt ${local.cp + 1}/${pkChecks.length}` + (local.t0 ? ` · ${((performance.now() - local.t0) / 1000).toFixed(1)} s` : '');
  if (MG.id === 'kegeln') { const id = MG.order[MG.turn]; info = `Runde ${Math.min(3, MG.frame)}/3 · ${id === X.net.id ? 'DU bist dran' : nameOf(id) + ' ist dran'} · Wurf ${MG.roll}/2`; }
  $('mgInfo').textContent = info + (MG.msg ? ' · ' + MG.msg : '');
  $('mgBoard').innerHTML = MG.id === 'dieb' ? (MG.order || []).map(id => `<span class="${(MG.dead || []).includes(id) ? 'out' : ''}">${nameOf(id)}</span>`).join(' ') : Object.entries(MG.scores || {}).sort((a, b) => b[1] - a[1]).map(([id, n]) => `<span>${nameOf(id)} ${MG.id === 'kegeln' ? n : MG.fin[id] !== undefined ? '✔' : '…'}</span>`).join(' ');
}
