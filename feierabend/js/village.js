// Dorf, Bauernhof, Strand, Aussichtspunkt: Häuser mit Stolperschwellen, begehbaren Dächern und Spassplätzen.
import * as THREE from 'three';
import { PAL, rng } from './palette.js';
import { toon, outline } from './toon.js';
import { C, CHUNKS } from './world.js';
import { buildRegions } from './regions.js';
import { bake } from './geo.js';
import { terrainY, addBox } from './solid.js';
import { LAND, DIA, w as W, tx } from './region.js';
import { Beamtli } from './beamtli.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function mesh(g, col, parent, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(g, typeof col === 'string' ? toon(col) : col); m.position.set(x, y, z);
  if (o.ry) m.rotation.y = o.ry; if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz;
  m.castShadow = o.shadow !== false; m.receiveShadow = true; parent.add(m);
  if (o.ol) outline(m, o.ol);
  return m;
}
// Gruppe an Weltposition, mit lokaler->Welt-Umrechnung für Kollisionen
function place(root, x, z, rot, y) { const g = new THREE.Group(); g.position.set(x, y ?? terrainY(x, z), z); g.rotation.y = rot; root.add(g); return g; }
const w2 = (g, lx, lz) => { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); return [g.position.x + lx * c + lz * s, g.position.z - lx * s + lz * c]; };
// Kollision in lokalen Koordinaten der Gruppe
function box(g, lx, lz, hx, hz, y0, y1, o = {}) { const [x, z] = w2(g, lx, lz); return addBox(Object.assign({ x, z, rot: g.rotation.y + (o.r || 0), hx, hz, y0: g.position.y + y0, y1: g.position.y + y1 }, o, { r: undefined })); }
function ramp(g, lx, lz, hx, hz, y0, y1, r = 0, o = {}) { const [x, z] = w2(g, lx, lz); return addBox(Object.assign({ x, z, rot: g.rotation.y + r, hx, hz, y0: g.position.y + y0, y1: g.position.y + y1, rise: 1 }, o)); }

export const SPOTS = { ducks: [], vehicles: [], furniture: [], doors: [], trampolines: [], cannons: [], bells: [], stamps: [], spawns: [], parking: [], zones: [] };

// ---------------- Chalet (begehbar) ----------------
// Unten: hohle Wände mit Türlücke, Boden, Möbel. Oben (Obergeschoss, Dach, Giebel, Kamin): eigene Gruppe `up`,
// die beim Betreten ausgeblendet wird, damit man von oben hineinschaut.
export const HOUSES = [];
const FL = 0.65, FH = FL + 2.75, T = 0.25, DW = 0.7;   // Bodenhöhe, Deckenhöhe, Wanddicke, halbe Türbreite
const PLQ = new Map();
// Schildchen mit Text (Textur, darum nicht zusammenführen)
function plaque(parent, x, y, z, txt, o = {}) {
  const pw = o.w || 0.5, ph = o.h || 0.2, key = [txt, o.bg, o.fg, pw, ph].join('|');
  let mat = PLQ.get(key);
  if (!mat) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.max(32, Math.round(512 * ph / pw)); const c = cv.getContext('2d');
    c.fillStyle = o.bg || '#F6F3EA'; c.fillRect(0, 0, cv.width, cv.height); c.strokeStyle = o.fg || C.tinte; c.lineWidth = Math.max(4, cv.height * 0.07); c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, cv.width - c.lineWidth, cv.height - c.lineWidth);
    c.fillStyle = o.fg || C.tinte; let fs = Math.round(cv.height * 0.6); c.font = `bold ${fs}px sans-serif`; while (c.measureText(txt).width > cv.width * 0.88 && fs > 10) { fs -= 2; c.font = `bold ${fs}px sans-serif`; }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, cv.width / 2, cv.height / 2 + fs * 0.05);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    mat = new THREE.MeshBasicMaterial({ map: t }); PLQ.set(key, mat);
  }
  const p = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mat); p.position.set(x, y, z); if (o.ry) p.rotation.y = o.ry; if (o.rz) p.rotation.z = o.rz; p.userData.keep = true; parent.add(p); return p;
}
// Fahne als Klötzchen (zusammenführbar): CH rot mit weissem Kreuz, DE schwarz-rot-gold, AT rot-weiss-rot
function flagCloth(parent, x, y, z, land, s, ry = 0) {
  const f = new THREE.Group(); f.position.set(x, y, z); f.rotation.y = ry; parent.add(f);
  if (land === 'CH') { mesh(B(s, s, 0.04), '#D52B1E', f, s / 2, 0, 0, { shadow: false }); mesh(B(s * 0.6, s * 0.19, 0.06), C.weiss, f, s / 2, 0, 0, { shadow: false }); mesh(B(s * 0.19, s * 0.6, 0.06), C.weiss, f, s / 2, 0, 0, { shadow: false }); }
  else { const W = s * 1.6, cols = land === 'DE' ? ['#1E1E1E', '#D0302A', '#F2C230'] : ['#C8102E', C.weiss, '#C8102E']; cols.forEach((c, i) => mesh(B(W, s / 3, 0.04), c, f, W / 2, s / 3 - i * s / 3, 0, { shadow: false })); }
  return f;
}
export function flagpole(root, x, z, land, H = 8, s = 1.4) {
  const y = terrainY(x, z);
  mesh(new THREE.CylinderGeometry(0.06, 0.09, H, 8), C.weiss, root, x, y + H / 2, z);
  mesh(new THREE.SphereGeometry(0.12, 8, 6), C.ocker, root, x, y + H + 0.1, z, { shadow: false });
  mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.3, 10), C.fels, root, x, y + 0.15, z);
  flagCloth(root, x, y + H - s / 2 - 0.15, z, land, s, 0.4);
  addBox({ circle: true, x, z, r: 0.12, y0: y - 1, y1: y + H });
}
function jaegerzaun(root, pts) { // gekreuzte Latten, Stolperfalle
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), a = Math.atan2(bx - ax, bz - az), n = Math.max(1, Math.round(L / 0.5));
    for (let k = 0; k <= n; k++) { const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = terrainY(x, z); if (k % 4 === 0) mesh(B(0.1, 0.9, 0.1), '#8B6440', root, x, y + 0.45, z); if (k < n) for (const s of [-1, 1]) { const x2 = x + (bx - ax) / n / 2, z2 = z + (bz - az) / n / 2; mesh(B(0.04, 0.85, 0.07), '#A87A4E', root, x2, terrainY(x2, z2) + 0.42, z2, { ry: a, rx: s * 0.55, shadow: false }); } }
    addBox({ x: (ax + bx) / 2, z: (az + bz) / 2, rot: a, hx: 0.08, hz: L / 2, y0: terrainY((ax + bx) / 2, (az + bz) / 2) - 1, y1: terrainY((ax + bx) / 2, (az + bz) / 2) + 0.8, trip: true });
  }
}
function marterl(root, x, z, rot) { // Bildstock am Wegrand (AT)
  const g = place(root, x, z, rot);
  mesh(B(0.5, 1.8, 0.5), C.weiss, g, 0, 0.9, 0, { ol: 0.03 }); mesh(B(0.8, 0.8, 0.6), C.weiss, g, 0, 2.2, 0, { ol: 0.03 });
  mesh(B(0.55, 0.55, 0.05), '#2F4E8C', g, 0, 2.2, 0.29, { shadow: false }); mesh(B(0.06, 0.36, 0.03), C.ocker, g, 0, 2.2, 0.33, { shadow: false }); mesh(B(0.22, 0.06, 0.03), C.ocker, g, 0, 2.27, 0.33, { shadow: false });
  mesh(new THREE.ConeGeometry(0.75, 0.5, 4), C.dach, g, 0, 2.85, 0, { ry: Math.PI / 4, ol: 0.03 });
  for (let k = -1; k <= 1; k++) mesh(new THREE.IcosahedronGeometry(0.1, 0), [C.rot, '#F2C230', C.rosa][k + 1], g, k * 0.18, 0.12, 0.4, { shadow: false });
  box(g, 0, 0, 0.3, 0.3, -1, 2.6);
}
let houseNr = 0;
const fur = (g, kind, lx, lz, y, ry = 0) => { const [x, z] = w2(g, lx, lz); SPOTS.furniture.push({ kind, x, z, y: y == null ? undefined : g.position.y + y, ry: g.rotation.y + ry }); };

export function chalet(root, x, z, rot, o = {}) {
  const w = o.w || 7, d = o.d || 8, h = o.h || 5.2, wood = o.wood !== false;
  const g = place(root, x, z, rot, (o.y ?? terrainY(x, z)) + 0.05);
  if (o.tilt) g.rotation.z = o.tilt;
  const id = HOUSES.length, up = new THREE.Group(); g.add(up);
  const H = { house: id };
  const wall = wood ? C.holz : (o.wall || C.putz), inner = wood ? C.holzHell : '#F3EEE2', dx = o.doorX || 0;
  mesh(B(w + 0.3, 0.9, d + 0.3), C.fels, g, 0, 0.2, 0);                       // Sockel
  // Wände unten: ein Stück Aussenwand plus Innenverkleidung
  const seg = (cx, cz, len, alongX, y0 = 0.6, y1 = FH) => {
    const hh = y1 - y0, yy = (y0 + y1) / 2;
    mesh(alongX ? B(len, hh, T) : B(T, hh, len), wall, g, cx, yy, cz, { ol: 0.04 });
    const ix = alongX ? 0 : -Math.sign(cx) * (T / 2 + 0.012), iz = alongX ? -Math.sign(cz) * (T / 2 + 0.012) : 0;
    mesh(alongX ? B(len - 0.04, hh - 0.02, 0.02) : B(0.02, hh - 0.02, len - 0.04), inner, g, cx + ix, yy, cz + iz, { shadow: false });
  };
  seg(0, -d / 2 + T / 2, w, true); box(g, 0, -d / 2 + T / 2, w / 2, T / 2, -1, h, H);
  for (const s of [-1, 1]) { seg(s * (w / 2 - T / 2), 0, d - 2 * T, false); box(g, s * (w / 2 - T / 2), 0, T / 2, d / 2, -1, h, H); }
  const L1 = dx - DW + w / 2, L2 = w / 2 - dx - DW, fz = d / 2 - T / 2;
  seg(-w / 2 + L1 / 2, fz, L1, true); box(g, -w / 2 + L1 / 2, fz, L1 / 2, T / 2, -1, h, H);
  seg(w / 2 - L2 / 2, fz, L2, true); box(g, w / 2 - L2 / 2, fz, L2 / 2, T / 2, -1, h, H);
  seg(dx, fz, 2 * DW, true, FL + 2.2, FH); box(g, dx, fz, DW, T / 2, FL + 2.2, h, H);    // Sturz über der Tür
  // Obergeschoss als Klotz (wird drinnen ausgeblendet) und Decke als Kollision
  mesh(B(w, h - FH, d), wall, up, 0, FH + (h - FH) / 2, 0, { ol: 0.04 });
  box(g, 0, 0, w / 2 - T, d / 2 - T, FH, h, H);
  if (wood) for (let y = 1.2; y < h; y += 0.55) {
    if (y > FH) { mesh(B(w + 0.04, 0.05, d + 0.04), '#6E4528', up, 0, y, 0, { shadow: false }); continue; }
    mesh(B(w + 0.04, 0.05, 0.03), '#6E4528', g, 0, y, -d / 2 - 0.01, { shadow: false });
    for (const s of [-1, 1]) mesh(B(0.03, 0.05, d + 0.04), '#6E4528', g, s * (w / 2 + 0.01), y, 0, { shadow: false });
    if (y > FL + 2.2) mesh(B(w + 0.04, 0.05, 0.03), '#6E4528', g, 0, y, d / 2 + 0.01, { shadow: false });
    else { mesh(B(L1, 0.05, 0.03), '#6E4528', g, -w / 2 + L1 / 2, y, d / 2 + 0.01, { shadow: false }); mesh(B(L2, 0.05, 0.03), '#6E4528', g, w / 2 - L2 / 2, y, d / 2 + 0.01, { shadow: false }); }
  }
  // Boden innen
  mesh(B(w - 2 * T, 0.03, d - 2 * T), o.inner === 'stall' ? '#B89A5E' : '#C99A62', g, 0, FL + 0.005, 0, { shadow: false });
  for (let k = -w / 2 + T + 0.5; k < w / 2 - T; k += 0.5) mesh(B(0.02, 0.01, d - 2 * T), '#9C7244', g, k, FL + 0.025, 0, { shadow: false });
  box(g, 0, 0, w / 2, d / 2, -1, FL);
  // Dach: zwei Hälften mit Überstand
  const rh = o.roofH || 2.6, over = 0.8, half = w / 2 + over, slope = Math.atan2(rh, w / 2), len = Math.hypot(half, rh * half / (w / 2));
  const roofCol = o.roof || C.dach;
  for (const s of [-1, 1]) {
    mesh(B(len, 0.22, d + over * 2), roofCol, up, s * half / 2, h + rh / 2 - 0.15, 0, { rz: -s * slope, ol: 0.04 });
    ramp(g, s * half / 2, 0, (d + over * 2) / 2, half / 2, h + rh - rh * half / (w / 2) + 0.12, h + rh + 0.12, s > 0 ? -Math.PI / 2 : Math.PI / 2, H);
  }
  mesh(B(0.3, 0.3, d + over * 2 + 0.1), '#4A2E1E', up, 0, h + rh, 0);
  const tri = new THREE.Shape(); tri.moveTo(-w / 2, 0); tri.lineTo(w / 2, 0); tri.lineTo(0, rh); tri.closePath();
  const tg = new THREE.ShapeGeometry(tri);
  for (const s of [-1, 1]) { const m = mesh(tg, wood ? C.holzHell : wall, up, 0, h, s * (d / 2 + 0.01), { ry: s < 0 ? Math.PI : 0 }); m.material = toon(wood ? C.holzHell : wall, { side: THREE.DoubleSide }); }
  // Fenster mit Läden und Blumenkisten (unten auch von innen sichtbar)
  const shutter = o.shutter || C.rot, flw = [C.rot, C.rosa, '#F2C230', C.lila];
  const winRows = h > 7.5 ? [1.9, 4.4, 6.7] : h > 6 ? [1.9, 4.2] : [2.1, 4.1];
  let crookedDone = false;
  for (const side of [1, -1]) for (const wy of winRows) for (const wx of [-w / 4, w / 4]) {
    if (side === 1 && wy === winRows[0] && Math.abs(wx - dx) < 1.5) continue;
    const P = wy < FH ? g : up, rz = o.crooked && !crookedDone && side === 1 && wy > FH ? (crookedDone = true, 0.22) : 0;
    mesh(B(1.0, 1.1, 0.08), '#2B3A45', P, wx, wy, side * (d / 2 + 0.03), { shadow: false, rz });
    mesh(B(1.18, 0.1, 0.14), C.weiss, P, wx, wy - 0.6, side * (d / 2 + 0.06), { rz });
    for (const sx of [-1, 1]) mesh(B(0.42, 1.12, 0.06), shutter, P, wx + sx * 0.74, wy, side * (d / 2 + 0.07), { shadow: false, rz });
    if (wy === winRows[0]) { mesh(B(1.1, 0.25, 0.3), C.holz, g, wx, wy - 0.78, side * (d / 2 + 0.18)); for (let k = -2; k <= 2; k++) mesh(new THREE.IcosahedronGeometry(0.11, 0), flw[(k + 5 + Math.round(x)) % 4], g, wx + k * 0.2, wy - 0.58, side * (d / 2 + 0.2), { shadow: false }); }
    if (P === g) { mesh(B(1.0, 1.1, 0.02), '#9CCBE2', g, wx, wy, side * (d / 2 - T - 0.02), { shadow: false }); mesh(B(1.1, 0.06, 0.18), C.weiss, g, wx, wy - 0.58, side * (d / 2 - T - 0.08), { shadow: false }); }
  }
  // Balkon (oben)
  let balc = null;
  if (o.balcony !== false && h > 5) {
    const by = winRows[1] - 0.9;
    mesh(B(w * 0.8, 0.12, 1.2), C.holzHell, up, 0, by, -(d / 2 + 0.6));
    for (let k = 0; k <= 10; k++) mesh(B(0.08, 0.8, 0.08), C.holzHell, up, -w * 0.4 + k * w * 0.08, by + 0.45, -(d / 2 + 1.15), { shadow: false });
    mesh(B(w * 0.8, 0.1, 0.1), C.holzHell, up, 0, by + 0.85, -(d / 2 + 1.15));
    box(g, 0, -(d / 2 + 0.6), w * 0.4, 0.6, by - 0.06, by + 0.06);
    balc = { lx: 0, lz: -(d / 2 + 0.6), y: by + 0.06 };
    if (o.stairs) { // Aussentreppe auf den Balkon (für Zügelhilfe und Feuerwehr)
      const sx = w / 2 + 0.8, L = d + 0.6;
      mesh(B(1.2, 0.15, Math.hypot(L, by)), C.holzHell, g, sx, by / 2 + 0.05, -0.3, { rx: Math.atan2(by, L) });
      for (let k = 0; k < 12; k++) mesh(B(1.2, 0.06, 0.25), C.holz, g, sx, (k + 0.5) / 12 * by + 0.12, d / 2 - (k + 0.5) / 12 * L, { shadow: false });
      mesh(B(0.08, 0.08, Math.hypot(L, by)), C.holz, g, sx + 0.6, by / 2 + 0.95, -0.3, { rx: Math.atan2(by, L) });
      ramp(g, sx, -0.3, 0.6, L / 2, 0.3, by + 0.06, Math.PI); box(g, sx + 0.65, -0.3, 0.05, L / 2, by * 0.3, by + 1.1);
      mesh(B(w / 2 - w * 0.4 + 1.4, 0.12, 1.2), C.holzHell, g, (w * 0.4 + sx + 0.6) / 2, by, -(d / 2 + 0.6)); box(g, (w * 0.4 + sx + 0.6) / 2, -(d / 2 + 0.6), (sx + 0.6 - w * 0.4) / 2, 0.6, by - 0.06, by + 0.06);
    }
  }
  // Tür steht offen (nach innen geklappt), Vordach, Treppenstufe und Schwelle: Stolperfallen!
  const doorCol = o.doorCol || '#5A3A24';
  mesh(B(0.08, 2.1, 1.3), doorCol, g, dx - DW + 0.05, FL + 1.06, d / 2 - T - 0.66, { ol: 0.02 });
  mesh(new THREE.SphereGeometry(0.06, 6, 4), C.ocker, g, dx - DW + 0.13, FL + 1.0, d / 2 - T - 1.15, { shadow: false });
  box(g, dx - DW + 0.05, d / 2 - T - 0.66, 0.05, 0.65, -1, FL + 2.1, H);
  mesh(B(2 * DW + 0.1, 0.06, 0.08), '#3A2618', g, dx, FL + 2.2, d / 2 + 0.02, { shadow: false });
  mesh(B(1.8, 0.12, 1.1), roofCol, g, dx, FL + 2.45, d / 2 + 0.5, { rx: 0.25 });
  mesh(B(1.6, 0.22, 0.9), C.fels, g, dx, 0.25, d / 2 + 0.5);
  box(g, dx, d / 2 + 0.5, 0.8, 0.45, -1, 0.36, { trip: true });
  mesh(B(2 * DW, 0.1, T + 0.12), '#7E786E', g, dx, FL + 0.03, fz);
  box(g, dx, fz, DW, T / 2 + 0.06, -1, FL + 0.08, { trip: true, house: id });
  SPOTS.doors.push({ x: w2(g, dx, d / 2 + 1.2)[0], z: w2(g, dx, d / 2 + 1.2)[1] });
  mesh(B(0.7, 1.6, 0.7), C.fels, up, w / 4, h + rh * 0.7, d / 4, { ol: 0.03 });          // Kamin
  // Einrichtung
  const ix = w / 2 - T, iz = d / 2 - T;
  if (o.inner === 'amt') {
    // Schalterhalle: Theke mit Glas hinten, Beamtli dahinter, Nummernautomat bei der Tür, Wartebank
    mesh(B(5.4, 1.1, 0.7), C.holz, g, 0, FL + 0.55, -iz + 1.5, { ol: 0.03 }); mesh(B(5.6, 0.08, 0.9), C.holzHell, g, 0, FL + 1.14, -iz + 1.5);
    box(g, 0, -iz + 1.5, 2.7, 0.35, -1, FL + 1.1);
    for (const sx of [-2.7, -0.9, 0.9, 2.7]) mesh(B(0.08, 1.2, 0.08), C.tinte, g, sx, FL + 1.78, -iz + 1.5);
    mesh(B(5.4, 1.15, 0.03), toon('#BFD8E6', { transparent: true, opacity: 0.45 }), g, 0, FL + 1.78, -iz + 1.5, { shadow: false });
    mesh(B(0.8, 0.06, 0.04), C.tinte, g, 0, FL + 1.2, -iz + 1.13, { shadow: false });   // Durchreiche
    box(g, 0, -iz + 1.5, 2.7, 0.05, FL + 1.1, FL + 2.4);
    plaque(g, 0, FL + 2.55, -iz + 1.5, 'SCHALTER 1', { w: 1.6, h: 0.32, bg: '#2F4E8C', fg: '#FFFFFF' });
    plaque(g, 2.0, FL + 2.55, -iz + 1.5, 'Nr. 12', { w: 0.7, h: 0.32, bg: '#22303A', fg: '#F2C230' });
    const clerk = new Beamtli('#6E7FA6', { villager: true, hat: 'filz', hatColor: '#22303A' }); clerk.root.position.set(0, FL + 0.45, -iz + 0.85); clerk.root.scale.setScalar(1.15); clerk.root.rotation.y = 0; g.add(clerk.root);
    mesh(B(2.4, 0.45, 1.2), C.holzHell, g, 0, FL + 0.22, -iz + 0.6);   // Podest dahinter
    for (let k = 0; k < 6; k++) mesh(B(0.32, 0.4 + (k % 3) * 0.06, 0.24), ['#E9E6DA', '#C99A3B', '#2F4E8C'][k % 3], g, -ix + 0.4, FL + 1.0 + (k >> 1) * 0.5, -iz + 0.5 + (k % 2) * 0.3, { shadow: false });
    mesh(B(0.6, 2.2, 1.6), C.holz, g, -ix + 0.35, FL + 1.1, -iz + 0.9, { ol: 0.03 }); box(g, -ix + 0.35, -iz + 0.9, 0.3, 0.8, -1, FL + 2.2);   // Aktenregal
    // Nummernautomat
    mesh(B(0.5, 1.3, 0.4), '#C8302C', g, -ix + 0.5, FL + 0.65, iz - 1.3, { ol: 0.03 }); mesh(B(0.3, 0.12, 0.05), C.weiss, g, -ix + 0.5, FL + 1.0, iz - 1.08, { shadow: false });
    box(g, -ix + 0.5, iz - 1.3, 0.25, 0.2, -1, FL + 1.3);
    plaque(g, -ix + 0.5, FL + 1.55, iz - 1.09, 'BITTE NUMMER ZIEHEN', { w: 0.9, h: 0.16 });
    // Wartebank an der rechten Wand
    mesh(B(0.5, 0.1, 3), C.holzHell, g, ix - 0.35, FL + 0.48, 0.6); for (const zz of [-0.8, 0.6, 2.0]) mesh(B(0.45, 0.45, 0.08), C.tinte, g, ix - 0.35, FL + 0.23, zz, { shadow: false });
    box(g, ix - 0.35, 0.6, 0.25, 1.5, -1, FL + 0.53, { trip: true });
    mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.45, 8), C.holz, g, ix - 0.45, FL + 0.23, iz - 0.5); mesh(new THREE.IcosahedronGeometry(0.45, 0), C.gruen, g, ix - 0.45, FL + 0.8, iz - 0.5);
    fur(g, 'stuhl', 1.5, -iz + 2.4, FL + 0.32, Math.PI);
    const [sx, sz] = w2(g, 0, -iz + 2.3), [tx2, tz2] = w2(g, -ix + 0.5, iz - 0.85);
    SPOTS.schalter = { x: sx, z: sz, y: g.position.y + FL }; SPOTS.ticket = { x: tx2, z: tz2, y: g.position.y + FL };
    // Bodenluke hinter dem Aktenregal (zum Bunker)
    mesh(B(0.9, 0.03, 0.9), '#6E5A44', g, -ix + 0.7, FL + 0.02, -iz + 2.6, { shadow: false }); mesh(new THREE.TorusGeometry(0.1, 0.02, 4, 10), C.tinte, g, -ix + 0.9, FL + 0.04, -iz + 2.6, { rx: Math.PI / 2, shadow: false });
    { const [hx, hz] = w2(g, -ix + 0.7, -iz + 2.6); SPOTS.luke = { x: hx, z: hz, y: g.position.y + FL }; }
    plaque(g, dx, FL + 2.45, d / 2 + 0.03, W('amt').toUpperCase(), { w: 2.4, h: 0.32, bg: '#2F4E8C', fg: '#FFFFFF' });
  } else if (o.inner === 'laden') {
    // Kleider-Laden: Theke, Hutregal, Spiegel, Schaufensterpuppen
    mesh(B(2.6, 1.0, 0.7), C.holzHell, g, 0.8, FL + 0.5, -iz + 1.4, { ol: 0.03 }); box(g, 0.8, -iz + 1.4, 1.3, 0.35, -1, FL + 1.0);
    mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.08, 10), C.ocker, g, 1.6, FL + 1.04, -iz + 1.4);   // Klingel
    for (let k = 0; k < 3; k++) { mesh(B(0.5, 0.06, 2.6), C.holz, g, -ix + 0.3, FL + 0.9 + k * 0.6, 0.2); for (let j = 0; j < 4; j++) mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.18, 10), [C.rot, C.blau, '#3F7A3A', C.ocker][(j + k) % 4], g, -ix + 0.3, FL + 1.02 + k * 0.6, -0.8 + j * 0.65, { shadow: false }); }
    box(g, -ix + 0.3, 0.2, 0.3, 1.3, -1, FL + 2.2);
    mesh(B(0.06, 1.8, 1.0), '#BFD8E6', g, ix - 0.05, FL + 1.1, 0.4); mesh(B(0.08, 1.9, 1.1), C.holz, g, ix - 0.02, FL + 1.1, 0.4);
    for (const [px, pz, col, hat] of [[-0.8, 1.6, '#6E7FA6', 'zylinder'], [1.4, 1.5, '#C77A9A', 'krone'], [0.3, 2.4, '#9CC25A', 'propeller']]) { const p = new Beamtli(col, { villager: true, hat, hatColor: hat === 'krone' ? '#F2C230' : '#22303A' }); p.root.position.set(px, FL + 0.1, pz); p.root.rotation.y = Math.PI; g.add(p.root); mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 12), C.tinte, g, px, FL + 0.05, pz); box(g, px, pz, 0.35, 0.35, -1, FL + 1.4); }
    const [sx, sz] = w2(g, 0.8, -iz + 2.3); SPOTS.laden = { x: sx, z: sz, y: g.position.y + FL };
    plaque(g, dx, FL + 2.45, d / 2 + 0.03, 'KLEIDER & HÜTE', { w: 2.4, h: 0.32, bg: '#C77A9A', fg: '#FFFFFF' });
  } else if (o.inner === 'wohnung') {
    // Amtswohnung: leer, wird vom Spieler eingerichtet (main.js)
    mesh(B(w - 2 * T - 0.4, 0.02, 0.12), C.holz, g, 0, FL + 0.06, -iz + 0.06, { shadow: false });
    plaque(g, dx, FL + 2.45, d / 2 + 0.03, 'AMTSWOHNUNG', { w: 2.2, h: 0.32, bg: '#2F4E8C', fg: '#FFFFFF' });
    SPOTS.wohnung = { id, g, ix, iz, FL };
  } else if (o.inner === 'buero') {
    // Duchy-Games-Büro: Pulte mit Bildschirmen, Whiteboard, Kaffeemaschine, Pokal
    for (let k = 0; k < 3; k++) { const px = -ix + 1.2 + k * 1.8; mesh(B(1.4, 0.08, 0.8), C.holzHell, g, px, FL + 0.78, -iz + 0.6); for (const s2 of [-1, 1]) mesh(B(0.06, 0.78, 0.7), C.tinte, g, px + s2 * 0.65, FL + 0.39, -iz + 0.6, { shadow: false }); mesh(B(0.7, 0.45, 0.05), '#22303A', g, px, FL + 1.12, -iz + 0.35); mesh(B(0.62, 0.36, 0.02), ['#7FD6E6', '#9CC25A', '#E58FA8'][k], g, px, FL + 1.12, -iz + 0.38, { shadow: false }); box(g, px, -iz + 0.6, 0.7, 0.4, -1, FL + 0.82); }
    mesh(B(0.06, 1.3, 2.2), C.weiss, g, ix - 0.05, FL + 1.5, 0.3); plaque(g, ix - 0.09, FL + 1.6, 0.3, 'BEAMTLI · TODO: ALLES', { w: 2, h: 0.5, ry: -Math.PI / 2, bg: '#FFFFFF', fg: '#2F4E8C' });
    mesh(B(0.5, 0.8, 0.45), '#5E6468', g, -ix + 0.3, FL + 0.4, iz - 0.6); mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 8), C.weiss, g, -ix + 0.35, FL + 0.85, iz - 0.6);
    mesh(new THREE.CylinderGeometry(0.15, 0.08, 0.3, 10), '#F2C230', g, ix - 0.4, FL + 1.25, -iz + 0.4); mesh(B(0.3, 0.2, 0.3), C.tinte, g, ix - 0.4, FL + 1.0, -iz + 0.4); mesh(B(0.6, 0.9, 0.6), C.holz, g, ix - 0.4, FL + 0.45, -iz + 0.4); box(g, ix - 0.4, -iz + 0.4, 0.3, 0.3, -1, FL + 0.9);
    for (let k = 0; k < 3; k++) fur(g, 'stuhl', -ix + 1.2 + k * 1.8, -iz + 1.4, FL + 0.32, Math.PI);
    SPOTS.ducks.push([w2(g, ix - 0.4, -iz + 0.4)[0], g.position.y + FL + 1.6, w2(g, ix - 0.4, -iz + 0.4)[1]]);
  } else if (o.inner === 'stall') {
    fur(g, 'heu', -ix + 1, -iz + 1.2, FL + 0.75); fur(g, 'heu', -ix + 1, -iz + 3, FL + 0.75); fur(g, 'heu', ix - 1, -iz + 1.2, FL + 0.75);
    fur(g, 'kiste', ix - 0.8, 1, FL + 0.5); fur(g, 'fass', ix - 0.8, 2.4, FL + 0.5);
    mesh(B(2.4, 0.9, 0.7), C.holzHell, g, 0, FL + 0.45, -iz + 0.4); box(g, 0, -iz + 0.4, 1.2, 0.35, -1, FL + 0.9, { trip: true });
  } else if (!o.inner) {
    const bedCol = [C.rot, C.blau, C.gruen, '#C77A9A'][houseNr % 4];
    mesh(B(1.1, 0.35, 2.0), C.holz, g, -ix + 0.6, FL + 0.18, -iz + 1.05); mesh(B(1.02, 0.14, 1.5), bedCol, g, -ix + 0.6, FL + 0.42, -iz + 1.3); mesh(B(0.8, 0.16, 0.42), C.weiss, g, -ix + 0.6, FL + 0.43, -iz + 0.32); mesh(B(1.1, 0.9, 0.08), C.holz, g, -ix + 0.6, FL + 0.45, -iz + 0.05);
    box(g, -ix + 0.6, -iz + 1.05, 0.55, 1.0, -1, FL + 0.5, { trip: true });
    const ofen = LAND === 'CH' ? '#3F7A5A' : LAND === 'AT' ? '#B5523A' : '#E9E4D8';
    mesh(B(1.0, 1.4, 0.9), ofen, g, ix - 0.55, FL + 0.7, -iz + 0.5, { ol: 0.03 }); mesh(B(1.1, 0.1, 1.0), C.holzHell, g, ix - 0.55, FL + 1.45, -iz + 0.5);
    for (const yy of [0.45, 0.9]) mesh(B(1.02, 0.03, 0.92), '#2B3A45', g, ix - 0.55, FL + yy, -iz + 0.5, { shadow: false });
    box(g, ix - 0.55, -iz + 0.5, 0.5, 0.45, -1, FL + 1.5);
    mesh(B(0.6, 2.0, 1.3), C.holz, g, ix - 0.3, FL + 1.0, 0.7, { ol: 0.03 }); mesh(B(0.02, 1.8, 0.02), C.tinte, g, ix - 0.61, FL + 1.0, 0.7, { shadow: false });
    box(g, ix - 0.3, 0.7, 0.3, 0.65, -1, FL + 2.0);
    mesh(B(2.4, 0.02, 1.8), ['#B5654A', '#6E7FA6', '#C9A24A'][houseNr % 3], g, 0.1, FL + 0.035, -0.6, { shadow: false });
    mesh(B(0.04, 0.6, 0.8), C.ocker, g, -ix + 0.03, FL + 1.7, 1.2); mesh(B(0.02, 0.46, 0.66), '#7DB04B', g, -ix + 0.06, FL + 1.7, 1.2, { shadow: false }); mesh(B(0.02, 0.18, 0.66), '#A9D3EA', g, -ix + 0.07, FL + 1.86, 1.2, { shadow: false });
    mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 4), C.tinte, g, 0.1, FH - 0.25, -0.6, { shadow: false }); mesh(new THREE.CylinderGeometry(0.12, 0.32, 0.24, 10), C.rot, g, 0.1, FH - 0.6, -0.6);
    fur(g, 'tisch', 0.1, -0.6, FL + 0.52);
    fur(g, 'stuhl', 0.1 - 0.95, -0.6, FL + 0.32, Math.PI / 2); fur(g, 'stuhl', 0.1 + 0.95, -0.6, FL + 0.32, -Math.PI / 2); fur(g, 'stuhl', 0.1, -0.6 - 0.85, FL + 0.32, 0);
    fur(g, 'vase', ix - 0.55, -iz + 0.5, FL + 1.72);
  }
  // ---- Länder-Normen ----
  const nr = ++houseNr;
  plaque(g, dx + 1.05, FL + 1.55, d / 2 + 0.015, o.crooked ? 'LN 0815: NICHT NORMGERECHT' : 'LN 0815 · GEPRÜFT', o.crooked ? { w: 0.6, h: 0.22, bg: '#F6F3EA', fg: '#C8302C' } : { w: 0.48, h: 0.18, bg: '#F6F3EA', fg: '#2F4E8C' });
  if (o.inner !== 'stall') {
    if (LAND === 'CH') {
      mesh(B(0.42, 0.5, 0.24), ['#C8302C', '#E8B83A', '#3E7FB8', '#3F7A3A'][nr % 4], g, dx - 1.15, FL + 1.1, d / 2 + 0.13, { ol: 0.02 });
      mesh(B(0.3, 0.03, 0.02), C.tinte, g, dx - 1.15, FL + 1.25, d / 2 + 0.26, { shadow: false });
      if (wood) { // Holzbeige an der Seitenwand
        const sx = -(w / 2 + 0.38), n = Math.floor((d - 2) / 0.24);
        for (let r = 0; r < 4; r++) for (let k = 0; k < n; k++) mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.55, 6), k % 3 ? '#A9764A' : '#8A5C36', g, sx, 0.75 + r * 0.21, -d / 2 + 1 + k * 0.24 + (r % 2) * 0.1, { rz: Math.PI / 2, shadow: false });
        mesh(B(0.75, 0.06, d - 1.6), C.dach, g, sx, 1.7, 0.1); box(g, sx, 0.1, 0.3, (d - 2) / 2, -1, 1.55);
      }
      if (nr % 3 === 1) { mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), C.weiss, up, w / 2 - 0.4, FH + 1.0, d / 2 + 0.6, { rx: 0.6, shadow: false }); flagCloth(up, w / 2 - 0.4, FH + 1.55, d / 2 + 1.25, 'CH', 0.8, Math.PI / 2); }
    } else if (LAND === 'DE') {
      plaque(g, dx - 1.05, FL + 1.9, d / 2 + 0.015, String(nr), { w: 0.34, h: 0.26, bg: '#1F4E9C', fg: '#FFFFFF' });
      ['tonneGrau', 'tonneBraun', 'tonneGelb', 'tonneBlau'].forEach((k, i) => fur(g, k, dx + 1.7 + i * 0.78, d / 2 + 1.0, null));
      fur(g, 'zwerg', -w / 4, d / 2 + 2.2, null); if (nr % 2) fur(g, 'zwerg', -w / 4 - 0.8, d / 2 + 2.4, null);
      const zf = d / 2 + 3.3; jaegerzaun(root, [w2(g, -w / 2 - 0.4, zf), w2(g, dx - 1.0, zf)]); jaegerzaun(root, [w2(g, dx + 1.0, zf), w2(g, w / 2 + 0.4, zf)]);
      mesh(B(0.7, 1.1, d + 1.5), C.gruen, g, w / 2 + 0.9, 0.5, 0.8, { ol: 0.03 }); box(g, w / 2 + 0.9, 0.8, 0.35, (d + 1.5) / 2, -1, 1.05);
      if (DIA === 'S') plaque(g, dx, FL + 2.42, d / 2 + 0.02, 'KEHRWOCHE', { w: 0.9, h: 0.2, bg: '#C8302C', fg: '#FFFFFF' });
    } else {
      if (o.gemeindebau) plaque(up, 0, h - 0.7, d / 2 + 0.015, 'ERBAUT VON DER GEMEINDE · 1928', { w: Math.min(w * 0.85, 6), h: 0.36, bg: '#E2B44C', fg: '#5A3A24' });
      if (nr % 3 === 1 || o.gemeindebau) { mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), C.weiss, up, w / 2 - 0.4, FH + 1.0, d / 2 + 0.6, { rx: 0.6, shadow: false }); flagCloth(up, w / 2 - 0.4, FH + 1.55, d / 2 + 1.25, 'AT', 0.6, Math.PI / 2); }
    }
  }
  HOUSES.push({ id, g, up, x: g.position.x, z: g.position.z, rot: g.rotation.y, hw: w / 2 - 0.05, hd: d / 2 - 0.05, y0: g.position.y + FL - 0.4, y1: g.position.y + FH, door: w2(g, dx, d / 2 + 2.6), front: w2(g, dx, d / 2 + 6), balcony: balc && { x: w2(g, balc.lx, balc.lz)[0], z: w2(g, balc.lx, balc.lz)[1], y: g.position.y + balc.y }, roofY: g.position.y + h + rh, wins: [w2(g, -w / 4, d / 2 + 0.5), w2(g, w / 4, d / 2 + 0.5)].map(([x, z]) => ({ x, z, y: g.position.y + 2.1 })) });
  return g;
}

// ---------------- Kleinzeug ----------------
function fence(root, pts, col = C.holzHell) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 1.6), a = Math.atan2(bx - ax, bz - az);
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, y = terrainY(x, z); mesh(B(0.14, 1, 0.14), col, root, x, y + 0.5, z); }
    for (const hy of [0.45, 0.85]) { const mx = (ax + bx) / 2, mz = (az + bz) / 2; const m = mesh(B(0.07, 0.1, L), col, root, mx, (terrainY(ax, az) + terrainY(bx, bz)) / 2 + hy, mz, { ry: a }); }
    addBox({ x: (ax + bx) / 2, z: (az + bz) / 2, rot: a, hx: 0.1, hz: L / 2, y0: terrainY((ax + bx) / 2, (az + bz) / 2) - 1, y1: terrainY((ax + bx) / 2, (az + bz) / 2) + 1, trip: true });
  }
}
function lamp(root, x, z) { const y = terrainY(x, z); mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 6), C.tinte, root, x, y + 1.7, z); mesh(B(0.45, 0.5, 0.45), C.tinte, root, x, y + 3.5, z); mesh(B(0.32, 0.36, 0.32), toon(PAL.lampe, { emissive: PAL.lampe, emissiveIntensity: 0.4 }), root, x, y + 3.5, z, { shadow: false }); addBox({ circle: true, x, z, r: 0.15, y0: y - 1, y1: y + 3.6 }); }
function bench(root, x, z, rot) { const g = place(root, x, z, rot); mesh(B(1.8, 0.1, 0.5), C.holzHell, g, 0, 0.5, 0); mesh(B(1.8, 0.4, 0.08), C.holzHell, g, 0, 0.85, -0.22); for (const s of [-0.75, 0.75]) mesh(B(0.08, 0.5, 0.45), C.tinte, g, s, 0.25, 0); box(g, 0, 0, 0.9, 0.25, -0.5, 0.55, { trip: true }); }
function flowers(root, x, z, n, R) { for (let i = 0; i < n; i++) { const a = R() * 6.28, r = R() * 2.2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; mesh(new THREE.IcosahedronGeometry(0.12, 0), [C.rot, C.rosa, '#F2C230', C.weiss, C.lila][i % 5], root, px, terrainY(px, pz) + 0.25, pz, { shadow: false }); } }
function rock(root, x, z, s, trip) { const y = terrainY(x, z); const m = mesh(new THREE.DodecahedronGeometry(s, 0), C.fels, root, x, y + s * 0.35, z, { ol: 0.04 }); m.scale.y = 0.6; m.rotation.y = x; addBox({ circle: true, x, z, r: s * 0.85, y0: y - 1, y1: y + s * 0.7, trip: !!trip }); }
function sign(root, x, z, rot, txt) {
  const g = place(root, x, z, rot); mesh(B(0.12, 2.2, 0.12), C.holz, g, 0, 1.1, 0);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const c = cv.getContext('2d'); c.fillStyle = C.weiss; c.fillRect(0, 0, 256, 64); c.strokeStyle = C.tinte; c.lineWidth = 6; c.strokeRect(3, 3, 250, 58); c.fillStyle = C.tinte; let fs = 30; c.font = `bold ${fs}px sans-serif`; while (c.measureText(txt).width > 236 && fs > 12) { fs -= 2; c.font = `bold ${fs}px sans-serif`; } c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 128, 34);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: t })); p.position.set(0, 1.9, 0.07); p.userData.keep = true; g.add(p);
  const p2 = p.clone(); p2.userData = { keep: true }; p2.rotation.y = Math.PI; p2.position.z = -0.07; g.add(p2);
  box(g, 0, 0, 0.08, 0.08, -1, 2.2);
}

// ---------------- Spassplätze ----------------
function trampoline(root, x, z, r = 1.6) {
  const y = terrainY(x, z), g = place(root, x, z, 0, y);
  mesh(new THREE.TorusGeometry(r, 0.12, 6, 20), C.blau, g, 0, 0.7, 0, { rx: Math.PI / 2 });
  const mat = mesh(new THREE.CylinderGeometry(r - 0.05, r - 0.05, 0.05, 20), C.tinte, g, 0, 0.68, 0); mat.userData.keep = true;
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; mesh(B(0.08, 0.7, 0.08), C.tinte, g, Math.cos(a) * r, 0.35, Math.sin(a) * r); }
  const o = addBox({ circle: true, x, z, r, y0: y - 1, y1: y + 0.7, bouncy: 15 });
  SPOTS.trampolines.push({ x, z, y: y + 0.7, r, mesh: mat, k: 0, box: o });
}
function cannon(root, x, z, rot, power, pitch) {
  const g = place(root, x, z, rot);
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.15, 12), C.holz, g, s * 0.65, 0.6, 0, { rz: Math.PI / 2, ol: 0.03 });
  const barrel = new THREE.Group(); barrel.position.y = 1.0; barrel.rotation.x = -pitch; g.add(barrel);
  mesh(new THREE.CylinderGeometry(0.42, 0.55, 2.6, 14), C.tinte, barrel, 0, 0, 0.9, { rx: Math.PI / 2, ol: 0.04 });
  mesh(new THREE.TorusGeometry(0.44, 0.08, 6, 14), C.ocker, barrel, 0, 0, 2.2);
  box(g, 0, 0, 0.8, 0.8, -1, 0.9);
  const dir = new THREE.Vector3(Math.sin(rot) * Math.cos(pitch), Math.sin(pitch), Math.cos(rot) * Math.cos(pitch));
  const mouth = new THREE.Vector3(x, g.position.y + 1, z).addScaledVector(dir, 2.5);
  SPOTS.cannons.push({ x, z, y: g.position.y, dir, mouth, power, barrel });
}
function kegelbahn(root, x, z, rot) {
  const g = place(root, x, z, rot, terrainY(x, z) + 0.02);
  mesh(B(2.6, 0.12, 20), C.holzHell, g, 0, 0.05, 0);
  for (const s of [-1, 1]) { mesh(B(0.3, 0.35, 20), C.holz, g, s * 1.45, 0.17, 0); box(g, s * 1.45, 0, 0.15, 10, -1, 0.35); }
  mesh(B(3.2, 1.6, 0.3), C.holz, g, 0, 0.8, -10.5); box(g, 0, -10.5, 1.6, 0.15, -1, 1.6);
  box(g, 0, 0, 1.3, 10, -1, 0.11);
  const [px, pz] = w2(g, 0, -7.5);
  SPOTS.zones.push({ kind: 'kegel', x: px, z: pz, rot, r: 2.5 });
  sign(root, ...w2(g, 2.4, 9), rot, 'KEGELBAHN');
  return w2(g, 0, 8);
}

// ---------------- Kirche, Brunnen, Steg, Turm ----------------
function church(root, x, z, rot) {
  const g = place(root, x, z, rot, terrainY(x, z) + 0.05);
  mesh(B(7, 6, 11), C.putz, g, 0, 3, 0, { ol: 0.05 }); box(g, 0, 0, 3.5, 5.5, -1, 5.8);
  for (const s of [-1, 1]) { mesh(B(5.2, 0.25, 12.2), C.dach2, g, s * 2.1, 7.3, 0, { rz: -s * 0.72, ol: 0.04 }); ramp(g, s * 2.1, 0, 6.1, 2.1, 5.8, 9.0, s > 0 ? -Math.PI / 2 : Math.PI / 2); }
  const tri = new THREE.Shape(); tri.moveTo(-3.5, 0); tri.lineTo(3.5, 0); tri.lineTo(0, 3.1); tri.closePath();
  for (const s of [-1, 1]) mesh(new THREE.ShapeGeometry(tri), toon(C.putz, { side: THREE.DoubleSide }), g, 0, 6, s * 5.51);
  // Turm
  mesh(B(3.2, 13, 3.2), C.putz, g, 0, 6.5, 6.6, { ol: 0.05 }); box(g, 0, 6.6, 1.6, 1.6, -1, 13);
  mesh(new THREE.ConeGeometry(2.5, 5.5, 4), C.dach2, g, 0, 15.7, 6.6, { ry: Math.PI / 4, ol: 0.05 });
  for (const s of [0, 1, 2, 3]) { const a = s * Math.PI / 2; mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 14), C.weiss, g, Math.sin(a) * 1.64, 10.6, 6.6 + Math.cos(a) * 1.64, { rx: Math.PI / 2, ry: a, shadow: false }); }
  mesh(B(3.26, 1.6, 1.4), '#2B3A45', g, 0, 11.9, 6.6, { shadow: false }); mesh(B(1.4, 1.6, 3.26), '#2B3A45', g, 0, 11.9, 6.6, { shadow: false });
  const bell = mesh(new THREE.CylinderGeometry(0.35, 0.7, 0.9, 12, 1, true), toon(C.ocker, { side: THREE.DoubleSide }), g, 0, 11.6, 6.6); bell.userData.keep = true;
  mesh(B(1.4, 2.4, 0.1), '#5A3A24', g, 0, 1.2, 8.25);
  box(g, 0, 8.5, 1, 0.4, -1, 0.25, { trip: true }); mesh(B(2, 0.25, 0.8), C.fels, g, 0, 0.12, 8.5);
  for (let k = -2; k <= 2; k++) for (const s of [-1, 1]) { mesh(B(0.1, 2, 0.9), '#2B3A45', g, s * 3.52, 3.4, k * 2, { shadow: false }); }
  // Glockenseil: E zum Läuten
  const [bx, bz] = w2(g, 1.2, 8.6); SPOTS.bells.push({ x: bx, z: bz, bell, t: 0 });
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 4), C.holzHell, root, bx, terrainY(bx, bz) + 1.6, bz);
  mesh(new THREE.SphereGeometry(0.1, 6, 4), C.rot, root, bx, terrainY(bx, bz) + 0.45, bz);
  return g;
}
function fountain(root, x, z) {
  const y = terrainY(x, z), g = place(root, x, z, 0, y);
  mesh(new THREE.CylinderGeometry(2.6, 2.7, 0.7, 20, 1, true), toon(C.fels, { side: THREE.DoubleSide }), g, 0, 0.35, 0, { ol: 0.04 });
  mesh(new THREE.TorusGeometry(2.6, 0.18, 6, 24), C.fels, g, 0, 0.7, 0, { rx: Math.PI / 2 });
  const wa = mesh(new THREE.CircleGeometry(2.5, 20), toon(C.wasser), g, 0, 0.5, 0, { rx: -Math.PI / 2, shadow: false });
  mesh(new THREE.CylinderGeometry(0.3, 0.4, 2.2, 10), C.fels, g, 0, 1.1, 0, { ol: 0.03 });
  mesh(new THREE.SphereGeometry(0.5, 10, 6), C.fels, g, 0, 2.3, 0);
  // Rand als Ring aus Stolperkanten
  for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28; addBox({ x: x + Math.cos(a) * 2.6, z: z + Math.sin(a) * 2.6, rot: -a, hx: 0.2, hz: 0.75, y0: y - 1, y1: y + 0.75, trip: true }); }
  addBox({ circle: true, x, z, r: 0.45, y0: y - 1, y1: y + 2.6 });
  addBox({ circle: true, x, z, r: 2.4, y0: y - 1, y1: y + 0.15 });
  SPOTS.zones.push({ kind: 'brunnen', x, z, r: 2.4, y: y + 0.5 });
}
function pier(root, x, z, rot, len) {
  const g = place(root, x, z, rot, 0.9);
  mesh(B(2.6, 0.2, len), C.holzHell, g, 0, 0, len / 2);
  for (let k = 0; k <= len; k += 3) for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.14, 0.14, 4, 6), C.holz, g, s * 1.2, -1.8, k);
  box(g, 0, len / 2, 1.3, len / 2, -0.3, 0.1);
  for (let k = 0.5; k < len; k += 0.7) mesh(B(2.62, 0.02, 0.05), '#8B6440', g, 0, 0.11, k, { shadow: false });
  // Sprungbrett
  mesh(B(0.7, 0.1, 3), C.weiss, g, 0, 0.6, len + 1); mesh(B(0.8, 0.6, 0.5), C.blau, g, 0, 0.3, len - 0.2);
  ramp(g, 0, len + 1, 0.35, 1.5, 0.45, 0.75, Math.PI, { bouncy: 9 });
  return g;
}
function tower(root, x, z) {
  const y = terrainY(x, z), g = place(root, x, z, 0.3, y);
  const H = 7;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(B(0.3, H, 0.3), C.holz, g, sx * 1.6, H / 2, sz * 1.6);
  mesh(B(4, 0.25, 4), C.holzHell, g, 0, H, 0); box(g, 0, 0, 2, 2, H - 0.2, H + 0.12);
  for (const s of [-1, 1]) { if (s > 0) { mesh(B(4, 0.9, 0.1), C.holzHell, g, 0, H + 0.6, s * 2); box(g, 0, s * 2, 2, 0.06, H, H + 1.05); } else for (const q of [-1, 1]) { mesh(B(1.3, 0.9, 0.1), C.holzHell, g, q * 1.35, H + 0.6, -2); box(g, q * 1.35, -2, 0.65, 0.06, H, H + 1.05); } mesh(B(0.1, 0.9, 4), C.holzHell, g, s * 2, H + 0.6, 0); box(g, s * 2, 0, 0.06, 2, H, H + 1.05); }
  mesh(new THREE.ConeGeometry(3.2, 1.6, 4), C.rot, g, 0, H + 2.8, 0, { ry: Math.PI / 4, ol: 0.04 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(B(0.15, 2, 0.15), C.holz, g, sx * 1.9, H + 1.1, sz * 1.9);
  // Treppe als Rampe mit Stufen-Optik, führt von -z auf die Plattform; unten auf dem Hang aufgesetzt
  const [bx0, bz0] = w2(g, 0, -10.4), yb = terrainY(bx0, bz0) - y, steps = 16;
  for (let k = 0; k < steps; k++) { const t = (k + 1) / steps, sy = yb + (H - yb) * t; mesh(B(1.2, 0.12, 8.4 / steps + 0.05), C.holzHell, g, 0, sy - 0.06, -10.4 + (k + 0.5) * 8.4 / steps); mesh(B(0.12, Math.max(0.1, sy - yb * (1 - 0) - 0.06 + 0.5), 0.12), C.holz, g, 0.55, (sy + yb) / 2 - 0.2, -10.4 + (k + 0.5) * 8.4 / steps, { shadow: false }); }
  for (const s of [-1, 1]) mesh(B(0.12, 0.12, Math.hypot(8.4, H - yb)), C.holz, g, s * 0.65, (H + yb) / 2 + 0.9, -6.2, { rx: -Math.atan2(H - yb, 8.4) });
  ramp(g, 0, -6.2, 0.6, 4.2, yb, H, 0);
}
function barn(root, x, z, rot) {
  const g = chalet(root, x, z, rot, { w: 10, d: 12, h: 5, roofH: 3.2, balcony: false, doorCol: C.rot, shutter: C.weiss, inner: 'stall' });
  // Heuballen davor kommen als Requisiten
  return g;
}
function busstop(root, x, z, rot) {
  const g = place(root, x, z, rot);
  mesh(B(3, 0.12, 1.4), C.ocker, g, 0, 2.4, 0, { ol: 0.03 }); for (const s of [-1, 1]) mesh(B(0.1, 2.4, 0.1), C.tinte, g, s * 1.4, 1.2, -0.6);
  mesh(B(3, 1.6, 0.06), toon('#BFD8E6', { transparent: true, opacity: 0.5 }), g, 0, 1.4, -0.65, { shadow: false });
  box(g, 0, -0.65, 1.5, 0.05, -1, 2.4);
  mesh(B(2.2, 0.08, 0.45), C.holzHell, g, 0, 0.5, -0.35); box(g, 0, -0.35, 1.1, 0.22, -1, 0.54, { trip: true });
  sign(root, ...w2(g, 1.9, 0.4), rot, W('haltestelle'));
  SPOTS.zones.push({ kind: 'bus', x: w2(g, 0, 2.5)[0], z: w2(g, 0, 2.5)[1], r: 4 });
}
function kiosk(root, x, z, rot) {
  const g = place(root, x, z, rot);
  mesh(B(4, 2.6, 3), C.blau, g, 0, 1.3, 0, { ol: 0.04 }); box(g, 0, 0, 2, 1.5, -1, 2.6);
  for (let k = -3; k <= 3; k++) mesh(B(0.6, 0.12, 1.2), k % 2 ? C.weiss : C.rot, g, k * 0.6, 2.9, 1.7, { rx: 0.35 });
  mesh(B(4.2, 0.12, 1), C.holzHell, g, 0, 1.0, 1.9); box(g, 0, 1.9, 2.1, 0.5, -1, 1.06);
  plaque(g, 0, 2.3, 1.52, W('kiosk'), LAND === 'AT' ? { w: 2.2, h: 0.5, bg: '#C8102E', fg: '#FFFFFF' } : { w: 2.2, h: 0.5 });
}

// ---------------- Aufbau ----------------
export function buildVillage(scene) {
  const root = new THREE.Group(), R = rng(31);
  // Dorfplatz-Pflaster
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(15, 40), toon('#C9BFA9')); plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, terrainY(0, 0) + 0.05, 0); plaza.receiveShadow = true; root.add(plaza);
  for (let i = 0; i < 90; i++) { const a = R() * 6.28, r = 2.8 + R() * 11.5; const m = mesh(B(0.5, 0.02, 0.35), '#B5AA93', root, Math.cos(a) * r, terrainY(0, 0) + 0.07, Math.sin(a) * r, { ry: R() * 3, shadow: false }); }
  fountain(root, 0, 0);
  // Häuserring um den Platz (Türen zum Platz)
  // Österreich: zwei Häuser werden zum ocker Gemeindebau. Das Haus bei (-8, 22) ist schief (Frau Lineal steht davor).
  const GB = LAND === 'AT' ? { wall: '#E2B44C', h: 8.6, w: 9, shutter: '#F6F3EA', roof: '#9A4A32', balcony: false, gemeindebau: true } : {};
  const H = [[-22, -6, 0, { stairs: true }], [-20, 12, 0, { wood: false, shutter: C.gruen, inner: 'laden' }], [-8, 22, 0, { crooked: true, tilt: 0.035 }], [10, 22, 0, Object.assign({ wood: false, h: 6.6, shutter: C.blau, inner: 'wohnung' }, GB)], [22, 10, 0, {}], [22, -9, 0, Object.assign({ wood: false, shutter: C.rot, h: 6.6 }, GB)], [8, -24, 0, { wood: false, w: 10, d: 9, h: 6.8, inner: 'amt', balcony: false, shutter: C.blau, roof: C.dach2 }], [-46, -12, 0, {}], [-44, 18, 0, { wood: false }], [44, -16, 0, {}], [46, 14, 0, { wood: false, shutter: C.gruen }], [-14, 46, 0, {}], [24, 46, 0, {}], [30, -44, 0, { wood: false }]];
  for (const [x, z, , o] of H) { const rot = Math.atan2(-x, -z); chalet(root, x, z, rot, o); if (o.crooked) { const [sx, sz] = HOUSES[HOUSES.length - 1].door; SPOTS.schief = { x: sx, z: sz, hx: x, hz: z }; } }
  // ---- Job-Orte ----
  { // Post-Schild am Haus (22, -9)
    const P = HOUSES[5]; sign(root, P.door[0] + 2.5, P.door[1], Math.atan2(-22, 9), W('post'));
    // Kehrichtwagen mit offener Mulde und Altglas-Container
    const kx = -14, kz = -12, kr = 0.55, g = place(root, kx, kz, kr);
    mesh(B(2.4, 1.6, 2.2), '#E8B83A', g, 0, 1.5, 3.2, { ol: 0.04 }); mesh(B(2.3, 0.7, 0.05), '#2B3A45', g, 0, 1.8, 4.32, { shadow: false });
    for (const [wx, wz] of [[-1.2, 3], [1.2, 3], [-1.2, -1.6], [1.2, -1.6]]) mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12), C.tinte, g, wx, 0.45, wz, { rz: Math.PI / 2 });
    mesh(B(2.6, 0.2, 5), '#5E6468', g, 0, 0.8, -0.4); for (const sx of [-1, 1]) { mesh(B(0.15, 1.6, 5), '#E8B83A', g, sx * 1.25, 1.7, -0.4); box(g, sx * 1.25, -0.4, 0.08, 2.5, -1, 2.5); }
    mesh(B(2.6, 1.6, 0.15), '#E8B83A', g, 0, 1.7, -2.85); box(g, 0, -2.85, 1.3, 0.08, -1, 2.5); box(g, 0, 2.1, 1.3, 0.08, -1, 2.5); box(g, 0, -0.4, 1.2, 2.4, -1, 0.9); box(g, 0, 3.2, 1.2, 1.1, -1, 2.3);
    plaque(g, 1.34, 1.9, -0.4, W('muellJob').toUpperCase(), { w: 2.6, h: 0.4, ry: Math.PI / 2, bg: '#E8B83A' });
    const [mx, mz] = w2(g, 0, -0.4); SPOTS.kwagen = { x: mx, z: mz, rot: kr, hx: 1.15, hz: 2.4, y0: g.position.y + 0.8, y1: g.position.y + 3 };
    const ag = place(root, kx - 4.5, kz + 1.5, kr); mesh(new THREE.CylinderGeometry(0.9, 1, 1.6, 12), '#3F7A3A', ag, 0, 0.8, 0, { ol: 0.04 }); mesh(new THREE.ConeGeometry(0.95, 0.5, 12), '#3F7A3A', ag, 0, 1.85, 0);
    for (let k = 0; k < 3; k++) mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 8), C.tinte, ag, Math.cos(k * 2.1) * 0.6, 1.95, Math.sin(k * 2.1) * 0.6, { shadow: false });
    plaque(ag, 0, 1.0, 1.0, W('glas').toUpperCase(), { w: 1.2, h: 0.3, bg: '#3F7A3A', fg: '#FFFFFF' }); box(ag, 0, 0, 0.7, 0.7, -1, 1.7);
    SPOTS.altglas = { x: ag.position.x, z: ag.position.z, r: 1.6, y: ag.position.y };
    // Zügelwagen vor dem Haus mit Treppe
    const Z = HOUSES[0], [fx, fz] = Z.front, zr = Z.rot + Math.PI / 2, zg = place(root, fx, fz, zr);
    mesh(B(2.4, 2.4, 1.8), C.weiss, zg, 0, 1.6, 3.4, { ol: 0.04 }); mesh(B(2.3, 0.9, 0.05), '#2B3A45', zg, 0, 2.1, 4.31, { shadow: false });
    mesh(B(2.6, 0.2, 5.2), '#5E6468', zg, 0, 0.75, -0.3); for (const sx of [-1, 1]) { mesh(B(0.12, 2.2, 5.2), '#2F4E8C', zg, sx * 1.25, 1.95, -0.3); box(zg, sx * 1.25, -0.3, 0.07, 2.6, -1, 3); }
    mesh(B(2.6, 2.2, 0.12), '#2F4E8C', zg, 0, 1.95, 2.4); box(zg, 0, 2.4, 1.3, 0.07, -1, 3); box(zg, 0, -0.3, 1.2, 2.5, -1, 0.85); box(zg, 0, 3.4, 1.2, 0.9, -1, 2.8);
    mesh(B(2.4, 0.08, 2.4), '#9AA3A8', zg, 0, 0.45, -3.9, { rx: -0.35 }); ramp(zg, 0, -3.9, 1.2, 1.2, 0, 0.85, 0);
    for (const [wx, wz] of [[-1.2, 3], [1.2, 3], [-1.2, -1.6], [1.2, -1.6]]) mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12), C.tinte, zg, wx, 0.45, wz, { rz: Math.PI / 2 });
    plaque(zg, 1.32, 2.2, -0.3, 'ZÜGELBLITZ', { w: 2.4, h: 0.45, ry: Math.PI / 2, bg: '#2F4E8C', fg: '#FFFFFF' });
    SPOTS.zwagen = { x: zg.position.x + Math.sin(zr) * -0.3, z: zg.position.z + Math.cos(zr) * -0.3, rot: zr, hx: 1.15, hz: 2.5, y0: zg.position.y + 0.75, y1: zg.position.y + 3.2 };
    // Hydrant
    const [hx, hz] = [Z.front[0] + 4, Z.front[1] - 3]; mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.9, 10), C.rot, root, hx, terrainY(hx, hz) + 0.45, hz, { ol: 0.03 }); mesh(new THREE.SphereGeometry(0.24, 10, 6), C.rot, root, hx, terrainY(hx, hz) + 0.9, hz); addBox({ circle: true, x: hx, z: hz, r: 0.25, y0: terrainY(hx, hz) - 1, y1: terrainY(hx, hz) + 1, trip: true });
    SPOTS.hydrant = { x: hx, z: hz, y: terrainY(hx, hz) + 0.7 };
    // Bushaltestellen-Fahrplan: Haltestelle + drei Halte an der Ringstrasse
    SPOTS.busStops = [{ n: 'Dorfplatz Süd', x: 3, z: 35 }, { n: 'Kegelbahn', x: 33, z: -2 }, { n: 'Kirche', x: 2, z: -33 }, { n: 'Bauernhof', x: -33, z: 4 }];
    for (const b of SPOTS.busStops.slice(1)) { const y = terrainY(b.x, b.z); mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), C.tinte, root, b.x + 3.6, y + 1.2, b.z); mesh(B(0.6, 0.6, 0.06), '#E8B83A', root, b.x + 3.6, y + 2.3, b.z); plaque(root, b.x + 3.6, y + 2.3, b.z + 0.035, 'H', { w: 0.5, h: 0.5, bg: '#E8B83A', fg: '#2F4E8C' }); }
    SPOTS.kiosk = { x: 12, z: 7 };
  }
  // Fahne auf dem Dorfplatz und Länder-Eigenheiten
  flagpole(root, -6, -9.5, LAND, 8, LAND === 'CH' ? 1.5 : 1.2);
  if (LAND === 'AT') { marterl(root, 37, 8, -1.4); marterl(root, -36, -12, 1.3); marterl(root, -8, 37, 3.0); }
  if (LAND === 'DE' && DIA !== 'S') sign(root, 7, -12, -0.5, 'RUHEZEIT 13–15 UHR');
  if (LAND === 'DE' && DIA === 'S') sign(root, 7, -12, -0.5, 'KEHRWOCHE BEACHTEN');
  if (LAND === 'CH') sign(root, 7, -12, -0.5, 'NUR GEBÜHRENSÄCKE');
  church(root, -10, -26, Math.atan2(10, 26) + Math.PI);
  kiosk(root, 12, 7, Math.atan2(-12, -7));
  busstop(root, 3, 38, 0);
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28 + 0.3; lamp(root, Math.cos(a) * 16, Math.sin(a) * 16); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + 0.6; bench(root, Math.cos(a) * 12.5, Math.sin(a) * 12.5, -a - Math.PI / 2); }
  for (let i = 0; i < 14; i++) { const a = R() * 6.28, r = 17 + R() * 12; flowers(root, Math.cos(a) * r, Math.sin(a) * r, 8, R); }
  // Spielplatz mit Trampolinen
  trampoline(root, -26, 30, 1.8); trampoline(root, -31, 27, 1.5); trampoline(root, -24, 35.5, 1.3);
  sign(root, -20, 28, 0.6, 'SPIELPLATZ');
  // Kegelbahn
  const kegelStart = kegelbahn(root, 40, -2, Math.PI / 2 + 0.05);
  // Bauernhof im Westen
  barn(root, -92, 40, 0.4); chalet(root, -104, 18, 1.2, {});
  fence(root, [[-80, 46], [-74, 60], [-90, 70], [-104, 60], [-100, 48]]);
  // Strand im Süden mit Steg
  pier(root, 18, 116, 0.15, 18);
  sign(root, 12, 108, 0.2, 'BADESTRAND');
  // Aussichtsturm mit Kanone auf dem grossen Hügel
  tower(root, 90, -80);
  cannon(root, 84, -72, Math.atan2(-84, 72), 46, 0.62);   // Richtung Dorf
  cannon(root, 20, 104, 0.1, 24, 0.75);                              // am Strand: aufs Meer
  sign(root, 80, -68, 0.8, 'KANONE');
  // Wegweiser
  sign(root, 30, -22, -0.6, 'AUSSICHT');
  sign(root, -30, 4, 1.6, 'BAUERNHOF');
  sign(root, 4, 30, 0, 'STRAND');
  // Felsen, einige als Stolpersteine auf Wegen
  for (let i = 0; i < 40; i++) { const a = R() * 6.28, r = 55 + R() * 70, x = Math.cos(a) * r, z = Math.sin(a) * r; if (terrainY(x, z) > 1.5) rock(root, x, z, 0.4 + R() * 1.3); }
  for (const [x, z] of [[2, 50], [-50, 7], [60, -55], [0, -33.5], [-28, 22]]) rock(root, x, z, 0.28, true);
  // Startpunkte
  SPOTS.spawns.push([0, 6], [-3, 7], [3, 7], [-6, 5], [6, 5], [-2, 9.5], [2, 9.5], [0, -6]);
  SPOTS.kegelStart = kegelStart;
  // Neue Gebiete der grossen Karte
  const regions = buildRegions({ mesh, place, box, ramp, sign, chalet, plaque, lamp, bench, rock, fence, flagpole, barn, B }, SPOTS);
  if (SPOTS.caveRoof) { const c = SPOTS.caveRoof; HOUSES.push({ id: 'cave', up: c.roof, x: c.x, z: c.z, rot: 0, hw: c.hw, hd: c.hd, y0: c.y0, y1: c.y1, cave: true }); }
  if (SPOTS.bunkerRoof) { const c = SPOTS.bunkerRoof; HOUSES.push({ id: 'bunker', up: c.roof, x: c.x, z: c.z, rot: 0, hw: c.hw, hd: c.hd, y0: c.y0, y1: c.y1, cave: true, bunker: true }); }
  // Obergeschosse einzeln zusammenführen, damit man sie pro Haus ausblenden kann
  root.updateMatrixWorld(true); for (const rg of regions) rg.updateMatrixWorld(true);
  for (const h of HOUSES) { const m = bake(h.up); h.up.removeFromParent(); h.up = m; }
  const baked = bake(root);
  scene.add(baked);
  for (const h of HOUSES) { scene.add(h.up); CHUNKS.push({ mesh: h.up, x: h.x, z: h.z, far: 330 }); }
  for (const rg of regions) { rg.updateMatrixWorld(true); const m = bake(rg); scene.add(m); const [cx, cz] = rg.userData.center; CHUNKS.push({ mesh: m, x: cx, z: cz, far: rg.userData.far }); }
  return baked;
}
