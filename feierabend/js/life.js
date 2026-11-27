// Mehr Leben zwischen den Orten: Dinge am Strassenrand, kleine Höfe, Verkehr, Wanderer, Vögel.
import * as THREE from 'three';
import { toon, outline } from './toon.js';
import { rng } from './palette.js';
import { bake } from './geo.js';
import { C, ROADS, FLATS, CHUNKS, forestK } from './world.js';
import { terrainY, addBox, near, groundAt, SEA } from './solid.js';
import { Vehicle, vehicles } from './vehicles.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function m(geo, col, parent, x, y, z, o = {}) { const k = new THREE.Mesh(geo, toon(col)); k.position.set(x, y, z); if (o.rx) k.rotation.x = o.rx; if (o.ry) k.rotation.y = o.ry; if (o.rz) k.rotation.z = o.rz; k.castShadow = o.shadow !== false; k.receiveShadow = true; parent.add(k); if (o.ol) outline(k, o.ol); return k; }
// Gruppe an Weltposition, Kollisionen in lokalen Koordinaten
function grp(root, x, z, rot) { const g = new THREE.Group(); g.position.set(x, terrainY(x, z), z); g.rotation.y = rot; root.add(g); return g; }
function col(g, lx, lz, hx, hz, h, o = {}) { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); addBox(Object.assign({ x: g.position.x + lx * c + lz * s, z: g.position.z - lx * s + lz * c, rot: g.rotation.y, hx, hz, y0: g.position.y - 1, y1: g.position.y + h }, o)); }

// ---------------- Kleine Dinge ----------------
const FEAT = {
  bank(g) { m(B(1.8, 0.1, 0.5), C.holzHell, g, 0, 0.5, 0); m(B(1.8, 0.4, 0.08), C.holzHell, g, 0, 0.85, -0.22); for (const s of [-0.75, 0.75]) m(B(0.08, 0.5, 0.45), C.tinte, g, s, 0.25, 0); m(new THREE.CylinderGeometry(0.22, 0.2, 0.7, 10), '#4F7A45', g, 1.4, 0.35, 0, { ol: 0.02 }); col(g, 0, 0, 0.9, 0.25, 0.55, { trip: true }); },
  wegweiser(g, R) { m(B(0.12, 2.4, 0.12), C.holz, g, 0, 1.2, 0); for (let i = 0; i < 3; i++) { const a = m(B(1.2, 0.25, 0.05), i % 2 ? '#F2C230' : C.weiss, g, 0.45 * (i % 2 ? -1 : 1), 1.9 - i * 0.32, 0, { ry: (R() - 0.5) * 1.2, shadow: false }); } col(g, 0, 0, 0.08, 0.08, 2.4); },
  heu(g, R) { for (let i = 0; i < 3 + (R() * 3 | 0); i++) { const h = m(new THREE.CylinderGeometry(0.7, 0.7, 1.2, 12), '#D8B65A', g, i * 1.6, 0.7, (R() - 0.5), { rz: Math.PI / 2, ol: 0.025 }); col(g, i * 1.6, 0, 0.6, 0.7, 1.4); } },
  picknick(g) { m(B(1.8, 0.1, 0.9), C.holzHell, g, 0, 0.75, 0); for (const s of [-1, 1]) { m(B(1.8, 0.08, 0.3), C.holzHell, g, 0, 0.45, s * 0.7); m(B(0.1, 0.75, 0.8), C.holz, g, s * 0.7, 0.37, 0); } m(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 5), C.tinte, g, 0, 1.15, 0); m(new THREE.ConeGeometry(1.4, 0.6, 8), C.rot, g, 0, 2.3, 0, { ol: 0.02 }); col(g, 0, 0, 0.9, 0.85, 0.8, { trip: true }); },
  marterl(g) { m(B(0.6, 1.6, 0.4), C.putz, g, 0, 0.8, 0, { ol: 0.02 }); m(B(0.8, 0.12, 0.6), C.dach, g, 0, 1.68, 0); m(B(0.3, 0.4, 0.05), '#2F4E8C', g, 0, 1.15, 0.21, { shadow: false }); for (let k = -1; k <= 1; k++) m(new THREE.IcosahedronGeometry(0.1, 0), [C.rot, C.gelb, C.rosa][k + 1], g, k * 0.18, 0.15, 0.35, { shadow: false }); col(g, 0, 0, 0.3, 0.2, 1.7); },
  bienen(g) { for (let i = 0; i < 4; i++) { m(B(0.55, 0.6, 0.5), ['#F2C230', '#5E86A8', C.rot, C.weiss][i], g, i * 0.65 - 1, 0.6, 0, { ol: 0.02 }); m(B(0.62, 0.06, 0.58), C.dach, g, i * 0.65 - 1, 0.93, 0); } m(B(2.8, 0.3, 0.6), C.holz, g, 0, 0.15, 0); col(g, 0, 0, 1.4, 0.3, 1); },
  holz(g) { for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++) m(new THREE.CylinderGeometry(0.17, 0.17, 1.2, 7), r % 2 ? '#9C6B3E' : '#B07A48', g, (i - (5 - r) / 2) * 0.34, 0.17 + r * 0.3, 0, { rx: Math.PI / 2, shadow: r === 3 }); col(g, 0, 0, 1.1, 0.6, 1.2); },
  stand(g) { m(B(2.2, 0.9, 1), C.holzHell, g, 0, 0.45, 0, { ol: 0.02 }); for (const s of [-1, 1]) m(B(0.08, 2.2, 0.08), C.holz, g, s, 1.1, -0.4); m(B(2.4, 0.08, 1.3), C.rot, g, 0, 2.2, 0, { rx: 0.2 }); for (let i = 0; i < 7; i++) m(new THREE.SphereGeometry(0.16, 8, 6), [C.rot, '#F2C230', '#7DB04B'][i % 3], g, (i - 3) * 0.28, 1.0, 0.1, { shadow: false }); m(B(0.9, 0.35, 0.05), C.weiss, g, 0, 1.6, -0.42, { shadow: false }); col(g, 0, 0, 1.1, 0.5, 1); },
  zelt(g) { const t = m(new THREE.ConeGeometry(1.5, 1.8, 4), '#E07B39', g, 0, 0.9, 0, { ry: Math.PI / 4, ol: 0.03 }); t.scale.z = 1.5; col(g, 0, 0, 1.1, 1.5, 1.6); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; m(new THREE.DodecahedronGeometry(0.15, 0), C.fels, g, 3 + Math.cos(a) * 0.5, 0.1, Math.sin(a) * 0.5); } m(new THREE.ConeGeometry(0.3, 0.6, 6), '#F2A23A', g, 3, 0.3, 0, { shadow: false }); for (const s of [-1, 1]) m(B(1.6, 0.15, 0.25), '#8B5A35', g, 3, 0.25, s * 1.3); },
  baustelle(g) { m(B(3, 0.6, 0.15), C.rot, g, 0, 0.5, 0); for (let i = -1; i <= 1; i += 2) m(B(0.12, 0.9, 0.5), C.weiss, g, i * 1.4, 0.45, 0); for (let i = 0; i < 5; i++) m(B(0.6, 0.05, 0.15), i % 2 ? C.rot : C.weiss, g, -1.2 + i * 0.6, 0.6, 0.09, { shadow: false }); m(new THREE.CylinderGeometry(0.5, 0.6, 0.5, 10), '#8C6A45', g, 0, 0.25, -2, { ol: 0.02 }); m(B(0.9, 0.7, 0.6), C.gelb, g, 2, 0.35, -2, { ol: 0.02 }); col(g, 0, 0, 1.5, 0.1, 0.8, { trip: true }); col(g, 2, -2, 0.45, 0.3, 0.7); },
  briefkasten(g) { m(B(0.08, 1.1, 0.08), C.tinte, g, 0, 0.55, 0); m(B(0.4, 0.3, 0.5), C.gelb, g, 0, 1.2, 0, { ol: 0.02 }); col(g, 0, 0, 0.1, 0.1, 1.3); },
  kreuz(g) { m(B(0.15, 2.2, 0.15), C.holz, g, 0, 1.1, 0); m(B(0.9, 0.15, 0.15), C.holz, g, 0, 1.7, 0); m(B(0.7, 0.08, 0.3), C.dach, g, 0, 2.25, 0); col(g, 0, 0, 0.1, 0.1, 2.2); },
  schaukel(g) { for (const s of [-1, 1]) { m(B(0.1, 2.4, 0.1), C.holz, g, s * 1.2, 1.2, 0.5, { rx: 0.2 }); m(B(0.1, 2.4, 0.1), C.holz, g, s * 1.2, 1.2, -0.5, { rx: -0.2 }); } m(B(2.5, 0.12, 0.12), C.holz, g, 0, 2.35, 0); for (const s of [-1, 1]) m(B(0.02, 1.6, 0.02), C.tinte, g, s * 0.3, 1.55, 0, { shadow: false }); m(B(0.8, 0.06, 0.3), C.rot, g, 0, 0.75, 0); col(g, 0, 0, 1.3, 0.6, 2.4); },
};
const ROADFEAT = ['bank', 'wegweiser', 'heu', 'picknick', 'marterl', 'bienen', 'holz', 'stand', 'baustelle', 'briefkasten', 'kreuz', 'zelt', 'schaukel', 'bank', 'heu'];

// Kleiner Hof: Scheune, Zaun, Tröge (Kühe und Hühner kommen als Requisiten)
function farm(g, R) {
  const W = 8, D = 10, H = 4.5;
  m(B(W, H, D), R() < 0.5 ? C.holz : '#A0522D', g, 0, H / 2, 0, { ol: 0.04 }); col(g, 0, 0, W / 2, D / 2, H);
  for (const s of [-1, 1]) m(B(W / 2 + 1, 0.25, D + 1), C.dach, g, s * W / 4, H + 1.2, 0, { rz: -s * 0.55, ol: 0.04 });
  m(B(2.6, 3, 0.1), C.rot, g, 0, 1.5, D / 2 + 0.05); m(B(2.6, 0.15, 0.12), C.weiss, g, 0, 1.5, D / 2 + 0.1, { rz: 0.85, shadow: false }); m(B(2.6, 0.15, 0.12), C.weiss, g, 0, 1.5, D / 2 + 0.1, { rz: -0.85, shadow: false });
  // Weidezaun
  const P = 9; for (let i = -P; i <= P; i += 2.2) for (const [x, z] of [[i, D / 2 + 9], [-P - 0.5, i + D / 2], [P + 0.5, i + D / 2]]) if (z > D / 2 + 1 || Math.abs(x) > P) m(B(0.12, 1, 0.12), C.holzHell, g, x, 0.5, z, { shadow: false });
  for (const hy of [0.45, 0.85]) { m(B(P * 2, 0.08, 0.06), C.holzHell, g, 0, hy, D / 2 + 9, { shadow: false }); for (const s of [-1, 1]) m(B(0.06, 0.08, 9), C.holzHell, g, s * (P + 0.5), hy, D / 2 + 4.5, { shadow: false }); }
  col(g, 0, D / 2 + 9, P, 0.1, 1, { trip: true }); for (const s of [-1, 1]) col(g, s * (P + 0.5), D / 2 + 4.5, 0.1, 4.5, 1, { trip: true });
  m(B(2, 0.5, 0.6), C.fels, g, -4, 0.25, D / 2 + 4); col(g, -4, D / 2 + 4, 1, 0.3, 0.5, { trip: true });
  m(new THREE.CylinderGeometry(0.15, 0.15, 8, 6), C.holz, g, W / 2 + 2, 4, -2); // Mast
}

// ---------------- Aufbau ----------------
const okSpot = (x, z, r) => { const y = terrainY(x, z); if (y < 1.3) return false; for (const [fx, fz, , , fo] of FLATS) if (Math.hypot(x - fx, z - fz) < fo + 8) return false; for (const o of near(x, z)) if (Math.abs(o.x - x) < (o.hx || o.r || 0) + r && Math.abs(o.z - z) < (o.hz || o.r || 0) + r) return false; const e = 1.5; const s = Math.abs(terrainY(x + e, z) - terrainY(x - e, z)) + Math.abs(terrainY(x, z + e) - terrainY(x, z - e)); return s < 2.4; };
export const FARMS = [];
export function buildLife(scene) {
  const R = rng(2027), tiles = new Map();
  const tile = (x, z) => { const k = Math.floor(x / 160) * 1000 + Math.floor(z / 160); if (!tiles.has(k)) { const g = new THREE.Group(); g.userData.c = [(Math.floor(x / 160) + 0.5) * 160, (Math.floor(z / 160) + 0.5) * 160]; tiles.set(k, g); } return tiles.get(k); };
  // Strassenrand
  let n = 0, poles = [];
  for (const Rd of ROADS) {
    const P = Rd.pts; let carry = 10;
    for (let i = 0; i < P.length - 1; i++) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L;
      for (let t = carry; t < L; t += 16 + R() * 22) {
        carry = 0; let side = R() < 0.5 ? -1 : 1, off = Rd.w + 3.5 + R() * 3;
        let x = ax + dx * t - dz * off * side, z = az + dz * t + dx * off * side;
        if (!okSpot(x, z, 2)) { side = -side; x = ax + dx * t - dz * off * side; z = az + dz * t + dx * off * side; if (!okSpot(x, z, 2)) continue; }
        const kind = ROADFEAT[(R() * ROADFEAT.length) | 0], rot = Math.atan2(dz * side, -dx * side) + Math.PI / 2 * 0;
        const g = grp(tile(x, z), x, z, Math.atan2(-dz * side * -1, dx * side) + (R() - 0.5) * 0.3); FEAT[kind](g, R); n++;
      }
      // Strommasten entlang langer Strassen
      if (L > 40) for (let t = 6; t < L; t += 26) { const x = ax + dx * t + dz * (Rd.w + 2.5), z = az + dz * t - dx * (Rd.w + 2.5); const y = terrainY(x, z); if (y < 1 || FLATS.some(([fx, fz, , , fo]) => Math.hypot(x - fx, z - fz) < fo)) { poles.push(null); continue; } const g = grp(tile(x, z), x, z, Math.atan2(dx, dz)); m(new THREE.CylinderGeometry(0.1, 0.14, 7, 6), '#7A5A3A', g, 0, 3.5, 0); m(B(1.6, 0.12, 0.12), '#7A5A3A', g, 0, 6.6, 0, { ry: Math.PI / 2 }); col(g, 0, 0, 0.14, 0.14, 7, { circle: false }); poles.push([x, y + 6.7, z]); }
      poles.push(null);
    }
  }
  // Leitungen zwischen Masten
  for (let i = 0; i < poles.length - 1; i++) { const a = poles[i], b = poles[i + 1]; if (!a || !b) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (L > 40) continue; const w = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, L, 3), toon('#22303A')); w.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.25, (a[2] + b[2]) / 2); w.lookAt(b[0], b[1] - 0.25, b[2]); w.rotateX(Math.PI / 2); tile(a[0], a[2]).add(w); }
  // Höfe auf offenen Wiesen
  for (let k = 0; k < 900 && FARMS.length < 16; k++) {
    const x = (R() - 0.5) * 1000, z = (R() - 0.5) * 900;
    if (forestK(x, z) > 0.2 || !okSpot(x, z, 14) || !okSpot(x + 8, z + 12, 6) || !okSpot(x - 8, z + 12, 6)) continue;
    if (FARMS.some(f => Math.hypot(f.x - x, f.z - z) < 120)) continue;
    const rot = R() * 6.28, g = grp(tile(x, z), x, z, rot); farm(g, R);
    const c = Math.cos(rot), s = Math.sin(rot); FARMS.push({ x, z, rot, pen: [x + 9 * s, z + 9 * c] });
  }
  // zusammenführen pro Kachel
  for (const g of tiles.values()) { const [cx, cz] = g.userData.c; const b = bake(g); scene.add(b); CHUNKS.push({ mesh: b, x: cx, z: cz, far: 330 }); }
  return { n, farms: FARMS.length };
}

// ---------------- Verkehr ----------------
const CARCOLS = ['#C8352B', '#2F4E8C', '#F2C230', '#4F8F4A', '#F3F1EA', '#8C6BB0', '#E07B39', '#22303A', '#3FA7A0', '#E58FA8'];
export const traffic = [];
export function buildTraffic(scene) {
  const R = rng(55);
  const longRoads = ROADS.filter(r => r.pts.length > 4);
  for (let i = 0; i < 14; i++) {
    const rd = longRoads[i % longRoads.length], kind = i % 7 === 3 ? 'bus' : i % 7 === 5 ? 'traktor' : 'auto';
    const seg = (R() * (rd.pts.length - 1)) | 0, [x, z] = rd.pts[seg];
    const v = new Vehicle(scene, kind, x, z, 0); v.ai = { rd, seg, dir: R() < 0.5 ? 1 : -1, t: R(), sp: kind === 'auto' ? 10 + R() * 4 : kind === 'bus' ? 9 : 6, wait: 0 };
    v.driver = 'ai'; v.home = [x, z, 0];
    if (kind === 'auto') { const col = CARCOLS[i % CARCOLS.length]; v.body.traverse(o => { if (o.isMesh && o.material && o.material.color && o.material.color.getHexString() === '5e86a8') o.material = toon(col); }); }
    // Fahrer-Beamtli als einfache Figur
    const d = new THREE.Group(); m(new THREE.SphereGeometry(0.28, 10, 8), ['#7A8F5A', '#B5654A', '#6E7FA6', '#C9A24A'][i % 4], d, 0, 0, 0); m(new THREE.CylinderGeometry(0.2, 0.24, 0.12, 10), C.tinte, d, 0, 0.27, 0); d.position.set(kind === 'bus' ? -0.6 : 0, kind === 'bus' ? 2.0 : kind === 'traktor' ? 2.0 : 1.35, kind === 'bus' ? 3.0 : kind === 'traktor' ? -0.6 : -0.1); v.body.add(d);
    traffic.push(v);
  }
}
// nur der Host bewegt den Verkehr; Kollisionen mit Figuren macht interact() in main.js
export function stepTraffic(dt, chars, hooks) {
  for (const v of traffic) {
    if (v.driver !== 'ai') continue;
    const A = v.ai, P = A.rd.pts; let i = A.seg, j = i + 1;
    if (A.dir < 0) { i = A.seg + 1; j = A.seg; }
    const [ax, az] = P[i], [bx, bz] = P[j], L = Math.hypot(bx - ax, bz - az) || 1;
    // langsamer, wenn jemand vor dem Auto steht
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw); let block = false;
    for (const c of chars) { if (c.inVeh) continue; const dx = c.p.x - v.p.x, dz = c.p.z - v.p.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); if (ahead > 0 && ahead < 9 && side < 2) { block = true; break; } }
    const target = block ? 0 : A.sp; v.speed += (target - v.speed) * Math.min(1, dt * (block ? 3 : 0.8));
    if (block && !A.honk) { A.honk = 2.5; hooks.honk(v); } A.honk = Math.max(0, (A.honk || 0) - dt);
    A.t += v.speed * dt / L;
    if (A.t >= 1) { A.t = 0; A.seg += A.dir; if (A.seg < 0 || A.seg >= P.length - 1) { A.dir *= -1; A.seg = Math.max(0, Math.min(P.length - 2, A.seg)); } continue; }
    // rechts fahren
    const nx = (bz - az) / L, nz = -(bx - ax) / L, off = A.rd.w * 0.45;
    const x = ax + (bx - ax) * A.t + nx * off, z = az + (bz - az) * A.t + nz * off;
    const ty = Math.atan2(bx - ax, bz - az); let d = ty - v.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); v.yaw += d * Math.min(1, dt * 4);
    const gy = groundAt(x, v.p.y + 1.5, z, 1.5)[0];
    v.v.set((x - v.p.x) / Math.max(dt, 1e-3), 0, (z - v.p.z) / Math.max(dt, 1e-3)); if (v.v.length() > 30) v.v.set(0, 0, 0);
    v.p.set(x, Math.max(gy, SEA - 0.3), z);
    const g2 = groundAt(x + fx * 1.5, v.p.y + 1.5, z + fz * 1.5, 1.5)[0]; v.pitch += (Math.atan2(g2 - gy, 1.5) - v.pitch) * Math.min(1, dt * 6); v.roll *= 0.9;
    v.spinA = (v.spinA || 0) + v.speed * dt / 0.4;
  }
}

// ---------------- Vögel ----------------
const flocks = [];
export function buildBirds(scene) {
  const R = rng(9), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0.1, 0, 0, -0.15, 0, 0.05, 0.2, 0.5, 0, 0.1, 0, 0, -0.15, 0, 0.05, 0.2], 3)); geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({ color: '#22303A', side: THREE.DoubleSide });
  for (let f = 0; f < 10; f++) {
    const g = new THREE.Group(); const cx = (R() - 0.5) * 900, cz = (R() - 0.5) * 800; g.userData = { cx, cz, r: 20 + R() * 40, h: Math.max(terrainY(cx, cz), 0) + 25 + R() * 25, sp: 0.15 + R() * 0.2, a: R() * 6.28 };
    for (let i = 0; i < 5 + (R() * 5 | 0); i++) { const b = new THREE.Mesh(geo, mat); b.position.set((R() - 0.5) * 6, (R() - 0.5) * 2, (R() - 0.5) * 6); b.scale.setScalar(1.4); b.userData.ph = R() * 6; g.add(b); }
    scene.add(g); flocks.push(g);
  }
}
export function stepBirds(dt, t) {
  for (const g of flocks) { const u = g.userData; u.a += u.sp * dt; g.position.set(u.cx + Math.cos(u.a) * u.r, u.h + Math.sin(u.a * 2) * 2, u.cz + Math.sin(u.a) * u.r); g.rotation.y = -u.a; for (const b of g.children) b.scale.y = 1 + Math.sin(t * 9 + b.userData.ph) * 0.8; }
}

// Wanderer folgen den Strassen (werden als Dorfleute in main.js angelegt)
export function hikerRoute(i) { const longRoads = ROADS.filter(r => r.pts.length > 4); return longRoads[i % longRoads.length]; }
