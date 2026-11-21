// Neue Gebiete der grossen Karte. Jedes Gebiet ist eine eigene Gruppe (wird einzeln zusammengeführt und nach Sichtweite ein-/ausgeblendet).
// Bewegte Teile (Seilbahn-Kabine, Fähre, Kran-Arm, Leuchtturm-Licht) bleiben einzeln und werden in main.js bewegt.
import * as THREE from 'three';
import { C, SEILBAHN, FERRY, HARBOR, PEAKS, CAVE, BUNKER, LOCKS, ROADS, FLATS, HILLS, landK, forestK, roadDist } from './world.js';
import { terrainY, addBox, SEA } from './solid.js';
import { toon } from './toon.js';
import { rng } from './palette.js';

export const RIDES = [];      // Seilbahn und Fähre: { kind, pts, cabin, period, ... }
export const ANIM = [];       // einfache Drehteile: { obj, axis, speed }

export function buildRegions(H, SPOTS) {
  const { mesh, place, box, ramp, sign, chalet, plaque, lamp, bench, rock, fence, flagpole, B } = H;
  const regions = [];
  const R = rng(101);
  const region = (x, z, far = 700) => { const g = new THREE.Group(); g.userData.center = [x, z]; g.userData.far = far; regions.push(g); return g; };
  const prop = (kind, x, z, n = 1, sp = 1.5) => { for (let i = 0; i < n; i++) SPOTS.furniture.push({ kind, x: x + (R() - 0.5) * sp * 2, z: z + (R() - 0.5) * sp * 2 }); };
  const duck = (x, y, z) => SPOTS.ducks.push([x, y ?? terrainY(x, z) + 0.25, z]);
  const stamp = (x, y, z) => SPOTS.stamps.push([x, y ?? terrainY(x, z) + 1.2, z]);

  // ================= Seilbahn: Talstation → Bergstation =================
  {
    const g = region(-30, -245);
    const [ax, az] = SEILBAHN.a, [bx, bz] = SEILBAHN.b;
    const station = (x, z, rot, name) => {
      const s = place(g, x, z, rot);
      mesh(B(9, 0.4, 7), C.fels, s, 0, 0.2, 0); box(s, 0, 0, 4.5, 3.5, -1, 0.4);
      for (const [px, pz] of [[-4, -3], [4, -3], [-4, 3], [4, 3]]) { mesh(B(0.4, 6, 0.4), C.tinte, s, px, 3.2, pz); box(s, px, pz, 0.2, 0.2, -1, 6.2); }
      mesh(B(10, 0.4, 8), C.rot, s, 0, 6.4, 0, { ol: 0.04 }); mesh(B(10.4, 0.6, 0.3), C.weiss, s, 0, 6.9, 4);
      mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.5, 16), C.tinte, s, 0, 6.1, 0, { rx: 0 });  // Umlenkrad
      mesh(B(3, 3, 3), C.putz, s, 3, 1.9, -1.5, { ol: 0.03 }); box(s, 3, -1.5, 1.5, 1.5, -1, 3.4);  // Kassenhäuschen
      plaque(s, 0, 7.0, 4.17, name, { w: 4, h: 0.5, bg: C.rot, fg: '#FFFFFF' });
      return s;
    };
    const ya = terrainY(ax, az), yb = terrainY(bx, bz);
    station(ax, az, 0, 'TALSTATION'); station(bx, bz, Math.PI, 'BERGSTATION');
    // Stützen und Seil: Seilhöhe = Stationsdach, dazwischen mindestens 9 m über Boden
    const pts = [[ax, ya + 5.6, az]];
    const n = 6; for (let i = 1; i < n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, gy = terrainY(x, z), y = Math.max(ya + 5.6 + (yb - ya) * t, gy + 11); pts.push([x, y, z]);
      mesh(new THREE.CylinderGeometry(0.35, 0.6, y - gy + 1, 8), '#9AA3A8', g, x, gy + (y - gy) / 2, z, { ol: 0.03 }); mesh(B(5, 0.4, 0.6), '#9AA3A8', g, x, y + 0.3, z); addBox({ circle: true, x, z, r: 0.6, y0: gy - 1, y1: y }); }
    pts.push([bx, yb + 5.6, bz]);
    for (const off of [-1.6, 1.6]) for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1, z1] = pts[i], [x2, y2, z2] = pts[i + 1], L = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
      const m = mesh(new THREE.CylinderGeometry(0.05, 0.05, L, 4), C.tinte, g, x1 + off, (y1 + y2) / 2, (z1 + z2) / 2, { shadow: false });
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x2 - x1, y2 - y1, z2 - z1).normalize());
    }
    // Kabine (bewegt)
    const cab = new THREE.Group();
    mesh(B(2.6, 2.2, 2.2), C.rot, cab, 0, -3.2, 0, { ol: 0.04 }); mesh(B(2.64, 0.8, 2.24), '#BFD8E6', cab, 0, -2.8, 0, { shadow: false }); mesh(B(2.7, 0.15, 2.3), C.weiss, cab, 0, -2.15, 0);
    mesh(B(0.15, 2, 0.15), C.tinte, cab, 0, -1.1, 0); mesh(B(1.4, 0.3, 0.4), C.tinte, cab, 0, 0, 0);
    cab.traverse(o => { o.userData.keep = true; });
    RIDES.push({ kind: 'seilbahn', name: 'Seilbahn', pts: pts.map(p => [p[0] - 1.6, p[1], p[2]]), cabin: cab, oneWay: 32, wait: 8, seatY: -4.2, stations: [{ x: ax, z: az + 5.5 }, { x: bx, z: bz - 5.5 }] });
    sign(g, ax + 6, az + 8, 0, 'SEILBAHN');
  }

  // ================= Bergdorf =================
  {
    const g = region(-30, -350), cy = terrainY(-30, -350);
    const HS = [[-62, -338, 1.4], [-58, -370, 1.2], [4, -340, -1.5], [0, -372, -1.2], [-35, -385, 0.05], [-14, -318, 2.8]];
    for (const [x, z, r] of HS) chalet(g, x, z, r, { roof: C.schnee, h: 5.6, shutter: [C.rot, C.gruen, C.blau][(x * 7 & 3) % 3] });
    // Kapelle
    { const k = place(g, -48, -392, 0.3); mesh(B(5, 4.5, 7), C.putz, k, 0, 2.25, 0, { ol: 0.04 }); box(k, 0, 0, 2.5, 3.5, -1, 4.5);
      for (const s of [-1, 1]) { mesh(B(3.6, 0.2, 7.6), C.schnee, k, s * 1.5, 5.3, 0, { rz: -s * 0.8, ol: 0.03 }); ramp(k, s * 1.5, 0, 3.8, 1.45, 4.3, 6.4, s > 0 ? -Math.PI / 2 : Math.PI / 2); }
      mesh(B(1.6, 6, 1.6), C.putz, k, 0, 3, 4.2, { ol: 0.04 }); mesh(new THREE.ConeGeometry(1.3, 3, 4), C.tinte, k, 0, 7.5, 4.2, { ry: Math.PI / 4 }); box(k, 0, 4.2, 0.8, 0.8, -1, 6);
      mesh(B(1.2, 2, 0.1), '#5A3A24', k, 0, 1, 3.55); }
    // Schneemänner, Schlitten, Holzbeigen, Brunnen mit Eiszapfen
    for (const [x, z] of [[-24, -356], [-40, -342], [-8, -360]]) { const y = terrainY(x, z); mesh(new THREE.SphereGeometry(0.7, 10, 8), C.schnee, g, x, y + 0.6, z); mesh(new THREE.SphereGeometry(0.5, 10, 8), C.schnee, g, x, y + 1.5, z); mesh(new THREE.SphereGeometry(0.35, 10, 8), C.schnee, g, x, y + 2.2, z); mesh(new THREE.ConeGeometry(0.08, 0.4, 6), '#EE7A2C', g, x, y + 2.2, z + 0.4, { rx: Math.PI / 2 }); mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.4, 8), C.tinte, g, x, y + 2.6, z); addBox({ circle: true, x, z, r: 0.6, y0: y - 1, y1: y + 1.2, trip: true }); }
    { const y = terrainY(-30, -350); mesh(B(4, 0.8, 1.6), '#7A6A5A', g, -30, y + 0.4, -350); mesh(B(3.6, 0.1, 1.2), '#DDEEF4', g, -30, y + 0.7, -350); addBox({ x: -30, z: -350, rot: 0, hx: 2, hz: 0.8, y0: y - 1, y1: y + 0.8, trip: true }); for (let k = 0; k < 8; k++) mesh(new THREE.ConeGeometry(0.05, 0.3, 4), '#DDEEF4', g, -31.8 + k * 0.5, y + 0.05, -350.85, { rx: Math.PI }); }
    sign(g, -30, -326, Math.PI, 'BERGDORF');
    for (const [x, z] of [[-40, -330], [-18, -330], [-30, -365], [-46, -360], [-12, -352]]) lamp(g, x, z);
    for (const [x, z, r] of [[-26, -340, 0], [-36, -362, Math.PI]]) bench(g, x, z, r);
    prop('kiste', -20, -345, 3, 2); prop('ball', -36, -352, 2, 2);
    SPOTS.zones.push({ kind: 'bergdorf', x: -30, z: -350, r: 60 });
    SPOTS.vehicles.push(['kiste', -18, -334, 0], ['kiste', -42, -334, 0.2], ['traktor', -50, -350, 1.2]);
    stamp(-48, terrainY(-48, -392) + 8.6, -388); duck(-14, null, -318);
    // Gipfelkreuz auf dem höchsten Berg
    const [px, pz] = PEAKS[0]; let best = [px, pz, -99]; for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) { const x = px + i * 3, z = pz + j * 3, y = terrainY(x, z); if (y > best[2]) best = [x, z, y]; }
    { const [x, z, y] = best, k = region(x, z, 900); mesh(B(0.35, 4, 0.35), C.holz, k, x, y + 2, z); mesh(B(2, 0.35, 0.35), C.holz, k, x, y + 3, z); mesh(B(0.5, 0.4, 0.3), C.tinte, k, x + 0.4, y + 1.2, z); addBox({ circle: true, x, z, r: 0.3, y0: y - 1, y1: y + 4 }); stamp(x + 1.5, y + 1.2, z); duck(x - 1.4, y + 0.3, z + 0.8); SPOTS.gipfel = { x, z, y }; }
  }

  // ================= Hafenstadt =================
  {
    const g = region(420, -30);
    const qx = HARBOR.x0, qy = 2.4;
    // Kaimauer und Kai
    mesh(B(1.2, 9, HARBOR.z1 - HARBOR.z0 + 16), '#8E877A', g, qx - 0.6, qy - 4.5, (HARBOR.z0 + HARBOR.z1) / 2, { ol: 0.04 });
    for (const zz of [HARBOR.z0 - 8, HARBOR.z1 + 8]) { mesh(B(HARBOR.x1 - HARBOR.x0 + 20, 9, 1.2), '#8E877A', g, (HARBOR.x0 + HARBOR.x1) / 2 + 8, qy - 4.5, zz); addBox({ x: (HARBOR.x0 + HARBOR.x1) / 2 + 8, z: zz, rot: 0, hx: (HARBOR.x1 - HARBOR.x0 + 20) / 2, hz: 0.6, y0: -8, y1: qy }); }
    mesh(B(40, 0.3, HARBOR.z1 - HARBOR.z0 + 16), '#B9B2A6', g, qx - 20, qy - 0.1, (HARBOR.z0 + HARBOR.z1) / 2);
    addBox({ x: qx - 20, z: (HARBOR.z0 + HARBOR.z1) / 2, rot: 0, hx: 20, hz: (HARBOR.z1 - HARBOR.z0 + 16) / 2, y0: -8, y1: qy });
    for (let z = HARBOR.z0; z <= HARBOR.z1; z += 8) { mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.6, 8), C.tinte, g, qx - 0.8, qy + 0.3, z); addBox({ circle: true, x: qx - 0.8, z, r: 0.3, y0: qy - 1, y1: qy + 0.6, trip: true }); }
    // Lagerhäuser
    for (const [z, col] of [[-70, '#B5654A'], [-48, '#6E7FA6'], [-26, '#C9A24A']]) {
      const w = place(g, 420, z, 0, qy); mesh(B(16, 8, 14), col, w, 0, 4, 0, { ol: 0.05 }); box(w, 0, 0, 8, 7, -1, 8);
      for (const s of [-1, 1]) mesh(B(9.2, 0.3, 14.6), C.dach2, w, s * 4.2, 9.2, 0, { rz: -s * 0.28 });
      mesh(B(5, 5, 0.2), '#5A3A24', w, 0, 2.5, 7.05); for (const s of [-1, 1]) ramp(w, s * 4.2, 0, 7.3, 4.2, 8, 10.4, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    }
    plaque(g, 420, qy + 7, -62.9, 'LAGER 1', { w: 3, h: 0.6, bg: '#F6F3EA' });
    // Container-Stapel (zum Klettern)
    const cc = ['#C8302C', '#2F4E8C', '#3F7A3A', '#C99A3B', '#6E7FA6'];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3 - j % 2 - (i === 3 ? 1 : 0); k++) {
      const x = 438 + j * 2.7, z = -6 + i * 6.4, y = qy + k * 2.6; const m = mesh(B(2.5, 2.5, 6.1), cc[(i * 3 + j + k) % 5], g, x, y + 1.25, z, { ol: 0.03 });
      for (let r = -2; r <= 2; r++) mesh(B(2.52, 2.2, 0.06), '#22303A', g, x, y + 1.25, z + r * 1.2, { shadow: false });
      addBox({ x, z, rot: 0, hx: 1.25, hz: 3.05, y0: y - 0.1, y1: y + 2.5 });
    }
    // Hafenkran mit drehendem Arm
    { const x = 448, z = -82, cr = new THREE.Group(); cr.position.set(x, qy + 14, z);
      for (const [px, pz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { mesh(B(0.5, 14, 0.5), '#E8B83A', g, x + px, qy + 7, z + pz); }
      for (let y = 2; y < 14; y += 3) mesh(B(4.4, 0.25, 4.4), '#E8B83A', g, x, qy + y, z, { shadow: false });
      addBox({ x, z, rot: 0, hx: 2.2, hz: 2.2, y0: qy - 1, y1: qy + 14 });
      mesh(B(4, 3, 4), '#E8B83A', cr, 0, 1.5, 0, { ol: 0.04 }); mesh(B(22, 0.8, 1), '#E8B83A', cr, 8, 2.6, 0, { ol: 0.03 }); mesh(B(1.6, 1.6, 1.6), C.tinte, cr, -4, 2, 0); mesh(new THREE.CylinderGeometry(0.04, 0.04, 10, 4), C.tinte, cr, 17, -2.4, 0); mesh(B(1.2, 0.8, 1.2), C.rot, cr, 17, -7.6, 0);
      cr.traverse(o => { o.userData.keep = true; }); g.add(cr); ANIM.push({ obj: cr, axis: 'y', speed: 0.12, swing: 1.4 });
    }
    // Frachtschiff im Becken (Deck begehbar)
    { const x = 505, z = -45, s = place(g, x, z, 0, 0);
      mesh(B(12, 5, 40), '#2F4E8C', s, 0, -0.5, 0, { ol: 0.05 }); mesh(B(12.2, 0.6, 40.2), C.rot, s, 0, -2.6, 0); mesh(new THREE.CylinderGeometry(6, 6, 5, 3, 1, false, 0, Math.PI), '#2F4E8C', s, 0, -0.5, 20, { rx: 0, ry: 0 });
      mesh(B(11.6, 0.2, 39.6), '#9C7244', s, 0, 2.05, 0); box(s, 0, 0, 6, 20, -8, 2.1);
      for (const sx of [-1, 1]) { mesh(B(0.15, 1, 40), C.weiss, s, sx * 5.9, 2.6, 0); box(s, sx * 5.9, 0, 0.1, 20, 2, 3.1); }
      mesh(B(8, 6, 7), C.weiss, s, 0, 5, -14, { ol: 0.04 }); box(s, 0, -14, 4, 3.5, 2, 8); mesh(B(8.4, 1, 1), '#2B3A45', s, 0, 6.5, -10.5, { shadow: false });
      mesh(new THREE.CylinderGeometry(1, 1.2, 4, 10), C.rot, s, 0, 10, -15); ramp(s, 0, -7, 1, 3.5, 2.1, 8, 0, {});
      for (let i = 0; i < 3; i++) { mesh(B(2.5, 2.5, 6), cc[i], s, -3 + i * 3, 3.3, 6, { ol: 0.03 }); box(s, -3 + i * 3, 6, 1.25, 3, 2, 4.6); }
      plaque(s, 0, 0.8, 20.6, 'MS AMTSSCHIMMEL', { w: 6, h: 0.8, bg: '#2F4E8C', fg: '#FFFFFF' });
      stamp(x, 9.2, z - 14); duck(x + 3, 2.4, z + 16);
    }
    // Fähranleger (Festland)
    { const [fx, fz] = FERRY.a, p = place(g, fx - 6, fz, 0, 1.6); mesh(B(14, 0.3, 4), C.holzHell, p, 0, 0, 0); box(p, 0, 0, 7, 2, -6, 0.15); for (let k = -6; k <= 6; k += 3) for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.15, 0.15, 7, 6), C.holz, p, k, -3.4, s * 1.8); sign(g, fx - 10, fz + 3, -1.57, 'FÄHRE'); }
    // Hafenhäuser in Farben
    const HC = ['#D97A5B', '#E2B44C', '#8FB3C8', '#C77A9A', '#9CC25A', '#EDE6D6'];
    for (let i = 0; i < 6; i++) chalet(g, 360 + (i % 3) * 13, -78 + Math.floor(i / 3) * 40 + (i % 3) * 3, i < 3 ? 0 : Math.PI, { wood: false, wall: HC[i], h: 6.6, w: 8, shutter: C.weiss, roof: '#9A4A32', balcony: false });
    // Fischstand, Laternen, Bänke, Möwen-Requisiten (Fässer, Kisten)
    { const f = place(g, 438, 20, -1.57, qy); mesh(B(4, 1, 2), C.weiss, f, 0, 0.5, 0); mesh(B(4.4, 0.1, 2.6), '#4DB6E0', f, 0, 2.6, 0); for (const s of [-1, 1]) mesh(B(0.1, 2.6, 0.1), C.tinte, f, s * 2, 1.3, 1); box(f, 0, 0, 2, 1, -1, 1); for (let k = 0; k < 6; k++) mesh(new THREE.ConeGeometry(0.15, 0.6, 5), '#9AA3A8', f, -1.5 + k * 0.6, 1.08, 0, { rz: Math.PI / 2 }); plaque(f, 0, 2.3, 1.06, 'FRISCHER FISCH', { w: 2.6, h: 0.4 }); }
    for (let z = -84; z <= 24; z += 18) lamp(g, 443, z);
    for (const z of [-60, -10]) bench(g, 446, z, -Math.PI / 2);
    prop('fass', 444, -20, 4, 2); prop('kiste', 432, 6, 5, 2.5); prop('kiste', 410, -40, 3, 2);
    SPOTS.vehicles.push(['auto', 395, -10, 1.5], ['auto', 380, -50, 0]);
    sign(g, 340, -24, -1.57, 'HAFEN'); flagpole(g, 446, 30, 'CH', 9, 1.6);
    duck(qx - 0.8, qy + 0.9, HARBOR.z0); SPOTS.zones.push({ kind: 'hafen', x: 420, z: -30, r: 80 });
  }

  // ================= Fähre zur Leuchtturm-Insel =================
  {
    const boat = new THREE.Group();
    mesh(B(5, 1.6, 11), C.weiss, boat, 0, -0.2, 0, { ol: 0.04 }); mesh(B(5.1, 0.4, 11.1), C.rot, boat, 0, -0.9, 0); mesh(B(4.6, 0.12, 10.6), '#9C7244', boat, 0, 0.62, 0);
    mesh(B(3, 2.2, 3), C.weiss, boat, 0, 1.8, -2.5, { ol: 0.03 }); mesh(B(3.1, 0.6, 3.1), '#2B3A45', boat, 0, 2.3, -2.5); mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.6, 8), C.rot, boat, 0, 3.6, -3);
    for (const s of [-1, 1]) mesh(B(0.1, 0.8, 10.6), C.weiss, boat, s * 2.4, 1.0, 0);
    boat.traverse(o => { o.userData.keep = true; });
    const [ax, az] = FERRY.a, [bx, bz] = FERRY.b;
    RIDES.push({ kind: 'faehre', name: 'Fähre', pts: [[ax + 3, SEA + 0.4, az], [ax + 30, SEA + 0.4, az + 50], [bx - 10, SEA + 0.4, bz - 40], [bx, SEA + 0.4, bz - 12]], cabin: boat, oneWay: 40, wait: 10, seatY: 0.7, boat: true, stations: [{ x: ax - 4, z: az }, { x: bx, z: bz - 18 }] });
  }

  // ================= Leuchtturm-Insel =================
  {
    const g = region(590, 240);
    const [fx, fz] = FERRY.b; { const p = place(g, fx, fz - 8, 0, 1.6); mesh(B(4, 0.3, 14), C.holzHell, p, 0, 0, 0); box(p, 0, 0, 2, 7, -6, 0.15); for (let k = -6; k <= 6; k += 3) for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.15, 0.15, 7, 6), C.holz, p, s * 1.8, -3.4, k); }
    let best = [600, 250, -9]; for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const x = 600 + i * 2, z = 250 + j * 2, y = terrainY(x, z); if (y > best[2]) best = [x, z, y]; }
    const [lx, lz, ly] = best, HT = 18;
    for (let k = 0; k < 6; k++) mesh(new THREE.CylinderGeometry(2.3 - k * 0.12 - 0.12, 2.3 - k * 0.12, HT / 6, 16), k % 2 ? C.weiss : C.rot, g, lx, ly + HT / 12 + k * HT / 6, lz, { ol: 0.04 });
    addBox({ circle: true, x: lx, z: lz, r: 2.2, y0: ly - 1, y1: ly + HT });
    mesh(new THREE.CylinderGeometry(3, 3, 0.3, 16), C.tinte, g, lx, ly + HT, lz); addBox({ circle: true, x: lx, z: lz, r: 3, y0: ly + HT - 0.3, y1: ly + HT + 0.15 });
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.28; mesh(B(0.08, 1, 0.08), C.tinte, g, lx + Math.cos(a) * 2.9, ly + HT + 0.6, lz + Math.sin(a) * 2.9); }
    mesh(new THREE.TorusGeometry(2.9, 0.06, 4, 24), C.tinte, g, lx, ly + HT + 1.1, lz, { rx: Math.PI / 2 });
    mesh(new THREE.CylinderGeometry(1.3, 1.3, 2, 12), toon('#F2D27A', { emissive: '#F2D27A', emissiveIntensity: 0.8 }), g, lx, ly + HT + 1.2, lz);
    mesh(new THREE.ConeGeometry(1.7, 1.4, 12), C.rot, g, lx, ly + HT + 2.9, lz);
    // Lichtstrahl dreht sich
    { const beam = new THREE.Group(); beam.position.set(lx, ly + HT + 1.3, lz); const bm = new THREE.Mesh(new THREE.ConeGeometry(2.4, 26, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#FFF4C8', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
      bm.rotation.z = Math.PI / 2; bm.position.x = 13; beam.add(bm); beam.traverse(o => { o.userData.keep = true; }); g.add(beam); ANIM.push({ obj: beam, axis: 'y', speed: 0.8 }); }
    // Aussentreppe: Rampe im Zickzack auf die Galerie
    { const segs = 4, rise = HT / segs; for (let i = 0; i < segs; i++) { const a = i * Math.PI / 2, cx = lx + Math.cos(a) * 3.4, cz = lz + Math.sin(a) * 3.4, s = place(g, cx, cz, -a, ly + i * rise);
        mesh(B(1.4, 0.15, 5.2), C.holzHell, s, 0, rise / 2, 0, { rx: -Math.atan2(rise, 5.2) }); ramp(s, 0, 0, 0.7, 2.6, 0, rise, 0);
        mesh(B(0.08, 0.08, 5.6), C.holz, s, 0.7, rise / 2 + 0.9, 0, { rx: -Math.atan2(rise, 5.2) }); box(s, 0.75, 0, 0.05, 2.6, rise * 0.5, rise + 1); }
      SPOTS.zones.push({ kind: 'leuchtturm', x: lx, z: lz, r: 3, y: ly + HT }); }
    chalet(g, lx - 14, lz - 4, 1.2, { w: 6, d: 6, h: 4.8, wood: false, shutter: C.rot, roof: C.dach2, balcony: false });
    stamp(lx + 2, ly + HT + 1.2, lz); duck(lx - 2.5, ly + HT + 0.4, lz + 1); duck(fx + 1.4, 2.1, fz - 14);
    for (let i = 0; i < 6; i++) { const a = R() * 6.28, r = 18 + R() * 12; rock(g, 600 + Math.cos(a) * r, 250 + Math.sin(a) * r, 0.6 + R()); }
  }

  // ================= Industrie und Recyclinghof =================
  {
    const g = region(300, 260), y0 = 3.0;
    // Fabrikhalle mit Sägezahndach
    { const f = place(g, 320, 225, 0, y0); mesh(B(34, 9, 20), '#B9B2A6', f, 0, 4.5, 0, { ol: 0.05 }); box(f, 0, 0, 17, 10, -1, 9);
      for (let i = 0; i < 5; i++) { mesh(B(6.6, 0.3, 20.4), C.dach2, f, -13.6 + i * 6.8, 10.2, 0, { rz: 0.35 }); mesh(B(0.2, 2.2, 20.2), '#BFD8E6', f, -10.4 + i * 6.8, 10.3, 0, { shadow: false }); ramp(f, -13.6 + i * 6.8, 0, 10, 3.2, 9, 11.3, -Math.PI / 2); }
      mesh(B(6, 5, 0.2), '#E8B83A', f, -8, 2.5, 10.05); for (let k = 0; k < 6; k++) mesh(B(6, 0.08, 0.22), C.tinte, f, -8, 0.6 + k * 0.8, 10.06, { shadow: false });
      plaque(f, 6, 7.5, 10.12, 'STEMPELFABRIK AG', { w: 9, h: 1.1, bg: '#22303A', fg: '#F2C230' }); }
    // Kamin der Kehrichtverbrennung mit Rauch
    { const x = 350, z = 300, H2 = 34; mesh(new THREE.CylinderGeometry(1.6, 2.4, H2, 14), '#9A8F84', g, x, y0 + H2 / 2, z, { ol: 0.05 }); for (const k of [0.75, 0.9]) mesh(new THREE.CylinderGeometry(1.75, 1.75, 1.2, 14), C.rot, g, x, y0 + H2 * k, z); addBox({ circle: true, x, z, r: 2.3, y0: y0 - 1, y1: y0 + H2 });
      mesh(B(16, 10, 14), '#B9B2A6', g, x - 12, y0 + 5, z, { ol: 0.04 }); addBox({ x: x - 12, z, rot: 0, hx: 8, hz: 7, y0: y0 - 1, y1: y0 + 10 });
      for (let i = 0; i < 7; i++) { const p = mesh(new THREE.IcosahedronGeometry(2 + i * 0.5, 1), '#E4E2DC', g, x + i * 1.8, y0 + H2 + 2 + i * 2.2, z - i * 0.6, { shadow: false }); p.userData.keep = true; ANIM.push({ obj: p, smoke: i }); } }
    // Silos
    for (let i = 0; i < 3; i++) { const x = 255 + i * 7, z = 215; mesh(new THREE.CylinderGeometry(3, 3, 14, 16), '#D8D2C6', g, x, y0 + 7, z, { ol: 0.04 }); mesh(new THREE.ConeGeometry(3.1, 2, 16), '#9A9488', g, x, y0 + 15, z); addBox({ circle: true, x, z, r: 3, y0: y0 - 1, y1: y0 + 14 }); }
    // Recyclinghof: Container mit Rampe
    const RC = [['ALTGLAS', '#3F7A3A', 'glas'], ['PAPIER', '#2F4E8C', 'papier'], ['METALL', '#9AA3A8', 'metall'], [CH_KEHRICHT(), '#22303A', 'kehricht'], ['GRÜNGUT', '#6B8E3A', 'gruen']];
    RC.forEach(([t, col, k], i) => {
      const x = 262 + i * 9, z = 290, c = place(g, x, z, 0, y0);
      mesh(B(5, 2.6, 7), col, c, 0, 1.3, 0, { ol: 0.04 }); mesh(B(4.6, 0.1, 6.6), '#22303A', c, 0, 2.2, 0, { shadow: false });
      for (const s of [-1, 1]) box(c, s * 2.45, 0, 0.1, 3.5, -1, 2.6); box(c, 0, -3.45, 2.5, 0.1, -1, 2.6); box(c, 0, 3.45, 2.5, 0.1, -1, 2.6); box(c, 0, 0, 2.4, 3.4, -1, 0.4);
      plaque(c, 0, 2.0, 3.52, t, { w: 3.6, h: 0.6, bg: col, fg: '#FFFFFF' });
      SPOTS.zones.push({ kind: 'container', sort: k, x, z, r: 2.4, y: y0 + 1 });
    });
    { const r = place(g, 284, 302, 0, y0); mesh(B(40, 1.2, 4), '#8E8A84', r, 0, 0.6, 0); box(r, 0, 0, 20, 2, -1, 1.2); ramp(r, 0, -6, 20, 4, 0, 1.2, Math.PI); }
    sign(g, 262, 280, 0, 'RECYCLINGHOF');
    fence(g, [[255, 284], [255, 312], [310, 312], [310, 284]]);
    // Baustelle (für das Bauamt): Kran, Gerüst, Sandhaufen
    { const x = 236, z = 300, H3 = 26; for (const [px, pz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) mesh(B(0.3, H3, 0.3), '#E8B83A', g, x + px, y0 + H3 / 2, z + pz); for (let y = 2; y < H3; y += 2.5) mesh(B(2.6, 0.15, 2.6), '#E8B83A', g, x, y0 + y, z, { shadow: false }); addBox({ x, z, rot: 0, hx: 1.3, hz: 1.3, y0: y0 - 1, y1: y0 + H3 });
      const arm = new THREE.Group(); arm.position.set(x, y0 + H3, z); mesh(B(28, 1, 1), '#E8B83A', arm, 9, 0.5, 0, { ol: 0.03 }); mesh(B(4, 2, 2), C.fels, arm, -6, 0.5, 0); mesh(B(2, 2, 2), '#2B3A45', arm, 0, 1.5, 0); mesh(new THREE.CylinderGeometry(0.04, 0.04, 14, 4), C.tinte, arm, 18, -7, 0); mesh(B(1.4, 0.6, 1.4), C.rot, arm, 18, -14.2, 0); arm.traverse(o => { o.userData.keep = true; }); g.add(arm); ANIM.push({ obj: arm, axis: 'y', speed: 0.2, swing: 1.0 });
      SPOTS.kran = { x, z, y: y0, arm };
      // Rohbau mit Gerüst
      const rb = place(g, 222, 318, 0, y0); mesh(B(10, 0.4, 8), '#B9B2A6', rb, 0, 0.2, 0); box(rb, 0, 0, 5, 4, -1, 0.4); for (const [px, pz] of [[-4.6, -3.6], [4.6, -3.6], [-4.6, 3.6], [4.6, 3.6]]) { mesh(B(0.5, 6, 0.5), '#B9B2A6', rb, px, 3.2, pz); box(rb, px, pz, 0.25, 0.25, -1, 6.2); }
      mesh(B(10, 0.3, 8), '#B9B2A6', rb, 0, 3.2, 0); box(rb, 0, 0, 5, 4, 3.05, 3.35);
      ramp(rb, 0, 7.5, 0.8, 3.5, 0.4, 3.35, Math.PI);
      for (let k = 0; k < 5; k++) { mesh(new THREE.ConeGeometry(2.2, 1.6, 8), '#D9C08A', g, 250 + k * 1.2, y0 + 0.8, 330 + (k % 2) * 2); }
      prop('pylon', 236, 314, 6, 5); prop('kiste', 214, 300, 4, 2);
      sign(g, 226, 288, 0, 'BAUSTELLE'); SPOTS.zones.push({ kind: 'baustelle', x: 222, z: 318, r: 18, y: y0 });
    }
    prop('fass', 300, 250, 6, 6); prop('kiste', 290, 245, 6, 4);
    SPOTS.vehicles.push(['auto', 280, 250, 0.4], ['traktor', 300, 270, -0.5]);
    sign(g, 270, 236, 0.6, 'INDUSTRIE'); stamp(350, y0 + 35.5, 300); duck(262, y0 + 0.9, 290);
  }

  // ================= Wald mit Höhle =================
  {
    const g = region(-300, 330);
    const { x, z0, z1, w, floor, cx, cz, cr } = CAVE;
    // Höhlendach: Felsbrocken über Gang und Kammer (eigene Gruppe, wird drinnen ausgeblendet)
    const roof = new THREE.Group();
    for (let zz = z0 + 1; zz <= z1; zz += 2.6) { mesh(new THREE.DodecahedronGeometry(3.6, 0), C.fels, roof, x + Math.sin(zz) * 0.4, floor + 5.2, zz, { ol: 0.04 }); mesh(new THREE.DodecahedronGeometry(2.6, 0), '#8A8478', roof, x - 3.3, floor + 3, zz + 1); mesh(new THREE.DodecahedronGeometry(2.6, 0), '#8A8478', roof, x + 3.3, floor + 3, zz - 1); }
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28; mesh(new THREE.DodecahedronGeometry(4.2, 0), C.fels, roof, cx + Math.cos(a) * 6, floor + 4.5, cz + Math.sin(a) * 6, { ol: 0.04 }); }
    mesh(new THREE.DodecahedronGeometry(6, 0), C.fels, roof, cx, floor + 7.5, cz);
    g.add(roof);
    // Gänge-Wände (Kollision) und Decke
    for (const s of [-1, 1]) addBox({ house: 'cave', x: x + s * (w + 0.4), z: (z0 + z1) / 2, rot: 0, hx: 0.4, hz: (z1 - z0) / 2, y0: floor - 2, y1: floor + 9 });
    addBox({ house: 'cave', x, z: (z0 + z1) / 2, rot: 0, hx: w + 0.8, hz: (z1 - z0) / 2 - 1, y0: floor + 3.6, y1: floor + 9 });
    for (let k = 0; k < 14; k++) { const a = k / 14 * 6.28; if (Math.abs(a - 4.71) < 0.4) continue; addBox({ house: 'cave', x: cx + Math.cos(a) * (cr + 0.4), z: cz + Math.sin(a) * (cr + 0.4), rot: -a + Math.PI / 2, hx: 2.2, hz: 0.4, y0: floor - 2, y1: floor + 9 }); }
    addBox({ house: 'cave', circle: true, x: cx, z: cz, r: cr, y0: floor + 4.2, y1: floor + 12 });
    // Eingang: Felsbogen
    for (const s of [-1, 1]) { mesh(new THREE.DodecahedronGeometry(2.4, 0), C.fels, g, x + s * 4.2, floor + 1.5, z0 - 1, { ol: 0.04 }); addBox({ circle: true, x: x + s * 4.4, z: z0 - 1, r: 1.8, y0: floor - 2, y1: floor + 3.5 }); }
    mesh(B(10, 1.6, 2.4), C.fels, g, x, floor + 4.6, z0 - 1, { ol: 0.04 });
    plaque(g, x, floor + 3.6, z0 - 2.25, 'BETRETEN AUF EIGENE GEFAHR', { w: 3.4, h: 0.32, bg: '#E8B83A' });
    // Kristalle, Truhe, Pilze innen
    const kc = ['#7FD6E6', '#B58AE0', '#F2C230'];
    for (let k = 0; k < 16; k++) { const a = R() * 6.28, r = 3 + R() * 4.5, px = cx + Math.cos(a) * r, pz = cz + Math.sin(a) * r, m = mesh(new THREE.OctahedronGeometry(0.3 + R() * 0.4, 0), toon(kc[k % 3], { emissive: kc[k % 3], emissiveIntensity: 0.7 }), g, px, floor + 0.4, pz, { shadow: false }); m.scale.y = 2; }
    { const t = place(g, cx, cz + 4, 0, floor); mesh(B(1.4, 0.8, 0.9), C.holz, t, 0, 0.4, 0, { ol: 0.03 }); mesh(B(1.44, 0.3, 0.94), C.ocker, t, 0, 0.9, 0); box(t, 0, 0, 0.7, 0.45, -1, 1.05, { trip: true }); }
    stamp(cx, floor + 2.2, cz + 4); duck(cx - 4, floor + 0.3, cz); duck(x + 2, floor + 0.3, (z0 + z1) / 2);
    SPOTS.caveRoof = { roof, x, z: (z0 + z1 + cr) / 2, hw: Math.max(w, cr) + 0.5, hd: (z1 - z0 + 2 * cr) / 2 + 1, y0: floor - 1, y1: floor + 3.5 };
    // Wald: Hütte, Hochsitz, Feuerstelle, Pilze, Baumstämme
    chalet(g, -260, 300, -1.2, { w: 6, d: 5.5, h: 4.6, roof: '#5A4A3A', shutter: C.gruen, balcony: false });
    { const hx = -330, hz = 290, s = place(g, hx, hz, 0.4); for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(B(0.2, 5, 0.2), C.holz, s, px, 2.5, pz); mesh(B(2.4, 0.15, 2.4), C.holzHell, s, 0, 5, 0); box(s, 0, 0, 1.2, 1.2, 4.85, 5.1); mesh(B(2.4, 1, 0.1), C.holzHell, s, 0, 5.6, -1.2); mesh(new THREE.ConeGeometry(1.9, 1.2, 4), C.holz, s, 0, 7, 0, { ry: Math.PI / 4 });
      mesh(B(0.8, 0.1, 6), C.holzHell, s, 0, 2.5, 3.6, { rx: 0.95 }); ramp(s, 0, 3.6, 0.4, 2.7, 0, 5, Math.PI); stamp(-330 + 0.3, terrainY(hx, hz) + 6.3, hz); }
    { const fx = -280, fz = 345, y = terrainY(fx, fz); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28; mesh(new THREE.DodecahedronGeometry(0.3, 0), C.fels, g, fx + Math.cos(a) * 1, y + 0.15, fz + Math.sin(a) * 1); } for (let k = 0; k < 4; k++) mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 5), C.holz, g, fx, y + 0.3, fz, { rz: 1.2, ry: k }); mesh(new THREE.ConeGeometry(0.4, 0.9, 6), toon('#F28C28', { emissive: '#F28C28', emissiveIntensity: 0.9 }), g, fx, y + 0.5, fz); }
    for (let k = 0; k < 40; k++) { const px = -300 + (R() - 0.5) * 300, pz = 330 + (R() - 0.5) * 240, y = terrainY(px, pz); if (y < 1.5) continue; mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.25, 5), C.weiss, g, px, y + 0.12, pz, { shadow: false }); mesh(new THREE.SphereGeometry(0.16, 8, 4, 0, 6.3, 0, 1.6), C.rot, g, px, y + 0.24, pz, { shadow: false }); }
    for (let k = 0; k < 10; k++) { const px = -300 + (R() - 0.5) * 260, pz = 330 + (R() - 0.5) * 200, y = terrainY(px, pz), a = R() * 3; if (y < 1.5) continue; mesh(new THREE.CylinderGeometry(0.35, 0.35, 4, 8), C.holz, g, px, y + 0.35, pz, { rz: Math.PI / 2, ry: a }); addBox({ x: px, z: pz, rot: a + Math.PI / 2, hx: 0.35, hz: 2, y0: y - 1, y1: y + 0.7, trip: true }); }
    sign(g, -260, 280, 0.4, 'WALD'); duck(-260, null, 304); duck(-330, null, 380);
  }

  // ================= Bauernland =================
  {
    const g = region(-390, 20);
    H.barn(g, -400, -10, 0.3); chalet(g, -380, 30, -1.4, { shutter: C.gruen }); H.barn(g, -440, 60, 2.0); chalet(g, -330, -40, 2.6, {});
    for (let i = 0; i < 2; i++) { const x = -420 + i * 6, z = 10; mesh(new THREE.CylinderGeometry(2.4, 2.4, 11, 14), i ? '#6E7FA6' : '#C8302C', g, x, terrainY(x, z) + 5.5, z, { ol: 0.04 }); mesh(new THREE.SphereGeometry(2.4, 14, 6, 0, 6.3, 0, 1.57), '#9AA3A8', g, x, terrainY(x, z) + 11, z); addBox({ circle: true, x, z, r: 2.4, y0: terrainY(x, z) - 1, y1: terrainY(x, z) + 11 }); }
    // Vogelscheuche
    { const x = -350, z = 70, y = terrainY(x, z); mesh(B(0.15, 2.4, 0.15), C.holz, g, x, y + 1.2, z); mesh(B(2, 0.12, 0.12), C.holz, g, x, y + 1.8, z); mesh(B(0.8, 1, 0.4), '#3E7FB8', g, x, y + 1.6, z); mesh(new THREE.SphereGeometry(0.3, 8, 6), '#D9B95A', g, x, y + 2.4, z); mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 10), '#D9B95A', g, x, y + 2.65, z); mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.35, 10), '#D9B95A', g, x, y + 2.85, z); addBox({ circle: true, x, z, r: 0.2, y0: y - 1, y1: y + 2.5 }); }
    fence(g, [[-470, 90], [-470, 140], [-410, 150], [-400, 100]]);
    prop('heu', -360, 60, 10, 18); prop('heu', -430, -40, 8, 14); prop('kuh', -440, 115, 5, 12); prop('huhn', -390, 40, 6, 5); prop('melone', -370, 40, 8, 4);
    SPOTS.vehicles.push(['traktor', -395, 10, 0.3], ['traktor', -350, 90, 2.0]);
    sign(g, -300, 26, 1.57, 'BAUERNLAND'); stamp(-420, terrainY(-420, 10) + 12.4, 10); duck(-350, terrainY(-350, 70) + 2.9, 70);
  }

  // ================= Hühnergehege beim Bauernhof (für den Hühnerfänger) =================
  {
    const g = region(-74, 70), x = -74, z = 72, r = 5;
    fence(g, [[x - r, z - r + 1.6], [x - r, z + r], [x + r, z + r], [x + r, z - r], [x + 1.6, z - r]]);
    const c = place(g, x + 2.5, z + 2.5, 0.8); mesh(B(2.2, 1.4, 1.8), C.rot, c, 0, 0.9, 0, { ol: 0.03 }); mesh(new THREE.ConeGeometry(1.8, 1, 4), C.dach, c, 0, 2.1, 0, { ry: Math.PI / 4 }); mesh(B(0.5, 0.5, 0.05), C.tinte, c, 0, 0.6, 0.92); box(c, 0, 0, 1.1, 0.9, -1, 1.6);
    sign(g, x - 2, z - r - 1.2, 0, 'HÜHNERGEHEGE');
    SPOTS.gehege = { x, z, r: r - 0.6 };
  }

  // ================= Geheimer Bunker (nur über die Luke im Gemeindehaus; aussen sieht er aus wie ein Felsen) =================
  {
    const g = region(BUNKER.x, BUNKER.z), { x, z, w, d } = BUNKER, y = terrainY(x, z), Hh = 3.4, T = 0.4;
    mesh(B(w, 0.2, d), '#8E8A84', g, x, y + 0.1, z); addBox({ x, z, rot: 0, hx: w / 2, hz: d / 2, y0: y - 1, y1: y + 0.2 });
    for (const [cx, cz, hx, hz] of [[x, z - d / 2, w / 2, T / 2], [x, z + d / 2, w / 2, T / 2], [x - w / 2, z, T / 2, d / 2], [x + w / 2, z, T / 2, d / 2]]) { mesh(B(hx * 2, Hh, hz * 2), '#9A958C', g, cx, y + Hh / 2, cz, { ol: 0.03 }); addBox({ house: 'bunker', x: cx, z: cz, rot: 0, hx, hz, y0: y - 1, y1: y + Hh + 3 }); }
    const roof = new THREE.Group(); mesh(B(w + 0.4, 0.4, d + 0.4), '#9A958C', roof, x, y + Hh + 0.2, z); for (let k = 0; k < 7; k++) mesh(new THREE.DodecahedronGeometry(3.4 + (k % 3), 0), C.fels, roof, x - w / 2 + k * w / 6, y + Hh + 1.6, z + (k % 2 ? 2 : -2), { ol: 0.04 }); g.add(roof);
    addBox({ house: 'bunker', x, z, rot: 0, hx: w / 2, hz: d / 2, y0: y + Hh, y1: y + Hh + 3 });
    // Innen: Archiv, Ur-Stempel, rotes Telefon, Lagekarte, das unendliche Formular
    for (let k = 0; k < 4; k++) { const sx = x - w / 2 + 1.2 + k * 1.6; mesh(B(1.2, 2.6, 0.6), '#5E6468', g, sx, y + 1.5, z - d / 2 + 0.6); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) mesh(B(0.22, 0.42, 0.5), ['#E9E6DA', '#C99A3B', '#2F4E8C', '#C8302C'][(i + j + k) % 4], g, sx - 0.42 + i * 0.28, y + 0.6 + j * 0.62, z - d / 2 + 0.62, { shadow: false }); addBox({ x: sx, z: z - d / 2 + 0.6, rot: 0, hx: 0.6, hz: 0.3, y0: y - 1, y1: y + 2.8 }); }
    plaque(g, x - 2, y + 3.0, z - d / 2 + 0.92, 'ARCHIV DER UNERLEDIGTEN ANTRÄGE', { w: 5, h: 0.4 });
    { const sx = x + w / 2 - 2.5, sz = z; mesh(new THREE.CylinderGeometry(0.8, 1, 1, 12), C.tinte, g, sx, y + 0.7, sz); const us = new THREE.Group(); mesh(new THREE.CylinderGeometry(0.25, 0.3, 1.4, 10), '#8B5A35', us, sx, y + 1.9, sz); mesh(new THREE.SphereGeometry(0.45, 12, 8), '#8B5A35', us, sx, y + 2.8, sz); us.traverse(o => { o.userData.keep = true; }); g.add(us); SPOTS.urstempel = us; mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.2, 16), '#C8302C', g, sx, y + 0.1, sz); addBox({ circle: true, x: sx, z: sz, r: 1, y0: y - 1, y1: y + 3 }); plaque(g, sx, y + 1.0, sz + 1.02, 'DER UR-STEMPEL', { w: 1.4, h: 0.25 }); }
    { const tx = x - 1, tz = z + 1.5; mesh(B(3, 0.1, 2), C.holz, g, tx, y + 0.9, tz); mesh(B(2.8, 0.02, 1.8), '#9CC25A', g, tx, y + 0.96, tz, { shadow: false }); for (const [a, b] of [[-1.3, -0.8], [1.3, -0.8], [-1.3, 0.8], [1.3, 0.8]]) mesh(B(0.1, 0.9, 0.1), C.tinte, g, tx + a, y + 0.45, tz + b, { shadow: false }); mesh(B(0.3, 0.12, 0.2), '#C8302C', g, tx + 1, y + 1.02, tz - 0.6); addBox({ x: tx, z: tz, rot: 0, hx: 1.5, hz: 1, y0: y - 1, y1: y + 0.95 }); }
    { const fx = x - w / 2 + 1.5, fz = z + d / 2 - 1.5; mesh(B(1.4, 0.8, 0.8), C.holzHell, g, fx, y + 0.4, fz); mesh(B(1.0, 0.02, 0.7), '#F6F3EA', g, fx, y + 0.81, fz, { shadow: false }); for (let k = 0; k < 12; k++) mesh(B(0.5, 0.01, 0.7), '#F6F3EA', g, fx + 0.9, y + 0.05 + k * 0.03, fz + (k % 3) * 0.1); addBox({ x: fx, z: fz, rot: 0, hx: 0.7, hz: 0.4, y0: y - 1, y1: y + 0.8 }); SPOTS.formular = { x: fx, z: fz - 0.9, y }; plaque(g, fx, y + 1.4, fz + 0.38, 'FORMULAR Z-∞', { w: 1.2, h: 0.25 }); }
    mesh(B(0.6, 3.4, 0.15), '#5E6468', g, x + w / 2 - 0.8, y + 1.7, z + d / 2 - 0.3); for (let k = 0; k < 8; k++) mesh(B(0.6, 0.05, 0.08), C.tinte, g, x + w / 2 - 0.8, y + 0.3 + k * 0.4, z + d / 2 - 0.4, { shadow: false });   // Leiter nach oben
    SPOTS.bunker = { x: x + w / 2 - 0.8, z: z + d / 2 - 1.2, y, hx: w / 2, hd: d / 2, cx: x, cz: z };
    SPOTS.bunkerRoof = { roof, x, z, hw: w / 2 - 0.2, hd: d / 2 - 0.2, y0: y - 1, y1: y + Hh };
    stamp(x, y + 1.2, z - 1); for (const [a, b] of [[-5, 2], [4, -3], [2, 4]]) duck(x + a, y + 0.45, z + b);
  }

  // ================= Duchy-Games-Büro am Hafen =================
  { const g = region(340, 36); chalet(g, 340, 36, -1.57, { wood: false, wall: '#22303A', shutter: '#F2C230', roof: '#C8302C', h: 5.4, w: 8, d: 7, balcony: false, inner: 'buero' });
    const sx = 345, sz = 42, y = terrainY(sx, sz); mesh(B(0.12, 3, 0.12), C.tinte, g, sx, y + 1.5, sz); plaque(g, sx, y + 3.3, sz, 'DUCHY GAMES · HERZ & ZOG', { w: 3.4, h: 0.6, bg: '#22303A', fg: '#F2C230' });
    { const cr = new THREE.Group(); cr.position.set(sx, y + 4.3, sz); for (let k = 0; k < 5; k++) mesh(new THREE.ConeGeometry(0.18, 0.5, 4), '#F2C230', cr, -0.6 + k * 0.3, 0, 0); mesh(B(1.6, 0.25, 0.25), '#F2C230', cr, 0, -0.3, 0); mesh(new THREE.SphereGeometry(0.16, 8, 6), '#C8302C', cr, 0, -0.3, 0.15); g.add(cr); } }

  // ================= Weitere Gummienten (insgesamt 50) =================
  { const RR = rng(5150), centers = [[0, 0, 120], [-30, -300, 120], [400, -30, 120], [300, 260, 100], [-300, 330, 120], [-390, 20, 140], [600, 250, 50], [-20, -170, 60]]; let n = 0, tries = 0;
    while (SPOTS.ducks.length < 48 && tries++ < 4000) { const [cx, cz, r] = centers[n % centers.length], a = RR() * 6.28, d2 = RR() * r, x = cx + Math.cos(a) * d2, z = cz + Math.sin(a) * d2, y = terrainY(x, z); if (y < 1.2 || y > 70) continue; duck(x, y + 0.25, z); n++; } }

  // ================= Schlagbäume an den Gebietsgrenzen =================
  for (const [name, cx, cz, r, rang] of LOCKS) for (const R2 of ROADS) for (let i = 0; i < R2.pts.length - 1; i++) {
    const [ax, az] = R2.pts[i], [bx, bz] = R2.pts[i + 1], da = Math.hypot(ax - cx, az - cz), db = Math.hypot(bx - cx, bz - cz);
    if ((da - r) * (db - r) >= 0) continue; const t = (r - da) / (db - da), x = ax + (bx - ax) * t, z = az + (bz - az) * t, rot = Math.atan2(bx - ax, bz - az), g = region(x, z, 500);
    const k = place(g, x, z, rot); for (const s of [-1, 1]) { mesh(B(0.3, 1.1, 0.3), C.weiss, k, s * 4.3, 0.55, 0); }
    mesh(B(8.6, 0.16, 0.16), '#C8302C', k, 0, 1.05, 0); for (let j = -3; j <= 3; j += 2) mesh(B(0.6, 0.17, 0.17), C.weiss, k, j, 1.05, 0, { shadow: false });
    mesh(B(1.6, 2.4, 1.6), C.weiss, k, 5.6, 1.2, 0, { ol: 0.03 }); mesh(B(1.8, 0.2, 1.8), '#C8302C', k, 5.6, 2.5, 0); mesh(B(1.0, 0.7, 0.05), '#BFD8E6', k, 5.6, 1.6, 0.81, { shadow: false }); box(k, 5.6, 0, 0.8, 0.8, -1, 2.4);
    plaque(k, 0, 1.6, 0.1, `${name.toUpperCase()} · AB ${['', 'SACHBEARBEITER', 'ABTEILUNGSLEITER', 'GEMEINDESCHREIBER'][rang]}`, { w: 4, h: 0.4, bg: '#F6F3EA', fg: '#C8302C' });
    (SPOTS.gates = SPOTS.gates || []).push({ name, x, z, rang, bar: k });
  }
  // ================= Leben zwischen den Gebieten =================
  const flatFar = (x, z, pad) => FLATS.every(([fx, fz, , , r1]) => Math.hypot(x - fx, z - fz) > r1 + pad);
  const flatEnough = (x, z, r) => { const y = terrainY(x, z); return [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => Math.abs(terrainY(x + a, z + b) - y) < 1.6); };
  // Wegweiser: Pfosten mit Brettern, die in Richtung der Ziele zeigen
  const wegweiser = (x, z, targets) => { const g = region(x, z, 400), y = terrainY(x, z); mesh(B(0.14, 3.2, 0.14), C.holz, g, x, y + 1.6, z); addBox({ circle: true, x, z, r: 0.12, y0: y - 1, y1: y + 3 });
    targets.forEach(([name, tx, tz], i) => { const a = Math.atan2(tx - x, tz - z), d = Math.hypot(tx - x, tz - z), b = new THREE.Group(); b.position.set(x, y + 2.7 - i * 0.42, z); b.rotation.y = a - Math.PI / 2; g.add(b);
      mesh(B(1.9, 0.34, 0.05), '#F2C230', b, 0.95, 0, 0); mesh(new THREE.ConeGeometry(0.2, 0.3, 3), '#F2C230', b, 2.05, 0, 0, { rz: -Math.PI / 2 }); plaque(b, 0.95, 0, 0.03, `${name} ${d > 950 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / 10) * 10 + ' m'}`, { w: 1.8, h: 0.3, bg: '#F2C230', fg: '#22303A' }); plaque(b, 0.95, 0, -0.03, `${name}`, { w: 1.8, h: 0.3, bg: '#F2C230', fg: '#22303A', ry: Math.PI }); }); };
  const T = { Dorf: [0, 0], Hafen: [400, -30], Industrie: [300, 260], Wald: [-300, 330], Bauernland: [-390, 20], Seilbahn: [-30, -172], Bergdorf: [-30, -350], Fähre: [470, 18] };
  const pick2 = (...k) => k.map(n => [n, ...T[n]]);
  wegweiser(-14, -40, pick2('Seilbahn', 'Bergdorf', 'Dorf')); wegweiser(-44, 9, pick2('Bauernland', 'Wald', 'Dorf')); wegweiser(96, 14, pick2('Hafen', 'Industrie', 'Dorf'));
  wegweiser(-22, -165, pick2('Bergdorf', 'Dorf')); wegweiser(330, -36, pick2('Hafen', 'Fähre', 'Dorf')); wegweiser(212, 178, pick2('Industrie', 'Dorf')); wegweiser(-160, 40, pick2('Bauernland', 'Wald', 'Dorf')); wegweiser(-184, 124, pick2('Wald', 'Dorf'));
  // Strommasten entlang der Strassen nach Osten und Südosten
  for (const ri of [7, 8, 3]) { const P = ROADS[ri].pts, poles = []; let acc = 0;
    for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L; for (let d = (40 - acc) % 40; d < L; d += 40) { const x = ax + (bx - ax) * d / L + nx * 7, z = az + (bz - az) * d / L + nz * 7; if (terrainY(x, z) > 1 && Math.hypot(x, z) > 50) poles.push([x, z, Math.atan2(nx, nz)]); } acc = (acc + L) % 40; }
    const g = region(...ROADS[ri].pts[Math.floor(ROADS[ri].pts.length / 2)], 700); let prev = null;
    for (const [x, z, a] of poles) { const y = terrainY(x, z); mesh(new THREE.CylinderGeometry(0.12, 0.16, 7.5, 6), '#7A5A3C', g, x, y + 3.75, z); mesh(B(2.2, 0.14, 0.14), '#7A5A3C', g, x, y + 7.1, z, { ry: a }); addBox({ circle: true, x, z, r: 0.18, y0: y - 1, y1: y + 7 });
      const tops = [-0.9, 0, 0.9].map(o => [x + Math.cos(a) * o, y + 7.3, z - Math.sin(a) * o]);
      if (prev) for (let k = 0; k < 3; k++) { const [x1, y1, z1] = prev[k], [x2, y2, z2] = tops[k], L = Math.hypot(x2 - x1, y2 - y1, z2 - z1); if (L > 60) continue; const m = mesh(new THREE.CylinderGeometry(0.025, 0.025, L, 3), C.tinte, g, (x1 + x2) / 2, (y1 + y2) / 2 - 0.4, (z1 + z2) / 2, { shadow: false }); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x2 - x1, y2 - y1, z2 - z1).normalize()); }
      prev = tops; } }
  // Weiler: kleine Höfe entlang der Strassen
  { const RH = rng(777), NAMES = ['Hinterwil', 'Obermoos', 'Chäsbach', 'Stempelried', 'Unterbüro', 'Akten-Au', 'Formularhof', 'Gebührenegg', 'Paragrafingen', 'Amtsberg', 'Wartezimmerli', 'Kopierwil', 'Ablagen', 'Siegelmatt', 'Querulantenhof', 'Feierabendingen'];
    const hs = SPOTS.hamlets = [];
    for (let ri = 1; ri < ROADS.length && hs.length < 16; ri++) { const P = ROADS[ri].pts;
      for (let i = 0; i < P.length - 1 && hs.length < 16; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az);
        for (let d = 25; d < L; d += 55) { const side = RH() < 0.5 ? -1 : 1, off = 17 + RH() * 6, nx = -(bz - az) / L * side, nz = (bx - ax) / L * side, rx = ax + (bx - ax) * d / L, rz = az + (bz - az) * d / L, x = rx + nx * off, z = rz + nz * off, y = terrainY(x, z);
          if (y < 1.6 || y > 48 || landK(x, z) < 0.97 || forestK(x, z) > 0.45 || Math.hypot(x, z) < 75 || !flatFar(x, z, 22) || !flatEnough(x, z, 6) || roadDist(x, z)[0] < 11) continue;
          if (hs.some(h => Math.hypot(h.x - x, h.z - z) < 90)) continue;
          const rot = Math.atan2(rx - x, rz - z), g = region(x, z, 520), name = NAMES[hs.length % NAMES.length]; hs.push({ x, z, name });
          chalet(g, x, z, rot, { shutter: [C.rot, C.gruen, C.blau, '#E8B83A'][hs.length % 4], wood: RH() < 0.7 });
          const sx = Math.cos(rot), sz = -Math.sin(rot);
          if (RH() < 0.6) H.barn(g, x + sx * 13, z + sz * 13, rot);
          // Weide mit Tieren
          const px = x - sx * 13, pz = z - sz * 13; if (flatEnough(px, pz, 5)) { fence(g, [[px - 5, pz - 5], [px - 5, pz + 5], [px + 5, pz + 5], [px + 5, pz - 5], [px - 5, pz - 5]]); const k = RH() < 0.5 ? 'schaf' : RH() < 0.5 ? 'kuh' : 'huhn'; prop(k, px, pz, k === 'huhn' ? 4 : 2, 3); }
          // Garten, Bank, Briefkasten, Ortsschild
          const gx = x + Math.sin(rot) * 7 + sx * 4, gz = z + Math.cos(rot) * 7 + sz * 4, gy = terrainY(gx, gz); for (let r2 = 0; r2 < 3; r2++) { mesh(B(3, 0.12, 0.5), '#6B4A30', g, gx, gy + 0.06, gz + r2 * 0.9 - 0.9, { ry: rot, shadow: false }); for (let k = 0; k < 5; k++) mesh(new THREE.IcosahedronGeometry(0.16, 0), r2 === 1 ? '#E07028' : '#5C9C3C', g, gx + Math.cos(rot) * (k - 2) * 0.6, gy + 0.2, gz + r2 * 0.9 - 0.9 - Math.sin(rot) * (k - 2) * 0.6, { shadow: false }); }
          bench(g, x + Math.sin(rot) * 6 - sx * 4, z + Math.cos(rot) * 6 - sz * 4, rot + Math.PI);
          sign(g, rx + nx * 5, rz + nz * 5, Math.atan2(bx - ax, bz - az) + Math.PI / 2, name.toUpperCase());
          if (RH() < 0.5) duck(x + sx * 3, null, z + sz * 3 + 2);
        } } } }
  // Aussichtspunkte auf den Hügeln: Bank, Fernrohr, Steinmann
  for (const [hx, hz, hh] of HILLS) { if (hh < 8 || !flatFar(hx, hz, 5)) continue; let best = [hx, hz, -99]; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const x = hx + i * 2, z = hz + j * 2, y = terrainY(x, z); if (y > best[2]) best = [x, z, y]; }
    const [x, z, y] = best, g = region(x, z, 600), a = Math.atan2(-x, -z);
    bench(g, x + Math.sin(a) * 1.5, z + Math.cos(a) * 1.5, a);
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 5), C.tinte, g, x - 1.2, y + 0.65, z); mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.6, 8), '#2F4E8C', g, x - 1.2, y + 1.4, z, { rx: Math.PI / 2 - 0.2, ry: a }); addBox({ circle: true, x: x - 1.2, z, r: 0.15, y0: y - 1, y1: y + 1.6 });
    for (let k = 0; k < 4; k++) mesh(new THREE.DodecahedronGeometry(0.45 - k * 0.08, 0), C.fels, g, x + 1.4, y + 0.3 + k * 0.6, z - 0.6); addBox({ circle: true, x: x + 1.4, z: z - 0.6, r: 0.45, y0: y - 1, y1: y + 2.3 });
    plaque(g, x, y + 0.6, z - 2.05, 'AUSSICHTSPUNKT · ' + Math.round(y) + ' M Ü. M.', { w: 1.9, h: 0.26 }); mesh(B(2, 0.7, 0.2), C.fels, g, x, y + 0.35, z - 2.2); addBox({ x, z: z - 2.2, rot: 0, hx: 1, hz: 0.1, y0: y - 1, y1: y + 0.7, trip: true });
    if (hh >= 10) stamp(x + 0.3, y + 1.3, z + 0.3); }
  // Picknickplätze mit Feuerstelle und Abfalleimer
  for (const [x, z] of [[130, 60], [-120, -60], [160, -80], [-230, 70], [60, 140], [-90, -150], [240, 60], [-300, 160]]) { const y = terrainY(x, z); if (y < 1.5) continue; const g = region(x, z, 450);
    mesh(B(2, 0.1, 0.9), C.holzHell, g, x, y + 0.78, z); for (const s2 of [-1, 1]) { mesh(B(2, 0.08, 0.35), C.holzHell, g, x, y + 0.45, z + s2 * 0.8); mesh(B(0.1, 0.75, 1.9), C.holz, g, x + s2 * 0.8, y + 0.38, z, { shadow: false }); }
    addBox({ x, z, rot: 0, hx: 1, hz: 1, y0: y - 1, y1: y + 0.8 }); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28; mesh(new THREE.DodecahedronGeometry(0.22, 0), C.fels, g, x + 3 + Math.cos(a) * 0.7, y + 0.12, z + Math.sin(a) * 0.7); }
    mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.8, 10), '#3F7A3A', g, x - 2.2, y + 0.4, z + 1); addBox({ circle: true, x: x - 2.2, z: z + 1, r: 0.25, y0: y - 1, y1: y + 0.8, trip: true }); prop('ball', x + 2, z - 2, 1, 1); }
  // Schafherden an den Berghängen
  for (const [x, z] of [[-140, -250], [80, -230], [-260, -300], [180, -300], [20, -200]]) if (terrainY(x, z) > 2) prop('schaf', x, z, 5, 10);
  return regions;
}
function CH_KEHRICHT() { return 'KEHRICHT'; }
