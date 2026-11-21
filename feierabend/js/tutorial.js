// Tutorial beim ersten Start: Schritt für Schritt, mit grüner Markierung am Ziel. Jeder Spieler hat sein eigenes (lokal gespeichert).
import * as THREE from 'three';
import { toon } from './toon.js';
import { terrainY } from './solid.js';

let X = null, step = -1, mark = null, startP = null, hadHeld = false, wait = 0;
const $ = id => document.getElementById(id);
const S = () => X.SPOTS;
const near = (s, r) => s && Math.hypot(s.x - X.me.p.x, s.z - X.me.p.z) < r;

// [Titel, Text, Ziel (oder null), erledigt?]
const STEPS = [
  ['Laufen', 'Lauf mit <b>W A S D</b> ein Stück herum. Mit der Maus schaust du dich um. <b>Shift</b> = rennen.', () => null, () => startP && Math.hypot(X.me.p.x - startP.x, X.me.p.z - startP.z) > 6],
  ['Springen', 'Drück die <b>Leertaste</b> zum Springen.', () => null, () => X.keys.Space],
  ['Aufheben und werfen', 'Geh zur grünen Markierung und <b>klicke</b> auf den Gegenstand, um ihn aufzuheben. Nochmals klicken = werfen (Maus halten = weiter werfen).', () => nearestThing(), () => { if (X.me.held) hadHeld = true; return hadHeld && !X.me.held; }],
  ['Zum Gemeindehaus', 'Hier gibt es Arbeit. Geh zum <b>Gemeindehaus</b> (grüne Markierung, das blaue Schild über der Tür).', () => S().ticket, () => near(S().ticket, 3)],
  ['Nummer ziehen', 'Ohne Nummer geht hier gar nichts. Drück <b>E</b> beim roten Automaten und warte, bis deine Nummer aufgerufen wird.', () => S().ticket, () => X.hasTicket()],
  ['Am Schalter', 'Wenn deine Nummer dran ist: Geh zum <b>Schalter 1</b> und drück <b>E</b>. Hake an, dass du das Formular gelesen hast, und wähle einen Job. Anfangs ist <b>Pöstler</b> gut.', () => S().schalter, () => X.jobActive() || X.storyStarted()],
  ['Der Job läuft!', 'Oben siehst du, was zu tun ist, und wie viel Zeit bleibt. Der Prüfer läuft mit und kommentiert. Gelbe Säulen zeigen die Ziele. Am Schluss gibt es einen <b>Prüfbericht</b> mit Note und Stempelmarken.', () => null, () => !X.jobActive() || wait > 25],
  ['Wie geht es weiter?', '<b>Beförderung:</b> Gute Noten bringen dich im Rang nach oben. Neue Gebiete und Jobs gehen auf.<br><b>Stempelmarken:</b> Hüte, Farben und Möbel im <b>Kleider-Laden</b> (neben dem Dorfplatz).<br><b>Story:</b> Am Schalter gibt es den Sonderauftrag «Der grosse Stempelraub».<br><b>Suchen:</b> goldene Stempel und Gummienten überall.<br><b>Tab</b> = Erlebnisse, <b>Esc</b> = Menü.', () => null, () => wait > 30],
];
function nearestThing() { let best = null, bd = 30; for (const b of X.bodies) { if (!b.alive || b.pool || b.held || !['ball', 'kiste', 'melone', 'kegel', 'pylon', 'stuhl'].includes(b.kind)) continue; const d = Math.hypot(b.p.x - X.me.p.x, b.p.z - X.me.p.z); if (d < bd) { bd = d; best = b; } } return best ? { x: best.p.x, z: best.p.z, y: best.p.y - 0.4 } : null; }

export function initTutorial(ctx) {
  X = ctx;
  $('tutSkip').onclick = () => finish(true);
  $('tutNext').onclick = () => { if (step >= STEPS.length - 2) finish(); else go(step + 1); };
}
export function startTutorial() { startP = X.me.p.clone(); hadHeld = false; go(0); }
export function tutorialPending() { return !X.save.tut; }
function go(i) { step = i; wait = 0; if (i === 2) hadHeld = false; render(); X.A.fun('pop'); }
function finish(skipped) { step = -1; X.save.tut = 1; X.persist(); $('tutBox').classList.add('hidden'); if (mark) mark.visible = false; if (!skipped) { X.toast('Tutorial geschafft!', 'gold', 'Viel Spass im Feierabend.'); X.ach('tutorial'); } }
function render() {
  const s = STEPS[step]; if (!s) return;
  $('tutBox').classList.remove('hidden');
  $('tutTitle').textContent = `Tutorial ${step + 1}/${STEPS.length}: ${s[0]}`; $('tutText').innerHTML = s[1];
  $('tutNext').textContent = step >= STEPS.length - 2 ? 'Fertig' : 'Weiter';
  $('tutNext').classList.toggle('hidden', step < STEPS.length - 2);
}
export function stepTutorial(dt) {
  if (step < 0) return; wait += dt;
  const s = STEPS[step], t = s[2]();
  if (!mark) { mark = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 30, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#6CCB5F', transparent: true, opacity: 0.28, depthWrite: false })); b.position.y = 15; mark.add(b); const a = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.8, 8), toon('#6CCB5F', { emissive: '#6CCB5F', emissiveIntensity: 0.7 })); a.rotation.x = Math.PI; a.position.y = 2.4; mark.add(a); X.scene.add(mark); }
  mark.visible = !!t; if (t) { mark.position.set(t.x, t.y ?? terrainY(t.x, t.z), t.z); mark.children[1].position.y = 2.4 + Math.sin(performance.now() / 220) * 0.3; }
  if (t) { const d = Math.round(Math.hypot(t.x - X.me.p.x, t.z - X.me.p.z)); $('tutDist').textContent = d > 3 ? `→ noch ${d} m` : ''; } else $('tutDist').textContent = '';
  if (step < STEPS.length - 1 && s[3]()) { X.A.fun('collect'); go(step + 1); }
  else if (step === STEPS.length - 1 && s[3]()) finish();
}
