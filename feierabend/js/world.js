// Die Insel «Feierabend»: sanfte Hügel, Dorf in der Mitte, Strand, Weiher, Wald, Strassen.
// Alles prozedural, aber von Hand platziert: Hügel, Strassen und Häuser stehen an festen Orten.
import * as THREE from 'three';
import { PAL, rng } from './palette.js';
import { toon, outline, inkLine } from './toon.js';
import { clamp, lerp, smooth, noise2, fbm, segDist, bake, tint, merge } from './geo.js';
import { setTerrain, terrainY, addBox, SEA } from './solid.js';

export const C = {
  gras: '#7DB04B', gras2: '#5E9A3E', gras3: '#9CC25A', wald: '#4E8237', sand: '#E8D39A', fels: '#9A9488', erde: '#8C6A45',
  strasse: '#6E6A66', weg: '#C9B48A', wasser: '#4DB6E0', holz: PAL.chalet, holzHell: '#B07A48', putz: '#EDE6D6', dach: '#7A4A32', dach2: '#5E5A58',
  rot: PAL.rot, blau: PAL.gletscher, gelb: '#E8B83A', tinte: PAL.tinte, schnee: PAL.schnee, ocker: PAL.ocker, gruen: '#3F7A3A', rosa: '#E58FA8', weiss: '#F6F3EA', lila: '#8C6BB0',
};

// ================= Grosse Karte (ca. 1300 × 1300 m) =================
// Mitte: die alte Insel mit Dorf. Darum herum Landstücke («Blobs»): Berge im Norden, Bauernland im Westen,
// Hafenstadt im Osten, Industrie im Südosten, Wald im Südwesten, Leuchtturm-Insel draussen im Osten.
// Hügel: [x, z, Höhe, Radius]
export const HILLS = [[88, -78, 21, 34], [60, -95, 9, 30], [-86, 18, 11, 30], [-70, 60, 6, 26], [30, 92, 5, 24], [105, 30, 7, 22], [-40, -100, 8, 26], [-110, -40, 6, 22],
  [-300, 360, 22, 46], [-380, 260, 10, 40], [-230, 420, 12, 40], [600, 250, 13, 30], [200, -120, 10, 40], [-470, -120, 14, 50], [360, 120, 8, 40]];
const POND = [-46, -62, 4.2, 13];
// Landstücke: [x, z, rx, rz]
const BLOBS = [[-20, -390, 300, 200], [-390, 20, 210, 240], [320, -50, 190, 175], [300, 270, 170, 135], [-300, 330, 210, 175], [600, 250, 62, 50], [170, -230, 120, 90], [-200, -230, 120, 90], [-25, -170, 95, 75], [180, 0, 120, 70], [130, 190, 90, 80], [-200, 160, 90, 90], [-200, 30, 100, 70]];
// Berggipfel: [x, z, Höhe, Radius]
export const PEAKS = [[-90, -470, 112, 95], [60, -500, 96, 85], [-200, -430, 78, 75], [150, -420, 70, 70], [-20, -560, 90, 80], [-300, -360, 50, 70]];
// Ebene Plätze: [x, z, Höhe, Radius innen, Radius aussen] (Dorf, Bergdorf, Hafen, Industrie, Bauernhof, Talstation)
export const FLATS = [[0, 0, 2.4, 36, 50], [-30, -350, 44, 40, 62], [400, -30, 2.2, 70, 100], [300, 260, 3.0, 75, 100], [-390, 20, 4.0, 60, 110], [-30, -165, 3.4, 14, 26], [575, 228, 2.6, 12, 22], [-200, -230, 7, 14, 30], [340, 36, 2.4, 9, 16]];
export const BUNKER = { x: -200, z: -230, w: 14, d: 10 };   // geheimer Bunker (nur über die Luke im Gemeindehaus)
export const LOCKS = [ // Gebiete nach Rang: [Name, x, z, Radius, Rang]
  ['Hafenstadt', 400, -30, 150, 1], ['Leuchtturm-Insel', 600, 250, 80, 1], ['Bergdorf', -30, -390, 200, 2], ['Industrie', 300, 260, 125, 3]];
export const CAVE = { x: -300, z0: 316, z1: 368, w: 3.2, floor: 6.2, cx: -300, cz: 374, cr: 8.5 };   // Höhle im Wald
export const HARBOR = { x0: 455, x1: 560, z0: -90, z1: 30 };   // Hafenbecken (Wasser)
export const SEILBAHN = { a: [-30, -172], b: [-30, -318] };
export const FERRY = { a: [470, 18], b: [560, 214] };
// Strassen als Linienzüge
export const ROADS = [
  { w: 3.4, pts: ringPts(0, 0, 33, 28) },
  { w: 3.2, pts: [[23, -24], [44, -40], [62, -58], [76, -70], [84, -76]] },
  { w: 3.2, pts: [[0, 33], [2, 55], [8, 78], [14, 98], [16, 112]] },
  { w: 3.2, pts: [[-33, 2], [-55, 6], [-78, 14], [-96, 26], [-150, 34], [-220, 30], [-300, 22], [-360, 18], [-420, 20]] },
  { w: 3.0, pts: [[33, 4], [60, 8], [88, 18], [104, 40], [96, 66], [70, 86], [40, 98], [14, 98]] },
  { w: 2.6, pts: [[-24, -24], [-36, -44], [-44, -48]] },
  // Norden: zur Talstation, dann Serpentinen ins Bergdorf
  { w: 3.2, pts: [[-12, -32], [-18, -70], [-26, -120], [-30, -158], [-60, -190], [-100, -205], [-60, -232], [10, -248], [40, -262], [-10, -280], [-70, -296], [-50, -318], [-34, -332]] },
  // Osten: zum Hafen
  { w: 3.4, pts: [[88, 18], [150, 6], [220, -14], [300, -26], [360, -30], [440, -30]] },
  // Südosten: Industrie
  { w: 3.4, pts: [[104, 40], [160, 110], [220, 190], [270, 240], [300, 255]] },
  // Südwesten: Wald
  { w: 2.8, pts: [[-150, 34], [-180, 120], [-220, 220], [-260, 300], [-280, 330]] },
];
function ringPts(cx, cz, r, n) { const a = []; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2; a.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]); } return a; }
// Strassenstücke in einem Raster für schnelle Abfragen
const RCELL = 32, rgrid = new Map(), SEGS = [];
for (const R of ROADS) for (let i = 0; i < R.pts.length - 1; i++) {
  const [ax, az] = R.pts[i], [bx, bz] = R.pts[i + 1], s = { ax, az, bx, bz, w: R.w }; SEGS.push(s);
  for (let gx = Math.floor((Math.min(ax, bx) - 10) / RCELL); gx <= Math.floor((Math.max(ax, bx) + 10) / RCELL); gx++)
    for (let gz = Math.floor((Math.min(az, bz) - 10) / RCELL); gz <= Math.floor((Math.max(az, bz) + 10) / RCELL); gz++) { const k = gx * 10000 + gz; if (!rgrid.has(k)) rgrid.set(k, []); rgrid.get(k).push(s); }
}
const segsNear = (x, z) => rgrid.get(Math.floor(x / RCELL) * 10000 + Math.floor(z / RCELL)) || [];
export function roadDist(x, z) {
  let best = 1e9, w = 3;
  for (const s of segsNear(x, z)) { const [d] = segDist(x, z, s.ax, s.az, s.bx, s.bz); if (d < best) { best = d; w = s.w; } }
  return [best, w];
}

function islandD(x, z) { return Math.hypot(x * 0.95, z) + fbm(x * 0.011 + 3, z * 0.011, 3) * 30; }
export function landK(x, z) {
  let k = smooth(150, 108, islandD(x, z));
  const n = fbm(x * 0.008 - 11, z * 0.008 + 5, 3) * 0.22;
  for (const [bx, bz, rx, rz] of BLOBS) { const d = Math.hypot((x - bx) / rx, (z - bz) / rz) + n; if (d < 1.2) k = Math.max(k, smooth(1.12, 0.84, d)); }
  return k;
}
export function mountK(x, z) { return smooth(-170, -280, z) * smooth(1.25, 0.7, Math.hypot((x + 20) / 330, (z + 420) / 220)); }
function rawH(x, z) {
  const land = landK(x, z);
  let h = -7 * (1 - land) + land * (2.3 + fbm(x * 0.018, z * 0.018, 3) * 2.2);
  for (const [hx, hz, hh, r] of HILLS) { const dx = x - hx, dz = z - hz; if (Math.abs(dx) > r * 3 || Math.abs(dz) > r * 3) continue; h += hh * Math.exp(-(dx * dx + dz * dz) / (r * r) * 1.6) * land; }
  // Berge: Gipfel plus zerklüfteter Grat
  const mk = mountK(x, z);
  if (mk > 0) {
    let m = 0; for (const [px, pz, ph, r] of PEAKS) { const dx = x - px, dz = z - pz; m = Math.max(m, ph * Math.exp(-(dx * dx + dz * dz) / (r * r) * 1.1)); }
    const ridge = 1 - Math.abs(fbm(x * 0.012 + 7, z * 0.012 - 3, 4)); m += ridge * ridge * 26 * mk + fbm(x * 0.05, z * 0.05, 2) * 3 * mk;
    h += m * mk * land;
  }
  { const q = ((x - POND[0]) ** 2 + (z - POND[1]) ** 2) / (POND[3] * POND[3]); h -= POND[2] * smooth(1.25, 0.3, q); }
  // Bergsee
  { const q = ((x + 140) ** 2 + (z + 330) ** 2) / (26 * 26); if (q < 2) h = lerp(h, Math.min(h, 22), smooth(1.6, 0.6, q)); }
  for (const [fx, fz, fh, r0, r1] of FLATS) { const d = Math.hypot(x - fx, z - fz); if (d < r1) h = lerp(h, fh + noise2(x * 0.05, z * 0.05) * 0.15, smooth(r1, r0, d)); }
  // Höhlengang und Kammer: Graben auf Bodenhöhe (das Dach kommt in regions.js)
  { const c = CAVE, dx = Math.abs(x - c.x); if (z > c.z0 - 10 && z < c.z1 + 2 && dx < c.w + 3) h = lerp(h, c.floor, smooth(c.w + 3, c.w + 0.5, dx) * smooth(c.z0 - 10, c.z0 - 2, z));
    const dc = Math.hypot(x - c.cx, z - c.cz); if (dc < c.cr + 3) h = lerp(h, c.floor, smooth(c.cr + 3, c.cr + 0.5, dc)); }
  // Hafenbecken
  { const { x0, x1, z0, z1 } = HARBOR; if (x > x0 - 8 && z > z0 - 8 && z < z1 + 8) { const e = Math.min(x - x0, z - z0, z1 - z); h = lerp(h, -6, smooth(-1, 2, e)); } }
  return h;
}
// Strasse: quer eben, sanft eingebettet
function finalH(x, z) {
  let h = rawH(x, z), best = 9, bh = 0;
  for (const s of segsNear(x, z)) { const [d, t] = segDist(x, z, s.ax, s.az, s.bx, s.bz); if (d < best) { best = d; bh = rawH(lerp(s.ax, s.bx, t), lerp(s.az, s.bz, t)); } }
  if (best < 9) h = lerp(h, Math.max(bh, 0.6) + 0.02, smooth(8.5, 3.2, best));
  return h;
}

// ----------------------------------------------------------------
export const N = 651, STEP = 2, X0 = -650, Z0 = -650;
const CH = 32;                       // Zellen pro Geländestück (64 m)
export const CHUNKS = [];            // { mesh, x, z }
export function buildTerrain(scene) {
  const H = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = finalH(X0 + i * STEP, Z0 + j * STEP);
  setTerrain(N, STEP, X0, Z0, H);
  const col = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3);
  const cG = new THREE.Color(C.gras), cG2 = new THREE.Color(C.gras2), cG3 = new THREE.Color(C.gras3), cW = new THREE.Color(C.wald), cS = new THREE.Color(C.sand), cF = new THREE.Color(C.fels), cE = new THREE.Color(C.erde), cU = new THREE.Color('#3E7FA0'), cSn = new THREE.Color(C.schnee), cFeld = [new THREE.Color('#D9B95A'), new THREE.Color('#8C6A45'), new THREE.Color('#9CC25A'), new THREE.Color('#C9A24A')], cAs = new THREE.Color('#8E8A84'), tmp = new THREE.Color();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = X0 + i * STEP, z = Z0 + j * STEP, h = H[k];
    const hl = H[j * N + Math.max(0, i - 1)], hr = H[j * N + Math.min(N - 1, i + 1)], hu = H[Math.max(0, j - 1) * N + i], hd = H[Math.min(N - 1, j + 1) * N + i];
    const nx = hl - hr, nz = hu - hd, ny = 2 * STEP, nl = Math.hypot(nx, ny, nz); nor[k * 3] = nx / nl; nor[k * 3 + 1] = ny / nl; nor[k * 3 + 2] = nz / nl;
    const slope = Math.hypot(hr - hl, hd - hu) / (2 * STEP);
    const p = fbm(x * 0.03, z * 0.03, 2);
    tmp.copy(cG).lerp(p > 0 ? cG3 : cG2, Math.abs(p) * 1.3);
    if (forestK(x, z) > 0.4) tmp.lerp(cW, 0.55);
    // Felder im Bauernland: Streifen
    const fd = Math.hypot(x + 390, z - 20); if (fd < 200 && fd > 40) { const fi = Math.floor((x + 1000) / 26) + Math.floor((z + 1000) / 60) * 3; tmp.lerp(cFeld[((fi % 4) + 4) % 4], 0.55 * smooth(200, 170, fd)); }
    // Industrie: Asphalt
    { const d = Math.hypot(x - 300, z - 260); if (d < 85) tmp.lerp(cAs, smooth(85, 70, d) * 0.85); }
    if (slope > 0.55) tmp.lerp(cF, smooth(0.55, 0.9, slope));
    { const sl = 52 - mountK(x, z) * 14; if (h > sl) tmp.lerp(cSn, smooth(sl, sl + 10, h + fbm(x * 0.04, z * 0.04, 2) * 8) * (slope > 1.1 ? 0.5 : 1)); }
    const sandK = smooth(1.5, 0.7, h); if (sandK > 0) tmp.lerp(cS, sandK);
    if (h < -0.3) tmp.lerp(cU, smooth(-0.3, -3, h));
    const [rd] = roadDist(x, z); if (rd < 5.5 && h > 0.4) tmp.lerp(cE, smooth(5.5, 3.5, rd) * 0.35);
    col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
  }
  const mat = toon('#ffffff', { vertexColors: true });
  for (let cj = 0; cj < N - 1; cj += CH) for (let ci = 0; ci < N - 1; ci += CH) {
    const ni = Math.min(CH, N - 1 - ci) + 1, nj = Math.min(CH, N - 1 - cj) + 1;
    // ganz unter Wasser und flach? weglassen
    let mx = -99; for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) mx = Math.max(mx, H[(cj + j) * N + ci + i]);
    if (mx < -4.5) continue;
    const pos = new Float32Array(ni * nj * 3), c = new Float32Array(ni * nj * 3), nn = new Float32Array(ni * nj * 3), idx = [];
    for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) { const k = (cj + j) * N + ci + i, q = j * ni + i; pos[q * 3] = X0 + (ci + i) * STEP; pos[q * 3 + 1] = H[k]; pos[q * 3 + 2] = Z0 + (cj + j) * STEP; for (let e = 0; e < 3; e++) { c[q * 3 + e] = col[k * 3 + e]; nn[q * 3 + e] = nor[k * 3 + e]; } }
    for (let j = 0; j < nj - 1; j++) for (let i = 0; i < ni - 1; i++) { const a = j * ni + i, b = a + 1, cc = a + ni, d = cc + 1; idx.push(a, cc, b, b, cc, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.keep = true; scene.add(m);
    CHUNKS.push({ mesh: m, x: X0 + (ci + CH / 2) * STEP, z: Z0 + (cj + CH / 2) * STEP, far: 720 });
  }
  const wg = new THREE.PlaneGeometry(5000, 5000, 1, 1); wg.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(wg, new THREE.MeshToonMaterial({ color: C.wasser, transparent: true, opacity: 0.86 }));
  water.position.y = SEA; water.receiveShadow = true; scene.add(water);
  // Meeresgrund unter weggelassenen Tiefsee-Stücken
  const deep = new THREE.Mesh(wg, toon('#3E7FA0')); deep.position.y = -6.6; scene.add(deep);
  return { water };
}
// Sichtweite: nur nahe Stücke zeigen (Gelände, Bäume, Gebiete)
export function updateChunks(x, z) { for (const c of CHUNKS) { const d = Math.hypot(c.x - x, c.z - z); c.mesh.visible = d < c.far && !c.mesh.userData.hidden; } }

export function forestK(x, z) {
  if (Math.hypot(x, z) < 52) return 0;
  let f = 0;
  const d = islandD(x, z); if (d < 132) f = smooth(0.05, 0.35, fbm(x * 0.012 + 40, z * 0.012 - 7, 3)) * smooth(132, 118, d);
  // grosser Wald im Südwesten
  { const q = Math.hypot((x + 300) / 190, (z - 330) / 160); if (q < 1) f = Math.max(f, smooth(1, 0.7, q) * (0.75 + fbm(x * 0.02, z * 0.02, 2) * 0.5)); }
  // Bergwald an den unteren Hängen
  const mk = mountK(x, z); if (mk > 0.2) f = Math.max(f, mk * smooth(-0.1, 0.25, fbm(x * 0.015 - 3, z * 0.015 + 9, 3)) * 0.9);
  // sonst verstreut auf allen Landstücken
  const lk = landK(x, z); if (lk > 0.9) f = Math.max(f, smooth(0.25, 0.5, fbm(x * 0.01 + 90, z * 0.01, 3)) * 0.6);
  for (const [fx, fz, , , r1] of FLATS) if (Math.hypot(x - fx, z - fz) < r1) return 0;
  return f;
}

// ---------------- Strassenbänder ----------------
export function buildRoads(scene) {
  const mat = toon(C.strasse, { side: THREE.DoubleSide }), line = toon(C.weiss, { side: THREE.DoubleSide });
  for (const R of ROADS) {
    const P = R.pts, pts = [];
    for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5); for (let k = 0; k < n; k++) pts.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]); }
    pts.push(P[P.length - 1]);
    const pos = [], ind = [], lp = [], li = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const nx = -dz, nz = dx, [x, z] = pts[i];
      for (const s of [-1, 1]) { const px = x + nx * R.w * s, pz = z + nz * R.w * s; pos.push(px, terrainY(px, pz) + 0.06, pz); }
      for (const s of [-1, 1]) { const px = x + nx * 0.09 * s, pz = z + nz * 0.09 * s; lp.push(px, terrainY(px, pz) + 0.075, pz); }
      if (i > 0) { const q = (i - 1) * 2; ind.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); if (i % 3 !== 0) li.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ind); g.computeVertexNormals();
    const rm = new THREE.Mesh(g, mat); rm.receiveShadow = true; rm.userData.keep = true; scene.add(rm);
    if (R.w >= 3) { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setIndex(li); lg.computeVertexNormals(); const lm = new THREE.Mesh(lg, line); lm.receiveShadow = true; scene.add(lm); }
  }
}

// ---------------- Bäume (instanziert, in Kacheln zu 128 m) ----------------
function roundTree() {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.18, 0.26, 1.6, 7); trunk.translate(0, 0.8, 0); parts.push(tint(trunk, C.holz));
  const blobs = [[0, 2.4, 0, 1.3], [0.7, 2.1, 0.2, 0.9], [-0.6, 2.2, -0.3, 0.95], [0.1, 3.1, 0.1, 0.9], [-0.2, 2.0, 0.7, 0.8]];
  for (const [x, y, z, r] of blobs) { const s = new THREE.IcosahedronGeometry(r, 1); s.translate(x, y, z); parts.push(tint(s, '#ffffff')); }
  return merge(parts);
}
function pineTree() {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.15, 0.22, 1.2, 6); trunk.translate(0, 0.6, 0); parts.push(tint(trunk, C.holz));
  for (let k = 0; k < 3; k++) { const c = new THREE.ConeGeometry(1.5 - k * 0.38, 1.7, 8); c.translate(0, 1.6 + k * 1.05, 0); parts.push(tint(c, '#ffffff')); }
  return merge(parts);
}
function treeMat() {
  const mat = toon('#ffffff', { vertexColors: true });
  mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n vColor = color.r > 0.9 ? instanceColor : color;\n#endif'); };
  return mat;
}
function treeMesh(geo, mat, list, cols) {
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), cc = new THREE.Color();
  list.forEach((t, i) => { e.set(0, t.r, 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.s, t.s * t.sy, t.s)); im.setMatrixAt(i, m4); im.setColorAt(i, cc.set(t.snow ? '#E8ECEA' : cols[i % cols.length]).offsetHSL(0, 0, (t.l || 0))); });
  im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
  return im;
}
export function buildTrees(scene, blocked) {
  const R = rng(77), tiles = new Map();
  const tryPut = (x, z, kind, s) => {
    const y = terrainY(x, z); if (y < 1.2) return;
    if (roadDist(x, z)[0] < 6) return;
    if (blocked(x, z, 3)) return;
    const k = Math.floor(x / 128) * 1000 + Math.floor(z / 128); if (!tiles.has(k)) tiles.set(k, { round: [], pine: [] });
    const t = { x, y: y - 0.1, z, r: R() * 6.28, s, sy: 0.9 + R() * 0.25, l: (R() - 0.5) * 0.08, snow: y > 56 };
    tiles.get(k)[kind ? 'pine' : 'round'].push(t);
    addBox({ circle: true, x, z, r: 0.35 * s, y0: y - 1, y1: y + 4 * s });
  };
  for (let gz = -640; gz < 640; gz += 4) for (let gx = -640; gx < 640; gx += 4) {
    const x = gx + R() * 3.6, z = gz + R() * 3.6, f = forestK(x, z), y = terrainY(x, z);
    if (y > 75) continue;
    if (f > 0.3 && R() < f * 0.5) tryPut(x, z, y > 9 || R() < 0.35 || mountK(x, z) > 0.3 ? 1 : 0, 0.9 + R() * 0.6);
    else if (f <= 0.3 && R() < 0.012 && Math.hypot(x, z) > 52 && landK(x, z) > 0.95) tryPut(x, z, R() < 0.3 ? 1 : 0, 0.8 + R() * 0.5);
  }
  for (const [x, z] of [[-14, -14], [15, 15], [-18, 12], [20, -10], [-40, -20], [42, 26], [8, -40], [-8, 44]]) tryPut(x, z, 0, 1.15);
  const rg = roundTree(), pg = pineTree(), mat = treeMat();
  let n = 0;
  for (const [k, t] of tiles) {
    const cx = (Math.floor(k / 1000) + 0.5) * 128, cz = ((k % 1000 + 1000) % 1000 + 0.5) * 128;  // nur grob für Sichtweite
    for (const [list, geo, cols] of [[t.round, rg, ['#6FAE45', '#5C9C3C', '#86BE52', '#79A944', '#D9A441']], [t.pine, pg, ['#3F7A43', '#4A8648', '#376B3C']]]) {
      if (!list.length) continue; n += list.length;
      const im = treeMesh(geo, mat, list, cols); scene.add(im);
      CHUNKS.push({ mesh: im, x: list[0].x, z: list[0].z, far: 360 });
    }
  }
  console.log('Bäume:', n);
}

// ---------------- Wolken, Himmel ----------------
export function buildSky(scene) {
  const g = new THREE.SphereGeometry(1300, 24, 12); const c = [], top = new THREE.Color('#5FA6DA'), hor = new THREE.Color('#CBE6F2');
  for (let i = 0; i < g.attributes.position.count; i++) { const y = g.attributes.position.getY(i) / 1300; const k = clamp(y * 2.2, 0, 1); const cc = hor.clone().lerp(top, k); c.push(cc.r, cc.g, cc.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const sky = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })); scene.add(sky);
  const clouds = new THREE.Group(); const R = rng(5), cm = toon('#ffffff');
  for (let i = 0; i < 40; i++) {
    const cl = new THREE.Group(); const n = 4 + Math.floor(R() * 4);
    for (let k = 0; k < n; k++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + R() * 4, 1), cm); s.position.set((k - n / 2) * 5 + R() * 2, R() * 3, R() * 4); s.scale.y = 0.7; cl.add(s); }
    const a = R() * 6.28, r = 120 + R() * 560; cl.position.set(Math.cos(a) * r, 55 + R() * 35, Math.sin(a) * r); cl.userData.v = 0.6 + R() * 1.2;
    clouds.add(cl);
  }
  scene.add(clouds);
  return { sky, clouds };
}

// ---------------- Kleinkram auf allen Wiesen: Büsche, Blumen, Felsen, Grasbüschel (instanziert, Kacheln zu 128 m) ----------------
export function buildDecor(scene, blocked) {
  const R = rng(4242), tiles = new Map();
  const geos = {
    busch: (() => { const p = []; for (const [x, y, z, r] of [[0, 0.45, 0, 0.6], [0.45, 0.35, 0.1, 0.45], [-0.4, 0.35, -0.15, 0.45], [0.1, 0.4, 0.45, 0.4]]) { const g = new THREE.IcosahedronGeometry(r, 0); g.translate(x, y, z); p.push(tint(g, '#ffffff')); } return merge(p); })(),
    blumen: (() => { const p = []; const cs = ['#D8405A', '#E0B020', '#F6F3EA', '#B58AE0', '#E07028']; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.25 + (i % 3) * 0.35, st = new THREE.CylinderGeometry(0.015, 0.015, 0.3, 3); st.translate(Math.cos(a) * r, 0.15, Math.sin(a) * r); p.push(tint(st, '#3F7A3A')); const b = new THREE.IcosahedronGeometry(0.07, 0); b.translate(Math.cos(a) * r, 0.32, Math.sin(a) * r); p.push(tint(b, cs[i % 5])); } return merge(p); })(),
    fels: (() => { const g = new THREE.DodecahedronGeometry(0.7, 0); g.scale(1.2, 0.7, 1); g.translate(0, 0.2, 0); return tint(g, '#ffffff'); })(),
    gras: (() => { const p = []; for (let i = 0; i < 5; i++) { const c = new THREE.ConeGeometry(0.06, 0.45, 3); c.rotateZ((i - 2) * 0.25); c.translate((i - 2) * 0.07, 0.2, (i % 2) * 0.06); p.push(tint(c, '#ffffff')); } return merge(p); })(),
  };
  const cols = { busch: ['#5C9C3C', '#6FAE45', '#4E8A38'], blumen: ['#ffffff'], fels: ['#9A958C', '#8A8478', '#A8A296'], gras: ['#5E9436', '#8CC255', '#4E8530', '#A3C95A'] };
  for (let gz = -640; gz < 640; gz += 3.2) for (let gx = -640; gx < 640; gx += 3.2) {
    const x = gx + R() * 3, z = gz + R() * 3, y = terrainY(x, z); if (y < 1.4 || y > 70) continue;
    const lk = landK(x, z); if (lk < 0.95) continue;
    if (roadDist(x, z)[0] < 4.5) continue;
    let inFlat = false; for (const [fx, fz, , , r1] of FLATS) if (Math.hypot(x - fx, z - fz) < r1 * 0.8) { inFlat = true; break; } if (inFlat || Math.hypot(x, z) < 45) continue;
    const f = forestK(x, z), n = fbm(x * 0.02 + 17, z * 0.02 - 5, 2), roll = R(); let k = null;
    if (y > 55) { if (roll < 0.02) k = 'fels'; }
    else if (f > 0.35) { if (roll < 0.05) k = 'busch'; else if (roll < 0.09) k = 'gras'; }
    else if (roll < 0.025) k = 'busch'; else if (roll < 0.025 + (n > 0.1 ? 0.14 : 0.03)) k = 'blumen'; else if (roll < 0.5) k = 'gras'; else if (roll < 0.505 + (mountK(x, z) > 0.3 ? 0.03 : 0)) k = 'fels';
    if (!k || blocked(x, z, 1.5)) continue;
    const key = Math.floor(x / 128) * 1000 + Math.floor(z / 128); if (!tiles.has(key)) tiles.set(key, {}); const T = tiles.get(key); (T[k] = T[k] || []).push({ x, y: y - 0.05, z, r: R() * 6.28, s: (k === 'fels' ? 0.6 + R() * 1.4 : k === 'gras' ? 1.1 + R() * 0.9 : 0.7 + R() * 0.6), sy: 0.8 + R() * 0.4, l: (R() - 0.5) * 0.08, snow: k === 'fels' && y > 56 });
    if (k === 'busch' && R() < 0.5) addBox({ circle: true, x, z, r: 0.5, y0: y - 1, y1: y + 0.7 });
    if (k === 'fels') addBox({ circle: true, x, z, r: 0.6, y0: y - 1, y1: y + 0.6, trip: true });
  }
  const mat = treeMat(); let n = 0;
  for (const [, T] of tiles) for (const k of Object.keys(T)) { const list = T[k]; n += list.length; const im = treeMesh(geos[k], mat, list, cols[k]); im.castShadow = k !== 'gras' && k !== 'blumen'; scene.add(im); CHUNKS.push({ mesh: im, x: list[0].x, z: list[0].z, far: k === 'gras' ? 120 : k === 'blumen' ? 180 : 280 }); }
  console.log('Kleinkram:', n);
}
