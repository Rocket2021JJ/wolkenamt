// Minispiele: Stempeldieb (Murder Mystery), Skirennen, Hindernislauf (Jump & Run), Kegeln.
// Allein (soweit möglich) oder online. Der Host führt den Ablauf und verschickt den Stand; jeder Spieler
// steuert seine eigene Figur und meldet Ergebnisse ('mgEv').
import * as THREE from 'three';
import { toon, outline } from './toon.js';
import { addBox, groundAt, pushOut, terrainY, SEA } from './solid.js';
import { KINDS } from './props.js';

let X = null;
const $ = id => document.getElementById(id);
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function mesh(geo, col, parent, x, y, z, o = {}) { const m = new THREE.Mesh(geo, toon(col)); m.position.set(x, y, z); if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz; m.castShadow = o.shadow !== false; m.receiveShadow = true; parent.add(m); if (o.ol) outline(m, o.ol); return m; }

export const GAMES = {
  dieb: { name: 'Stempeldieb', icon: '🕵️', min: 3, time: 180, desc: 'Einer ist heimlich der Stempeldieb und stempelt die anderen ab (F). Eine Prüferin hat das Lineal und darf einmal prüfen (F). Findet den Dieb, bevor alle abgestempelt sind!' },
  ski: { name: 'Skirennen', icon: '⛷️', min: 1, time: 150, desc: 'Den Hang hinunter durch die Tore. W anschieben, A/D lenken, S bremsen, Leertaste springen. Verpasstes Tor = 3 Sekunden Strafe.' },
  parkour: { name: 'Hindernislauf', icon: '🏃', min: 1, time: 240, desc: 'Springen, balancieren, Trampoline. Wer ins Wasser fällt, startet am letzten Kontrollpunkt. Wer ist zuerst im Ziel?' },
  golf: { name: 'Minigolf', icon: '⛳', min: 1, time: 1200, desc: '12 Bahnen wie im echten Minigolf-Park: Pyramiden, Röhre, Looping, Vulkan … Maximal 7 Schläge pro Bahn. Maus halten = Kraft, loslassen = schlagen. Gezielt wird mit der Kamera. Wenige Schläge gewinnen.' },
  spleef: { name: 'Bodenbewilligung', icon: '🟫', min: 1, time: 180, desc: 'Jede Platte verschwindet kurz, nachdem man drauf stand. Zwei Stockwerke. Wer zuletzt noch steht, gewinnt.' },
  huegel: { name: 'Amtsinhaber', icon: '👑', min: 2, time: 120, desc: 'Oben auf dem Aussichtsturm sitzt der Amtsinhaber. Wer allein oben steht, sammelt Punkte. Schubsen und Werfen erlaubt!' },
  formular: { name: 'Heisses Formular', icon: '🔥', min: 3, time: 300, desc: 'Ein Formular brennt in der Hand. Weitergeben durch Berühren! Wer es hat, wenn es fertig brennt, ist raus.' },
  huehner: { name: 'Hühnerjagd', icon: '🐔', min: 1, time: 100, desc: 'Die Hühner sind ausgebüxt! Fang sie (Klick) und bring sie ins Gehege beim Bauernhof. Jedes Huhn gibt einen Punkt.' },
  versteck: { name: 'Tarnung beantragt', icon: '🫣', min: 2, time: 210, desc: 'Versteckis mit Tarnung: Wer sich versteckt, kann sich mit T in einen Gartenzwerg, ein Fass, eine Kiste … verwandeln. Der Sucher hat F. Gefundene suchen mit.' },
  kontrolle: { name: 'Billettkontrolle', icon: '🎫', min: 3, time: 150, desc: 'Fangis: Ein Kontrolleur jagt die anderen. Wer erwischt wird, wird selbst Kontrolleur. Wer bis zum Schluss frei bleibt, gewinnt.' },
  kegeln: { name: 'Kegeln', icon: '🎳', min: 1, time: 600, desc: 'Der Reihe nach: Kugel aufheben (Klick), zielen und werfen. 3 Runden, je 2 Würfe. Wer wirft am meisten Kegel um?' },
};

// ---------------- Arenen (weit draussen über dem Meer) ----------------
const SKI = { x: 0, z: 860, top: 110, len: 300, w: 26 };     // Hang läuft Richtung -z
const PK = { x: -860, z: 0 };                                  // Hindernislauf läuft Richtung +z
let skiGates = [], skiStart, skiFinishZ, pkChecks = [], pkFinish, pkStart, built = false;
const GOLF = { x: 860, z: 0 }, SPL = { x: 0, z: -900, n: 14, s: 1.6, ys: [22, 13] };
const HILL = { x: 90, z: -80 }, PEN = { x: -90, z: 58, r: 8.5 }, PLAZA = { x: 0, z: 0, r: 42 };
let holes = [], splTiles = [], splMesh = [], mill = null;
// Minigolf-Park wie in echt: 12 Bahnen (1,25 m breit) nebeneinander, Filz, weisse Banden, typische Hindernisse
const SPEC = []; // Teleport-Zonen (Röhre, Looping)
function buildGolf(scene) {
  const g = new THREE.Group(); scene.add(g); const Y = 5, W = 1.25, felt = '#2F8A45', curbC = '#F3F1EA', red = '#C8352B', blue = '#2F4E8C';
  // Park-Insel mit Rasen, Hecken, Wegen, Kiosk
  mesh(B(64, 1, 84), '#7DB04B', g, GOLF.x + 24, Y - 0.9, GOLF.z + 36); addBox({ x: GOLF.x + 24, z: GOLF.z + 36, rot: 0, hx: 32, hz: 42, y0: Y - 1.4, y1: Y - 0.4 });
  for (let i = 0; i < 30; i++) { const x = GOLF.x - 6 + (i % 2) * 60, z = GOLF.z - 4 + Math.floor(i / 2) * 5.6; mesh(new THREE.IcosahedronGeometry(1.2, 0), '#4F8F4A', g, x, Y - 0.1, z, { ol: 0.02 }); }
  mesh(B(4, 2.6, 3), '#F3F1EA', g, GOLF.x + 24, Y + 0.9, GOLF.z - 3, { ol: 0.03 }); mesh(B(4.4, 0.2, 3.4), red, g, GOLF.x + 24, Y + 2.3, GOLF.z - 3);
  const sign = document.createElement('canvas'); sign.width = 256; sign.height = 64; const c2 = sign.getContext('2d'); c2.fillStyle = red; c2.fillRect(0, 0, 256, 64); c2.fillStyle = '#fff'; c2.font = 'bold 34px sans-serif'; c2.textAlign = 'center'; c2.fillText('MINIGOLF', 128, 44);
  const st = new THREE.CanvasTexture(sign); st.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: st })); sp.position.set(GOLF.x + 24, Y + 2.9, GOLF.z - 1.45); sp.rotation.y = Math.PI; g.add(sp);
  const numTex = n => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); c.fillStyle = '#F2C230'; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill(); c.fillStyle = '#22303A'; c.font = 'bold 36px sans-serif'; c.textAlign = 'center'; c.fillText(n, 32, 45); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
  // Bahn-Baukasten in lokalen Koordinaten (Abschlag bei z=0, Richtung +z)
  const L = (ox, oz) => ({
    base(x, z, w, d, y = 0) { mesh(B(w, 0.3, d), felt, g, ox + x, Y + y - 0.15, oz + z, { shadow: false }); mesh(B(w + 0.02, 0.18, d + 0.02), '#9A9488', g, ox + x, Y + y - 0.39, oz + z, { shadow: false }); addBox({ x: ox + x, z: oz + z, rot: 0, hx: w / 2, hz: d / 2, y0: Y + y - 0.5, y1: Y + y }); },
    curb(x, z, w, d, y = 0, h = 0.13, col = curbC) { mesh(B(w, h, d), col, g, ox + x, Y + y + h / 2, oz + z, { shadow: false }); addBox({ x: ox + x, z: oz + z, rot: 0, hx: w / 2, hz: d / 2, y0: Y + y - 0.4, y1: Y + y + h }); },
    block(x, z, w, d, h, col, rot = 0) { const k = mesh(B(w, h, d), col, g, ox + x, Y + h / 2, oz + z, { ry: rot, ol: 0.015 }); addBox({ x: ox + x, z: oz + z, rot, hx: w / 2, hz: d / 2, y0: Y - 0.4, y1: Y + h }); return k; },
    ramp(x, z, w, d, y0, y1, rot = 0, col = felt) { const len = Math.hypot(d, y1 - y0), a = Math.atan2(y1 - y0, d); const k = new THREE.Mesh(B(w, 0.12, len), toon(col)); k.position.set(ox + x, Y + (y0 + y1) / 2 - 0.06, oz + z); k.rotation.set(0, rot, 0); k.rotateX(-a); g.add(k); addBox({ x: ox + x, z: oz + z, rot, hx: w / 2, hz: d / 2, y0: Y + y0 - 0.1, y1: Y + y1, rise: 1 }); },
    frame(x0, z0, w, d, y = 0, gapFront = false) { this.curb(x0 - w / 2 - 0.05, z0 + d / 2, 0.1, d + 0.2, y); this.curb(x0 + w / 2 + 0.05, z0 + d / 2, 0.1, d + 0.2, y); this.curb(x0, z0 - 0.05, w + 0.2, 0.1, y); if (!gapFront) this.curb(x0, z0 + d + 0.05, w + 0.2, 0.1, y); },
    cup(x, z, y = 0) { mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 18), '#111a20', g, ox + x, Y + y + 0.006, oz + z, { shadow: false }); mesh(new THREE.TorusGeometry(0.2, 0.015, 4, 18), '#C9CED3', g, ox + x, Y + y + 0.01, oz + z, { rx: Math.PI / 2, shadow: false }); return { x: ox + x, z: oz + z, y: Y + y }; },
    tee(x, z, n) { mesh(B(0.5, 0.01, 0.06), curbC, g, ox + x, Y + 0.006, oz + z + 0.25, { shadow: false }); mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), '#22303A', g, ox + x - W / 2 - 0.35, Y + 0.45, oz + z); const p = new THREE.Mesh(new THREE.CircleGeometry(0.22, 18), new THREE.MeshBasicMaterial({ map: numTex(n), side: THREE.DoubleSide })); p.position.set(ox + x - W / 2 - 0.35, Y + 1.0, oz + z); g.add(p); return { x: ox + x, z: oz + z, y: Y + 0.13 }; },
  });
  // Raster: 4 Spalten × 3 Reihen, jede Bahn 1,25 × 12 m
  const pos = i => [GOLF.x + (i % 4) * 14, GOLF.z + Math.floor(i / 4) * 24 + 4];
  const mk = (i, name, par, build) => { const [ox, oz] = pos(i), l = L(ox, oz); const r = build(l); holes.push({ name, par, tee: l.tee(0, 0.6, i + 1), cup: r.cup }); };
  // 1 Gerade
  mk(0, 'Die Gerade', 2, l => { l.base(0, 6, W, 12); l.frame(0, 0, W, 12); return { cup: l.cup(0, 10.6) }; });
  // 2 Pyramiden
  mk(1, 'Pyramiden', 2, l => { l.base(0, 6, W, 12); l.frame(0, 0, W, 12); for (const [x, z] of [[-0.33, 5], [0.33, 5], [0, 6.4]]) { const p = mesh(new THREE.ConeGeometry(0.32, 0.4, 4), red, g, pos(1)[0] + x, Y + 0.2, pos(1)[1] + z, { ry: Math.PI / 4, ol: 0.015 }); addBox({ circle: true, x: pos(1)[0] + x, z: pos(1)[1] + z, r: 0.24, y0: Y - 0.4, y1: Y + 0.4 }); } return { cup: l.cup(0, 10.6) }; });
  // 3 Mittelhügel
  mk(2, 'Mittelhügel', 2, l => { l.base(0, 2.5, W, 5); l.ramp(0, 5.75, W, 1.5, 0, 0.35); l.ramp(0, 7.25, W, 1.5, 0, 0.35, Math.PI); l.base(0, 10, W, 4); l.frame(0, 0, W, 12); return { cup: l.cup(0, 10.8) }; });
  // 4 Seitenhang
  mk(3, 'Seitenhang', 3, l => { l.base(0, 2, W, 4); const [ox, oz] = pos(3); const k = new THREE.Mesh(B(W, 0.12, 4), toon(felt)); k.position.set(ox, Y + 0.12, oz + 6); k.rotation.z = Math.atan2(0.3, W); g.add(k); addBox({ x: ox, z: oz + 6, rot: Math.PI / 2, hx: 2, hz: W / 2, y0: Y - 0.03, y1: Y + 0.27, rise: 1 }); l.base(0, 10, W, 4); l.frame(0, 0, W, 12, 0); l.curb(W / 2 + 0.05, 6, 0.1, 4, 0.27); return { cup: l.cup(0.3, 10.9) }; });
  // 5 Winkel
  mk(4, 'Der Winkel', 3, l => { l.base(0, 4.5, W, 9); l.base(1.9, 8.4, 2.6, W); l.curb(-W / 2 - 0.05, 4.6, 0.1, 9.4); l.curb(W / 2 + 0.05, 3.9, 0.1, 7.8); l.curb(0, -0.05, W + 0.2, 0.1); l.curb(1.3, 9.1, 3.9, 0.1); l.curb(1.9 + 0.65, 7.75, 1.4, 0.1); l.curb(3.25, 8.4, 0.1, 1.45); return { cup: l.cup(2.7, 8.4) }; });
  // 6 Brücke über den Graben
  mk(5, 'Die Brücke', 3, l => { l.base(0, 2.5, W, 5); l.ramp(0, 5.6, 0.5, 1.2, 0, 0.3); l.base(0, 6.7, 0.5, 1, 0.3); l.ramp(0, 7.8, 0.5, 1.2, 0, 0.3, Math.PI); l.base(0, 10.4, W, 3.2); mesh(B(W, 0.05, 3.4), '#4DB6E0', g, pos(5)[0], Y - 0.45, pos(5)[1] + 6.7, { shadow: false }); l.frame(0, 0, W, 12, 0); return { cup: l.cup(0, 11) }; });
  // 7 Röhre: Ball rollt in die Röhre und kommt hinter der Mauer heraus
  mk(6, 'Die Röhre', 2, l => { l.base(0, 6, W, 12); l.frame(0, 0, W, 12); l.block(0, 6, W, 0.3, 0.5, blue); const [ox, oz] = pos(6); const t = mesh(new THREE.CylinderGeometry(0.2, 0.2, 2.4, 12, 1, true), '#C9CED3', g, ox, Y + 0.2, oz + 6, { rx: Math.PI / 2 }); t.material = toon('#C9CED3', { side: THREE.DoubleSide }); SPEC.push({ kind: 'tube', x: ox, z: oz + 4.65, r: 0.35, out: [ox, oz + 7.4], minV: 1.2 }); l.block(-0.45, 4.7, 0.35, 0.3, 0.3, curbC); l.block(0.45, 4.7, 0.35, 0.3, 0.3, curbC); return { cup: l.cup(0, 10.6) }; });
  // 8 Vulkan
  mk(7, 'Vulkan', 3, l => { l.base(0, 4, W, 8); l.ramp(0, 9, W, 2, 0, 0.45); l.base(0, 10.9, W, 1.8, 0.45); const [ox, oz] = pos(7); mesh(new THREE.CylinderGeometry(0.5, 0.75, 0.45, 14), '#8B5A35', g, ox, Y + 0.22, oz + 10.9, { shadow: false }); l.frame(0, 0, W, 8, 0, true); l.curb(-W / 2 - 0.05, 10, 0.1, 3.8, 0.45); l.curb(W / 2 + 0.05, 10, 0.1, 3.8, 0.45); l.curb(0, 11.85, W + 0.2, 0.1, 0.45); return { cup: l.cup(0, 11, 0.45) }; });
  // 9 Netz (Mauer mit kleinen Toren)
  mk(8, 'Das Netz', 3, l => { l.base(0, 6, W, 12); l.frame(0, 0, W, 12); for (const x of [-0.45, 0, 0.45]) l.block(x, 6, 0.22, 0.15, 0.4, red); return { cup: l.cup(0.2, 10.6) }; });
  // 10 Blitz (Zickzack)
  mk(9, 'Blitz', 3, l => { l.base(0, 6, 3.2, 12); l.frame(0, 0, 3.2, 12); l.block(-0.55, 4, 2.1, 0.2, 0.3, blue); l.block(0.55, 7.5, 2.1, 0.2, 0.3, blue); return { cup: l.cup(-0.9, 10.6) }; });
  // 11 Looping
  mk(10, 'Looping', 2, l => { l.base(0, 6, W, 12); l.frame(0, 0, W, 12); const [ox, oz] = pos(10); const loop = mesh(new THREE.TorusGeometry(0.75, 0.08, 6, 24), '#C9CED3', g, ox, Y + 0.75, oz + 5.5, { ry: Math.PI / 2 }); SPEC.push({ kind: 'loop', x: ox, z: oz + 5.2, r: 0.5, out: [ox, oz + 5.9], minV: 4.2 }); l.block(-0.5, 5.5, 0.25, 0.4, 0.5, curbC); l.block(0.5, 5.5, 0.25, 0.4, 0.5, curbC); return { cup: l.cup(0, 10.6) }; });
  // 12 Stempelmühle
  mk(11, 'Stempelmühle', 3, l => { l.base(0, 6, 2, 12); l.frame(0, 0, 2, 12); const [ox, oz] = pos(11); mill = new THREE.Group(); mill.position.set(ox, Y + 0.25, oz + 6.5); g.add(mill); mesh(B(2.2, 0.3, 0.2), red, mill, 0, 0, 0, { ol: 0.015 }); mesh(B(0.5, 1.6, 0.5), '#F3F1EA', g, ox, Y + 0.8, oz + 6.9, { ol: 0.02 }); mesh(new THREE.ConeGeometry(0.5, 0.6, 4), red, g, ox, Y + 1.9, oz + 6.9, { ry: Math.PI / 4 }); return { cup: l.cup(0, 10.6) }; });
}
function buildSpleef(scene) {
  const { n, s } = SPL, geo = new THREE.BoxGeometry(s * 0.96, 0.4, s * 0.96);
  SPL.ys.forEach((y, L) => {
    const im = new THREE.InstancedMesh(geo, toon(L ? '#E8D39A' : '#9CC25A'), n * n); im.receiveShadow = true; im.castShadow = true; scene.add(im); splMesh.push(im);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = SPL.x + (i - n / 2 + 0.5) * s, z = SPL.z + (j - n / 2 + 0.5) * s, k = L * n * n + i * n + j;
      m4.makeTranslation(x, y - 0.2, z); im.setMatrixAt(i * n + j, m4);
      splTiles[k] = addBox({ x, z, rot: 0, hx: s / 2, hz: s / 2, y0: y - 0.4, y1: y }); splTiles[k].tile = k; splTiles[k].T = 0;
    }
  });
  // Zuschauertribüne
  const g = new THREE.Group(); scene.add(g); mesh(B(8, 0.5, 6), '#C99A3B', g, SPL.x, 29.75, SPL.z - n * s / 2 - 6); addBox({ x: SPL.x, z: SPL.z - n * s / 2 - 6, rot: 0, hx: 4, hz: 3, y0: 29.5, y1: 30 });
  SPL.view = { x: SPL.x, y: 30.3, z: SPL.z - n * s / 2 - 6 };
}
function setTile(k, on) { const o = splTiles[k]; if (!o) return; o.off = !on; o.T = 0; const L = k >= SPL.n * SPL.n ? 1 : 0, idx = k - L * SPL.n * SPL.n, im = splMesh[L], m4 = new THREE.Matrix4(); const i = Math.floor(idx / SPL.n), j = idx % SPL.n; const x = SPL.x + (i - SPL.n / 2 + 0.5) * SPL.s, z = SPL.z + (j - SPL.n / 2 + 0.5) * SPL.s; m4.makeTranslation(x, on ? SPL.ys[L] - 0.2 : -50, z); im.setMatrixAt(idx, m4); im.instanceMatrix.needsUpdate = true; }
function resetTiles() { for (let k = 0; k < splTiles.length; k++) setTile(k, true); }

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
  X = ctx; window.__mg = { MG, get local() { return local; }, jump(k) { local.hole = k; placeBall(); } };
  if (!built) { buildSki(X.scene); buildParkour(X.scene); buildGolf(X.scene); buildSpleef(X.scene); built = true; }
  const box = document.createElement('div'); box.id = 'mgHud'; box.className = 'hidden'; box.innerHTML = '<div id="mgTitle"></div><div id="mgInfo"></div><div id="mgBoard"></div>'; $('hud').appendChild(box);
  const p = document.createElement('div'); p.id = 'mgPanel'; p.className = 'hidden'; document.body.appendChild(p);
  const big = document.createElement('div'); big.id = 'mgBig'; big.className = 'hidden'; document.body.appendChild(big);
}
const ids = () => X.net.on ? X.net.players.map(p => p.id) : [X.net.id];
const nameOf = id => (X.net.players.find(p => p.id === id) || {}).name || (id === X.net.id ? X.me.name || 'Du' : '?');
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
  if (k === 'formular') { MG.alive = order.slice(); MG.holder = order[(Math.random() * order.length) | 0]; MG.burn = 15 + Math.random() * 10; }
  if (k === 'huehner') { MG.homes = []; for (const b of X.bodies) if (b.kind === 'huhn' && Math.hypot(b.p.x + 70, b.p.z - 40) < 80) { MG.homes.push([b.id, b.home.x, b.home.z]); const a = Math.random() * 6.28, r = 15 + Math.random() * 30; b.p.set(-60 + Math.cos(a) * r, 0, 35 + Math.sin(a) * r); b.p.y = terrainY(b.p.x, b.p.z) + 0.5; b.home.set(b.p.x, b.p.y, b.p.z); b.lastBy = null; b.v.set(0, 0, 0); } }
  if (k === 'spleef') resetTiles();
  if (k === 'versteck' || k === 'kontrolle') { const sh = order.slice().sort(() => Math.random() - 0.5); MG.hunt = [sh[0]]; MG.disg = {}; }
  const roles = MG.roles; delete MG.roles; share(); MG.roles = roles;
  enter();
}
function finish(msg) {
  if (!MG.id) return;
  if (MG.id === 'huehner' && MG.homes) for (const [id, x, z] of MG.homes) { const b = X.bodies.find(q => q.id === id); if (b) b.home.set(x, terrainY(x, z) + 0.5, z); }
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
    if (MG.id === 'golf' && (MG.order.every(id => MG.fin[id] !== undefined || !ids().includes(id)) || MG.t <= 0)) finish('Alle Löcher gespielt');
    if (MG.id === 'spleef') { const alive = MG.order.filter(id => !MG.dead.includes(id) && ids().includes(id)); if ((MG.order.length > 1 && alive.length <= 1) || alive.length === 0 || MG.t <= 0) { for (const id of alive) MG.scores[id] = (MG.scores[id] || 0) + 5; finish(alive.length === 1 ? `${nameOf(alive[0])} steht als Letzte(r)!` : 'Alle sind gefallen'); } }
    if (MG.id === 'huegel') { MG.acc = (MG.acc || 0) + dt; if (MG.acc >= 0.5) { MG.acc = 0; const on = MG.order.filter(id => { const c = X.charById(id); if (!c) return false; const p = c.tgt || c.p; return Math.hypot(p.x - HILL.x, p.z - HILL.z) < 2.3 && p.y > terrainY(HILL.x, HILL.z) + 6; }); MG.king = on.length === 1 ? on[0] : null; if (MG.king) MG.scores[MG.king] = (MG.scores[MG.king] || 0) + 0.5; } if (MG.t <= 0) { const best = Object.entries(MG.scores).sort((a, b) => b[1] - a[1])[0]; finish(`${nameOf(best[0])} ist Amtsinhaber mit ${Math.round(best[1])} Sekunden!`); } }
    if (MG.id === 'formular') formTick(dt);
    if (MG.id === 'versteck' || MG.id === 'kontrolle') huntTick(dt);
    if (MG.id === 'huehner') { for (const b of X.bodies) if (b.kind === 'huhn' && !b.held && b.lastBy && Math.hypot(b.p.x - PEN.x, b.p.z - PEN.z) < PEN.r) { if (MG.scores[b.lastBy] !== undefined) { MG.scores[b.lastBy]++; MG.msg = `${nameOf(b.lastBy)} hat ein Huhn eingefangen!`; X.A.fun('hen', 0); share(); } const a = Math.random() * 6.28, r = 20 + Math.random() * 30; b.p.set(-60 + Math.cos(a) * r, 0, 35 + Math.sin(a) * r); b.p.y = terrainY(b.p.x, b.p.z) + 0.5; b.home.copy(b.p); b.lastBy = null; b.v.set(0, 0, 0); } if (MG.t <= 0) { const best = Object.entries(MG.scores).sort((a, b) => b[1] - a[1])[0]; finish(`${nameOf(best[0])} fängt ${best[1]} Hühner!`); } }
    if ((MG.sync = (MG.sync || 0) - dt) < 0) { MG.sync = 1; share(); }
  } else if (MG.phase === 'end' && MG.t <= 0) { MG.id = null; MG.phase = null; share(); leave(); }
}
// Versteckis und Billettkontrolle
function huntTick(dt) {
  const free = MG.order.filter(id => !MG.hunt.includes(id) && ids().includes(id));
  if (MG.id === 'kontrolle') { // Berührung genügt
    for (const h of MG.hunt) { const a = X.charById(h); if (!a) continue; const pa = a.tgt || a.p; for (const id of free) { const c = X.charById(id); if (!c) continue; const pb = c.tgt || c.p; if (Math.hypot(pa.x - pb.x, pa.z - pb.z) < 1.2 && Math.abs(pa.y - pb.y) < 1.6) { catchOne(h, id); return; } } }
  }
  for (const id of free) MG.scores[id] = (MG.scores[id] || 0) + dt / 10;
  if (!free.length) finish(MG.id === 'kontrolle' ? 'Alle kontrolliert! Die Kontrolleure gewinnen.' : 'Alle gefunden! Die Sucher gewinnen.');
  else if (MG.t <= 0) { for (const id of free) MG.scores[id] += 5; finish(`Zeit um! Nicht erwischt: ${free.map(nameOf).join(', ')}`); }
}
function catchOne(by, id) { MG.hunt.push(id); delete MG.disg[id]; MG.scores[by] = (MG.scores[by] || 0) + 2; MG.msg = `${nameOf(by)} hat ${nameOf(id)} ${MG.id === 'kontrolle' ? 'kontrolliert' : 'gefunden'}!`; X.A.fun(MG.id === 'kontrolle' ? 'horn' : 'ding', 0); share(); }
// Heisses Formular
function formTick(dt) {
  MG.burn -= dt; MG.passCd = Math.max(0, (MG.passCd || 0) - dt);
  const h = X.charById(MG.holder);
  if (h && MG.passCd <= 0) for (const id of MG.alive) { if (id === MG.holder) continue; const c = X.charById(id); if (!c) continue; const a = h.tgt || h.p, b = c.tgt || c.p; if (Math.hypot(a.x - b.x, a.z - b.z) < 1.3 && Math.abs(a.y - b.y) < 1.5) { MG.last = MG.holder; MG.holder = id; MG.passCd = 1.2; MG.msg = `${nameOf(id)} hat das Formular!`; X.A.fun('pop', 0); share(); break; } }
  if (MG.burn <= 0 || !ids().includes(MG.holder)) {
    const out = MG.holder; MG.alive = MG.alive.filter(id => id !== out && ids().includes(id)); MG.dead.push(out); MG.msg = `${nameOf(out)} ist verbrannt!`;
    if (out === X.net.id) onMsg('host', { t: 'mgOut', id: out, why: 'Das Formular ist in deiner Hand verbrannt!' }); else X.toPeer(out, { t: 'mgOut', id: out, why: 'Das Formular ist in deiner Hand verbrannt!' });
    for (const id of MG.alive) MG.scores[id] = (MG.scores[id] || 0) + 1;
    if (MG.alive.length <= 1) { finish(MG.alive[0] ? `${nameOf(MG.alive[0])} überlebt das Heisse Formular!` : 'Alle verbrannt!'); return; }
    MG.holder = MG.alive[(Math.random() * MG.alive.length) | 0]; MG.burn = 12 + Math.random() * 10; MG.passCd = 2; share();
  }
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
  if (m.t === 'mgB') { ghostBall(m.id, m.p); return true; }
  if (m.t === 'mgT') { setTile(m.i, false); return true; }
  if (m.t === 'mgWish' && X.net.host) { X.toast(`${m.n} möchte ${GAMES[m.k].name} spielen`, 'gold', 'G drücken zum Starten'); return true; }
  if (m.t === 'mgEv' && isHost()) { hostEv(from, m); return true; }
  if (m.t === 'mgOut') { if (m.id === X.net.id) { local.ghost = true; X.toast(m.why, '', 'Du bist jetzt ein Geist und schaust zu.'); X.A.fun('boom', 0); } return true; }
  return false;
}
function hostEv(from, m) {
  if (!MG.id || MG.phase !== 'play') return;
  if (m.k === 'disg' && MG.id === 'versteck' && !MG.hunt.includes(from)) { if (m.kind) MG.disg[from] = m.kind; else delete MG.disg[from]; share(); return; }
  if (m.k === 'seek' && MG.id === 'versteck' && MG.hunt.includes(from) && !MG.hunt.includes(m.target) && MG.t < GAMES.versteck.time - 30) { catchOne(from, m.target); return; }
  if (m.k === 'ball') { if (X.net.on) X.bcast({ t: 'mgB', id: from, p: m.p }); return; }
  if (m.k === 'golf') { MG.scores[from] = m.strokes; if (m.done && MG.fin[from] === undefined) { MG.fin[from] = m.strokes; MG.msg = `${nameOf(from)} ist fertig: ${m.strokes} Schläge`; } share(); return; }
  if (m.k === 'tile') { if (splTiles[m.i] && !splTiles[m.i].off) { setTile(m.i, false); X.bcast({ t: 'mgT', i: m.i }); } return; }
  if (m.k === 'fell' && MG.id === 'spleef' && !MG.dead.includes(from)) { MG.dead.push(from); MG.scores[from] = MG.order.length - MG.dead.length; MG.msg = `${nameOf(from)} ist gefallen!`; share(); return; }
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
  else if (MG.id === 'golf') { local.hole = 0; local.strokes = 0; local.total = 0; local.ball = new THREE.Vector3(); local.bv = new THREE.Vector3(); placeBall(); ballMesh(true); }
  else if (MG.id === 'spleef') { if (MG.phase === 'intro') resetTiles(); const a = i / Math.max(1, MG.order.length) * 6.28; X.me.place(SPL.x + Math.cos(a) * 6, SPL.ys[0] + 0.5, SPL.z + Math.sin(a) * 6); }
  else if (MG.id === 'huegel') { const a = i / Math.max(1, MG.order.length) * 6.28; const x = HILL.x + Math.cos(a) * 14, z = HILL.z + Math.sin(a) * 14; X.me.place(x, terrainY(x, z) + 0.5, z); }
  else if (MG.id === 'formular') { const a = i / Math.max(1, MG.order.length) * 6.28; X.me.place(Math.cos(a) * 12, terrainY(Math.cos(a) * 12, Math.sin(a) * 12) + 0.5, Math.sin(a) * 12); }
  else if (MG.id === 'versteck' || MG.id === 'kontrolle') { const a = i / Math.max(1, MG.order.length) * 6.28; X.me.place(Math.cos(a) * 6, terrainY(Math.cos(a) * 6, Math.sin(a) * 6) + 0.5, Math.sin(a) * 6); }
  else if (MG.id === 'huehner') { const x = -62 + (i % 4) * 2, z = 30 + Math.floor(i / 4) * 2; X.me.place(x, terrainY(x, z) + 0.5, z); }
  else if (MG.id === 'dieb') { const a = i / Math.max(1, MG.order.length) * 6.28; X.me.place(Math.cos(a) * 9, terrainY(Math.cos(a) * 9, Math.sin(a) * 9) + 0.4, Math.sin(a) * 9); }
  $('mgHud').classList.remove('hidden');
  if (MG.id !== 'dieb') big(`${GAMES[MG.id].icon} ${GAMES[MG.id].name}`, GAMES[MG.id].desc);
}
function kegelSpectate() { const z = X.SPOTS.zones.find(q => q.kind === 'kegel'), [kx, kz] = X.SPOTS.kegelStart; const i = slotIdx(); const s = Math.sin(z.rot), c = Math.cos(z.rot); const lx = 3 + (i % 4) * 0.9, lz = -1 - Math.floor(i / 4); X.me.place(kx + lx * c + lz * s, terrainY(kx, kz) + 0.4, kz - lx * s + lz * c); }
function leave() {
  clearHunt();
  wearSkis(false); ballMesh(false); for (const b of ghostBalls.values()) b.removeFromParent(); ghostBalls.clear(); if (flame) flame.visible = false; role = null; local = {}; $('mgHud').classList.add('hidden'); $('mgBig').classList.add('hidden');
  const s = X.SPOTS.spawns[slotIdx() % X.SPOTS.spawns.length]; X.me.place(s[0], terrainY(s[0], s[1]) + 0.4, s[1]); X.me.b.root.visible = true;
}
function showEnd() {
  const sc = Object.entries(MG.scores || {}).sort((a, b) => MG.id === 'golf' ? a[1] - b[1] : b[1] - a[1]);
  const myRank = sc.findIndex(e => e[0] === X.net.id);
  let pay = 5; if (MG.id === 'dieb') pay = (MG.winner === 'dieb') === (role === 'dieb') ? 30 : 8; else pay = [30, 20, 12][myRank] || 6;
  X.marken(pay, 'Minispiel: ' + GAMES[MG.id].name);
  big('Ende', (MG.msg || '') + (MG.id !== 'dieb' ? '<br><br>' + sc.map(([id, n], k) => `${k + 1}. ${nameOf(id)}: ${MG.id === 'golf' ? n + ' Schläge' : MG.id === 'huegel' ? Math.round(n) + ' s' : MG.id === 'huehner' ? n + ' Hühner' : MG.id === 'versteck' || MG.id === 'kontrolle' ? Math.round(n) + ' Punkte' : MG.id === 'spleef' || MG.id === 'formular' ? n + ' Punkte' : MG.id === 'kegeln' ? n + ' Kegel' : MG.fin[id] !== undefined ? MG.fin[id].toFixed(1) + ' s' : 'nicht im Ziel'}`).join('<br>') : ''), 'gold');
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
  if (MG.id === 'golf' && !local.done) { wish.x = wish.z = 0; return true; }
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

// T: Tarnung wechseln
const DISG = ['zwerg', 'kiste', 'fass', 'heu', 'pylon', 'melone', 'ball'];
export function disguise() {
  if (MG.id !== 'versteck' || MG.phase !== 'play' || (MG.hunt || []).includes(X.net.id)) return false;
  const cur = (MG.disg || {})[X.net.id], i = cur ? DISG.indexOf(cur) + 1 : 0, kind = i >= DISG.length ? null : DISG[i];
  MG.disg = MG.disg || {}; if (kind) MG.disg[X.net.id] = kind; else delete MG.disg[X.net.id];
  X.A.fun('pop', 0); X.toast(kind ? 'Getarnt als ' + ({ zwerg: 'Gartenzwerg', kiste: 'Kiste', fass: 'Fass', heu: 'Heuballen', pylon: 'Pylon', melone: 'Melone', ball: 'Ball' })[kind] : 'Tarnung aus', '', 'T wechselt die Tarnung');
  if (isHost()) hostEv(X.net.id, { k: 'disg', kind }); else X.toHost({ t: 'mgEv', k: 'disg', kind }); return true;
}
// Requisiten-Tarnungen und Markierungen zeichnen
const disgMesh = new Map(), marks = new Map();
function drawHunt() {
  const want = new Set();
  for (const id of MG.order || []) {
    const c = X.charById(id); if (!c) continue;
    const k = (MG.disg || {})[id];
    if (k && MG.phase === 'play') { want.add(id); let e = disgMesh.get(id); if (!e || e.kind !== k) { if (e) e.g.removeFromParent(); const g = new THREE.Group(); KINDS[k].make(g); X.scene.add(g); e = { g, kind: k }; disgMesh.set(id, e); } e.g.position.set(c.p.x, c.p.y + KINDS[k].r, c.p.z); e.g.rotation.y = c.yaw; }
    const hunter = (MG.hunt || []).includes(id) && MG.phase === 'play';
    let mk = marks.get(id); if (hunter && !mk) { mk = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.05), toon(MG.id === 'kontrolle' ? '#C8352B' : '#2F4E8C', { emissive: MG.id === 'kontrolle' ? '#C8352B' : '#2F4E8C', emissiveIntensity: 0.4 })); mk.add(b); X.scene.add(mk); marks.set(id, mk); }
    if (mk) { mk.visible = hunter; mk.position.set(c.p.x, c.p.y + 2.7, c.p.z); mk.rotation.y += 0.04; }
  }
  for (const [id, e] of disgMesh) if (!want.has(id)) { e.g.removeFromParent(); disgMesh.delete(id); }
  X.me.b.root.visible = !(MG.disg || {})[X.net.id] || MG.phase !== 'play';
  // Sucher sieht in den ersten 30 Sekunden nichts
  const blind = MG.id === 'versteck' && MG.phase === 'play' && (MG.hunt || [])[0] === X.net.id && MG.t > GAMES.versteck.time - 30;
  let bl = document.getElementById('mgBlind'); if (!bl) { bl = document.createElement('div'); bl.id = 'mgBlind'; document.body.appendChild(bl); }
  bl.style.display = blind ? 'grid' : 'none'; if (blind) bl.textContent = `Augen zu! Die anderen verstecken sich … ${Math.ceil(MG.t - (GAMES.versteck.time - 30))}`;
  if (MG.id && Math.hypot(X.me.p.x, X.me.p.z) > 70) { const d = Math.hypot(X.me.p.x, X.me.p.z); X.me.p.x *= 68 / d; X.me.p.z *= 68 / d; }
}
function clearHunt() { for (const e of disgMesh.values()) e.g.removeFromParent(); disgMesh.clear(); for (const m of marks.values()) m.removeFromParent(); marks.clear(); const bl = document.getElementById('mgBlind'); if (bl) bl.style.display = 'none'; }
// F: Aktion im Stempeldieb
export function action() {
  if (MG.id === 'versteck' && MG.phase === 'play' && (MG.hunt || []).includes(X.net.id)) {
    if (MG.t > GAMES.versteck.time - 30) { X.toast('Noch nicht! Augen zu …'); return true; }
    let best = null, bd = 2.2; for (const id of MG.order) { if ((MG.hunt || []).includes(id)) continue; const c = X.charById(id); if (!c) continue; const d = c.p.distanceTo(X.me.p); if (d < bd) { bd = d; best = id; } }
    if (!best) { X.toast('Hier ist niemand … oder?'); return true; }
    X.me.b.armS[0].v -= 25; if (isHost()) hostEv(X.net.id, { k: 'seek', target: best }); else X.toHost({ t: 'mgEv', k: 'seek', target: best }); return true;
  }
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
    if (MG.id === 'golf') golfStep(dt);
    if (MG.id === 'spleef') spleefStep(dt);
    if (MG.id === 'formular') formStep();
    if (MG.id === 'versteck' || MG.id === 'kontrolle') drawHunt();
    if (MG.id === 'versteck' && (MG.hunt || [])[0] === X.net.id && MG.t > GAMES.versteck.time - 30) { X.me.v.x = X.me.v.z = 0; }
    if ((MG.id === 'huegel' || MG.id === 'huehner') && local.ghost) local.ghost = false;
    if (MG.id === 'dieb' && Math.hypot(X.me.p.x, X.me.p.z) > 70) { const d = Math.hypot(X.me.p.x, X.me.p.z); X.me.p.x *= 68 / d; X.me.p.z *= 68 / d; }
    if (MG.id === 'kegeln') { const id = MG.order[MG.turn]; if (id === X.net.id && !local.myTurn) { local.myTurn = true; const [kx, kz] = X.SPOTS.kegelStart; X.me.place(kx, terrainY(kx, kz) + 0.4, kz); X.toast('Du bist dran!', 'gold', 'Kugel aufheben und werfen'); } if (id !== X.net.id && local.myTurn) { local.myTurn = false; kegelSpectate(); } }
  }
  if (local.ghost) X.me.b.root.visible = (performance.now() / 200 | 0) % 2 === 0;
  hud();
}
// Ist ein Spieler für andere unsichtbar (Geist im Stempeldieb)?
export const hidden = id => ((MG.id === 'dieb' || MG.id === 'formular') && MG.phase === 'play' && (MG.dead || []).includes(id)) || (MG.id === 'versteck' && MG.phase === 'play' && !!(MG.disg || {})[id]);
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
  if (MG.id === 'golf') info = local.done ? `Fertig: ${local.total} Schläge` + (local.card ? ' · ' + local.card.join('-') : '') : `Bahn ${local.hole + 1}/${holes.length}: ${holes[local.hole] ? holes[local.hole].name : ''} · Par ${holes[local.hole] ? holes[local.hole].par : ''} · Schläge ${local.strokes} · gesamt ${local.total}` + (charging ? ` · Kraft ${Math.round(charge * 100)} %` : '');
  if (MG.id === 'spleef') info = local.out ? 'Du bist raus' : 'Nicht stehen bleiben!';
  if (MG.id === 'huegel') info = MG.king ? `👑 ${nameOf(MG.king)} ist oben` : 'Niemand allein oben';
  if (MG.id === 'formular') info = local.ghost ? '👻 Du bist raus' : MG.holder === X.net.id ? `🔥 DU hast das Formular! Gib es weiter (berühren) · ${Math.max(0, MG.burn || 0).toFixed(0)} s` : `🔥 ${nameOf(MG.holder)} hat das Formular`;
  if (MG.id === 'huehner') info = 'Hühner ins Gehege beim Bauernhof bringen';
  if (MG.id === 'versteck') { const me2 = (MG.hunt || []).includes(X.net.id); info = me2 ? (MG.t > GAMES.versteck.time - 30 ? 'Du suchst gleich · Augen zu' : '🔍 Du suchst · F = gefunden!') : '🫣 Versteck dich · T = Tarnung wechseln'; }
  if (MG.id === 'kontrolle') info = (MG.hunt || []).includes(X.net.id) ? '🎫 Du kontrollierst · berühre die anderen!' : '🏃 Lauf vor den Kontrolleuren weg!';
  if (MG.id === 'kegeln') { const id = MG.order[MG.turn]; info = `Runde ${Math.min(3, MG.frame)}/3 · ${id === X.net.id ? 'DU bist dran' : nameOf(id) + ' ist dran'} · Wurf ${MG.roll}/2`; }
  $('mgInfo').textContent = info + (MG.msg ? ' · ' + MG.msg : '');
  $('mgBoard').innerHTML = MG.id === 'dieb' ? (MG.order || []).map(id => `<span class="${(MG.dead || []).includes(id) ? 'out' : ''}">${nameOf(id)}</span>`).join(' ') : Object.entries(MG.scores || {}).sort((a, b) => MG.id === 'golf' ? a[1] - b[1] : b[1] - a[1]).map(([id, n]) => `<span class="${(MG.dead || []).includes(id) ? 'out' : ''}">${nameOf(id)} ${MG.id === 'kegeln' || MG.id === 'golf' || MG.id === 'huehner' || MG.id === 'spleef' || MG.id === 'formular' ? n : MG.id === 'versteck' || MG.id === 'kontrolle' ? ((MG.hunt || []).includes(id) ? '🔍' : '🫣') + Math.round(n) : MG.id === 'huegel' ? Math.round(n) + ' s' : MG.fin[id] !== undefined ? '✔' : '…'}</span>`).join(' ');
}

// ---------------- Amtsgolf (lokal) ----------------
let myBall = null, aimLine = null, charge = 0, charging = false;
const ghostBalls = new Map();
const BALLCOL = ['#F3F1EA', '#F2C230', '#5E86A8', '#E58FA8', '#4F8F4A', '#E07B39', '#8C6BB0', '#3FA7A0'];
function ballMesh(on) {
  if (!myBall) { myBall = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), toon('#F3F1EA')); myBall.castShadow = true; outline(myBall, 0.015); X.scene.add(myBall); aimLine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 1), new THREE.MeshBasicMaterial({ color: '#C8352B' })); X.scene.add(aimLine); }
  myBall.visible = on; aimLine.visible = false;
}
function ghostBall(id, p) { if (id === X.net.id || MG.id !== 'golf') return; let b = ghostBalls.get(id); if (!b) { const i = (MG.order || []).indexOf(id); b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 6), toon(BALLCOL[(i + 1) % 8], { transparent: true, opacity: 0.6 })); X.scene.add(b); ghostBalls.set(id, b); } b.position.set(p[0], p[1], p[2]); }
function placeBall() { const h = holes[local.hole]; if (!h) return; local.ball.set(h.tee.x, h.tee.y, h.tee.z); local.bv.set(0, 0, 0); local.last = local.ball.clone(); local.strokes = 0; X.me.place(h.tee.x, h.tee.y + 0.2, h.tee.z - 0.8); X.setCam(Math.PI, 0.45, 5); }
const golfStill = () => local.bv && local.bv.length() < 0.06;
function golfStep(dt) {
  const b = local.ball, v = local.bv, h = holes[local.hole]; if (!h || local.done) return;
  // Stempelmühle dreht
  if (mill) mill.rotation.y = performance.now() / 1000 * 1.3;
  for (let k = 0; k < 3; k++) {
    const d = dt / 3; v.y -= 18 * d; b.addScaledVector(v, d);
    const [gy] = groundAt(b.x, b.y - 0.12 + 0.2, b.z, 0.25);
    if (b.y - 0.12 <= gy) { b.y = gy + 0.12; if (v.y < -2) v.y = -v.y * 0.3; else v.y = 0;
      const e = 0.3, sx = groundAt(b.x + e, b.y, b.z, 0.4)[0] - groundAt(b.x - e, b.y, b.z, 0.4)[0], sz = groundAt(b.x, b.y, b.z + e, 0.4)[0] - groundAt(b.x, b.y, b.z - e, 0.4)[0];
      v.x -= sx / (2 * e) * 14 * d; v.z -= sz / (2 * e) * 14 * d;
      const sp = Math.hypot(v.x, v.z); if (sp > 0) { const f = Math.max(0, sp - 1.6 * d) / sp; v.x *= f; v.z *= f; } }
    const p = { x: b.x, y: b.y, z: b.z }, hit = pushOut(p, 0.12, b.y - 0.12, 0.05);
    if (hit) { b.x = p.x; b.z = p.z; const vn = v.x * hit.nx + v.z * hit.nz; if (vn < 0) { v.x -= 1.75 * vn * hit.nx; v.z -= 1.75 * vn * hit.nz; if (vn < -1.5) X.A.fun('wood', 0, 1); } }
    // Röhre und Looping
    for (const S of SPEC) { if (Math.hypot(b.x - S.x, b.z - S.z) < S.r && v.z > 0) { const sp = Math.hypot(v.x, v.z); if (sp >= S.minV) { b.x = S.out[0]; b.z = S.out[1]; v.x = 0; v.z = sp * (S.kind === 'loop' ? 0.75 : 0.85); X.A.fun(S.kind === 'loop' ? 'whee' : 'pop', 0); } else { v.z = -Math.abs(v.z) * 0.6; v.x *= 0.6; } } }
    // Mühlenbalken
    if (mill && Math.abs(b.z - mill.position.z) < 3 && Math.abs(b.x - mill.position.x) < 3) { const a = mill.rotation.y, ux = Math.cos(a), uz = -Math.sin(a), rx = b.x - mill.position.x, rz = b.z - mill.position.z, along = rx * ux + rz * uz, perp = rx * -uz + rz * ux; if (Math.abs(along) < 1.1 && Math.abs(perp) < 0.22) { const s = Math.sign(perp) || 1; b.x += -uz * s * (0.23 - Math.abs(perp)); b.z += ux * s * (0.23 - Math.abs(perp)); v.x = -uz * s * 4 + along * 0.5 * -uz; v.z = ux * s * 4; X.A.fun('thud', 0, 1); } }
  }
  if (Math.hypot(b.x - h.cup.x, b.z - h.cup.z) < 0.2 && Math.hypot(v.x, v.z) < 3.2 && b.y < h.cup.y + 0.3) holeDone(false);
  if (b.y < h.tee.y - 0.35) { X.toast('Ins Aus! +1 Schlag'); X.A.fun('splash', 0, 0.5); local.strokes++; b.copy(local.last); v.set(0, 0, 0); }
  if (local.strokes >= 7 && golfStill()) holeDone(true);
  myBall.position.copy(b);
  // Spieler steht hinter dem ruhenden Ball, Ziellinie zeigt die Richtung
  if (golfStill()) { const ay = X.camYaw(); const dx = -Math.sin(ay), dz = -Math.cos(ay); X.me.p.set(b.x - dx * 0.7, b.y - 0.1, b.z - dz * 0.7); X.me.v.set(0, 0, 0); X.me.yaw = Math.atan2(dx, dz); aimLine.visible = true; const L = 0.6 + charge * 3; aimLine.scale.z = L; aimLine.position.set(b.x + dx * L / 2, b.y, b.z + dz * L / 2); aimLine.rotation.set(0, Math.atan2(dx, dz), 0); }
  else aimLine.visible = false;
  if (charging) charge = Math.min(1, charge + dt * 0.8);
  local.send = (local.send || 0) - dt; if (local.send < 0 && X.net.on) { local.send = 0.1; const m = { t: 'mgEv', k: 'ball', p: [+b.x.toFixed(2), +b.y.toFixed(2), +b.z.toFixed(2)] }; if (X.net.host) X.bcast({ t: 'mgB', id: X.net.id, p: m.p }); else X.toHost(m); }
}
function holeDone(maxed) {
  const h = holes[local.hole]; const n = maxed ? 7 : local.strokes; local.total += n; (local.card = local.card || []).push(n);
  X.toast(maxed ? `Bahn ${local.hole + 1}: Maximum (7)` : local.strokes === 1 ? 'HOLE IN ONE!' : `Bahn ${local.hole + 1}: ${local.strokes} Schläge`, 'gold', h.name + ' · Par ' + h.par); X.A.fun(local.strokes === 1 ? 'achieve' : 'collect', 0);
  local.hole++; const done = local.hole >= holes.length;
  const ev = { k: 'golf', strokes: local.total, done }; if (isHost()) hostEv(X.net.id, ev); else X.toHost({ t: 'mgEv', ...ev });
  if (done) { local.done = true; myBall.visible = false; aimLine.visible = false; X.toast(`Fertig! ${local.total} Schläge`, 'gold'); } else placeBall();
}
export function mouse(kind) {
  if (MG.id !== 'golf' || MG.phase !== 'play' || local.done) return false;
  if (kind === 'down') { if (golfStill()) { charging = true; charge = 0; } return true; }
  if (kind === 'up') { if (charging && golfStill()) { const ay = X.camYaw(), p = 0.6 + charge * charge * 9.5; local.last = local.ball.clone(); local.bv.set(-Math.sin(ay) * p, 0, -Math.cos(ay) * p); local.strokes++; X.A.fun('wood', 0, 1 + charge * 2); X.me.b.armS[0].v -= 15; } charging = false; charge = 0; return true; }
  return false;
}
export function camFocus(out) { if (MG.id === 'golf' && MG.phase === 'play' && !local.done && local.ball) return out.copy(local.ball).add({ x: 0, y: 0.6, z: 0 }); return null; }
export const golfCharge = () => charging ? charge : -1;

// ---------------- Bodenbewilligung (lokal) ----------------
function spleefStep(dt) {
  const me = X.me; if (local.out) { if (me.p.y < 5) me.place(SPL.view.x, SPL.view.y, SPL.view.z); return; }
  if (me.grounded) { const [, o] = groundAt(me.p.x, me.p.y + 0.1, me.p.z, 0.3); if (o && o.tile !== undefined && !o.off) { o.T += dt; if (o.T > 0.45 && !o.sent) { o.sent = true; setTimeout(() => { o.sent = false; }, 800); if (isHost()) hostEv(X.net.id, { k: 'tile', i: o.tile }); else X.toHost({ t: 'mgEv', k: 'tile', i: o.tile }); } } }
  // Platten unter anderen Spielern brechen auch (Host prüft für alle)
  if (isHost()) for (const id of MG.order) { if (id === X.net.id || (MG.dead || []).includes(id)) continue; const c = X.charById(id); if (!c) continue; const p = c.tgt || c.p; const [, o] = groundAt(p.x, p.y + 0.1, p.z, 0.3); if (o && o.tile !== undefined && !o.off && Math.abs(p.y - o.y1) < 0.3) { o.T += dt; if (o.T > 0.55) hostEv(id, { k: 'tile', i: o.tile }); } }
  if (me.p.y < SPL.ys[1] - 5) { local.out = true; X.toast('Runtergefallen!', '', 'Du schaust von der Tribüne zu.'); X.A.fun('splash', 0, 0.8); me.place(SPL.view.x, SPL.view.y, SPL.view.z); if (isHost()) hostEv(X.net.id, { k: 'fell' }); else X.toHost({ t: 'mgEv', k: 'fell' }); }
}
// ---------------- Heisses Formular: Flamme über dem Halter ----------------
let flame = null;
function formStep() {
  if (!flame) { flame = new THREE.Group(); const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.65, 0.04), toon('#F3F1EA', { emissive: '#F2A23A', emissiveIntensity: 0.3 })); flame.add(p); const f = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 8), new THREE.MeshBasicMaterial({ color: '#F2A23A' })); f.position.y = 0.55; flame.add(f); X.scene.add(flame); }
  const h = X.charById(MG.holder); flame.visible = !!h && MG.phase === 'play'; if (!h) return;
  flame.position.copy(h.p); flame.position.y += 2.6 + Math.sin(performance.now() / 120) * 0.08; flame.rotation.y += 0.05;
  const k = Math.max(0.3, Math.min(1.6, 2 - (MG.burn || 10) / 10)); flame.children[1].scale.set(k, k, k);
  if (MG.holder === X.net.id) X.me.v.multiplyScalar(1.004); // wer es hat, ist ein bisschen schneller
  if (Math.hypot(X.me.p.x - PLAZA.x, X.me.p.z - PLAZA.z) > PLAZA.r) { const d = Math.hypot(X.me.p.x, X.me.p.z); X.me.p.x *= (PLAZA.r - 1) / d; X.me.p.z *= (PLAZA.r - 1) / d; }
}
