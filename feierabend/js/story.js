// Story «Der grosse Stempelraub»: 8 Kapitel quer durch die Karte. Der Host führt den Fortschritt für den ganzen Raum.
// Jeder Spieler kann ein Ziel auslösen (hinlaufen); Gäste melden das dem Host ('story'), der Host verschickt den neuen Stand.
import * as THREE from 'three';
import { terrainY } from './solid.js';
import { toon } from './toon.js';
import { Beamtli } from './beamtli.js';
import { prueferName } from './region.js';

let X = null;
const $ = id => document.getElementById(id);
export const ST = { step: -1, clues: [], done: false };   // -1 = noch nicht begonnen
let steps = [], markers = [], queue = [], showT = 0, figures = [];

// Gesprächszeilen: [Sprecher, Text]
const KL = () => prueferName('ruk'), LI = () => prueferName('afl');
export function initStory(ctx) {
  X = ctx; const S = X.SPOTS, cave = X.CAVE, L = S.zones.find(z => z.kind === 'leuchtturm');
  const bun = S.bunker;
  steps = [
    { title: 'Der leere Sockel', goal: 'Geh in den Bunker unter dem Gemeindehaus (Luke hinter dem Aktenregal).', at: [{ x: bun.cx + 4.5, y: bun.y, z: bun.cz, r: 3.5 }],
      start: [['Schalter 1', 'Psst … Der Ur-Stempel ist verschwunden! Ohne ihn ist kein einziges Formular mehr gültig.'], ['Schalter 1', 'Er steht im Bunker unter uns. Die Luke ist hinter dem Aktenregal. Schauen Sie nach, aber sagen Sie es niemandem!']],
      end: [['Du', 'Der Sockel ist leer. Nur ein paar nasse Fussspuren …'], ['Du', 'Sie riechen nach Fisch. Ab zum Hafen!']] },
    { title: 'Spur nach Fisch', goal: 'Frag den Fischhändler am Hafen.', at: [{ x: 436, y: 2.4, z: 18, r: 3.5 }], region: 'Hafenstadt',
      end: [['Fischhändler', 'Ein Mann mit Dienstmütze? Ja! Heute früh hat er drei Kisten auf die MS Amtsschimmel getragen.'], ['Fischhändler', 'Ganz schön schwer, die Kisten. Und er hat dauernd «Nummer 12!» gemurmelt.']] },
    { title: 'Drei Kisten', goal: 'Durchsucht die drei Kisten auf der MS Amtsschimmel (ihr könnt euch aufteilen).', at: [{ x: 502, y: 2.2, z: -35, r: 2.2 }, { x: 508, y: 2.2, z: -50, r: 2.2 }, { x: 505, y: 8.1, z: -59, r: 3 }], region: 'Hafenstadt', clues: ['Ein leerer Stempelkissen-Deckel.', 'Ein Seilbahn-Billett nach oben, abgestempelt «Nr. 12».', 'Eine Notiz: «Gipfelbuch nicht vergessen!»'],
      end: [['Du', 'Seilbahn-Billett … und ein Gipfelbuch. Die Spur führt ins Bergdorf, ganz nach oben!']] },
    { title: 'Das Gipfelbuch', goal: 'Lies das Gipfelbuch beim Gipfelkreuz (Seilbahn, dann zu Fuss).', at: [{ x: S.gipfel.x, y: S.gipfel.y, z: S.gipfel.z, r: 4 }], region: 'Bergdorf',
      end: [['Gipfelbuch', '«Heute oben gewesen. Schöne Aussicht. Gez. R. U. K.»'], ['Du', 'R. U. K.? Das ist doch … ' + KL() + '!'], [KL(), '*klopf klopf* Ich war wandern! Das ist erlaubt! Fragen Sie lieber, wer in der Höhle im Wald etwas versteckt hat.']] },
    { title: 'Die Höhle', goal: 'Öffnet die Truhe in der Höhle im Wald.', at: [{ x: cave.cx, y: cave.floor, z: cave.cz + 3, r: 2.6 }],
      end: [['Du', 'In der Truhe: ein Gummihammer UND ein Lineal!'], [LI(), 'Mein Lineal! Das ist drei Millimeter zu kurz, also ist es nicht meins. Und überhaupt: Ich war die ganze Zeit am Messen.'], [KL(), 'Und ich habe meinen Hammer verloren, nicht versteckt! Schauen Sie vom Leuchtturm aus, da sieht man alles.']] },
    { title: 'Lichtsignale', goal: 'Steigt auf den Leuchtturm (Fähre am Hafen).', at: [{ x: L.x + 2.5, y: L.y, z: L.z, r: 3 }], region: 'Leuchtturm-Insel',
      end: [['Du', 'Am Geländer klebt ein Zettel: «Treffpunkt Stempelfabrik. Bringe das Ding. – Nr. 12»'], ['Du', 'Nummer 12 … die Nummer, die am Schalter immer zuerst aufgerufen wird! Auf zur Stempelfabrik!']] },
    { title: 'In der Stempelfabrik', goal: 'Geht zum Hof der Stempelfabrik in der Industrie.', at: [{ x: 305, y: 3, z: 245, r: 6 }], region: 'Industrie',
      end: [['Herr Zwölf', 'Ihr schon wieder! Ich wollte doch nur EINMAL selber stempeln, statt immer nur Nummer 12 aufzurufen!'], ['Herr Zwölf', 'Fangt mich doch, wenn ihr könnt!']] },
    { title: 'Fang Herrn Zwölf!', goal: 'Packt Herrn Zwölf (Klick auf ihn), bevor er abhaut!', at: [], region: 'Industrie', catch: true,
      end: [['Herr Zwölf', 'Na gut, na gut. Hier ist der Ur-Stempel. Aber ich will ein Formular für meine Festnahme!'], [KL(), '*klopf* Abgenommen.'], [LI(), 'Und gerade gelegt. Endlich wieder alles normgerecht.'], ['Schalter 1', 'Im Namen der Gemeinde: Sie sind Helden der Verwaltung! Sonderbeförderung und 100 Stempelmarken für alle.']] },
  ];
  // Figuren: Fischhändler und Gipfelbuch-Pult als Deko
  const f = new Beamtli('#8FB3C8', { villager: true, hat: 'zipfel', hatColor: '#2F4E8C' }); f.root.position.set(436, 2.4, 16.6); f.root.rotation.y = 0; X.scene.add(f.root); figures.push(f);
  { const G = S.gipfel, m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1, 0.4), toon('#8B5A35')); m.position.set(G.x + 1.2, G.y + 0.5, G.z - 1); X.scene.add(m); }
  $('storyNext').onclick = nextLine;
}
export function storyHas() { return ST.step >= 0 && !ST.done; }
export function storyStart() { if (ST.step >= 0) { X.toast('Der Stempelraub läuft schon', '', steps[ST.step] ? steps[ST.step].goal : ''); return; } request({ step: 0, by: X.net.on ? X.me.name : '' }); }
// Zustand setzen (lokal oder vom Host)
export function applyStory(s) {
  const old = ST.step; ST.step = s.step; ST.clues = s.clues || []; ST.done = !!s.done;
  if (ST.step !== old) {
    const prev = steps[old]; if (prev && prev.end && old >= 0) talk(prev.end);
    const cur = steps[ST.step];
    if (cur && cur.start) talk(cur.start);
    if (cur) X.toast('Kapitel ' + (ST.step + 1) + ': ' + cur.title, 'gold', ST.step === 0 && s.by ? s.by + ' hat den Stempelraub für alle gestartet. ' + cur.goal : cur.goal);
    if (cur && cur.catch) X.thief(true); else X.thief(false);
    if (ST.done && !X.save.storyDone) { X.save.storyDone = true; X.save.rang = Math.min(4, Math.max((X.save.rang || 0) + 1, 2)); X.marken(100); X.ach('held'); X.persist(); X.urStempel(true); X.sendLook && X.sendLook(); }
  }
  if (ST.done) X.urStempel(true); else if (ST.step >= 0) X.urStempel(false);
  // Online spielt das Team eine eigene Runde ab Kapitel 1: der eigene Spielstand bleibt unangetastet
  if (!X.net.on) { X.save.story = { step: ST.step, clues: ST.clues, done: ST.done }; X.persist(); }
  rebuildMarkers(); hud();
}
// Beim Betreten eines Online-Raums: Team-Story frisch, noch nicht gestartet
export function teamStoryReset() { ST.step = -1; ST.clues = []; ST.done = false; X.thief(false); X.urStempel(false); rebuildMarkers(); hud(); }
// Nach dem Verlassen: eigener Stand zurück
export function soloStoryRestore() { teamStoryReset(); const s = X.save.story; if (s && s.step >= 0) applyStory(s); }
function request(s) { if (!X.net.on || X.net.host) { applyStory(s); X.broadcast({ t: 'story', s }); } else X.toHost({ t: 'storyReq', s }); }
export function hostStoryReq(s) { // Gast meldet Fortschritt; Host prüft grob und übernimmt
  if (s.step === ST.step + 1 || (s.step === ST.step && s.clues) || (s.step === 0 && ST.step < 0)) { applyStory(s); X.broadcast({ t: 'story', s }); }
}
export function storyState() { return { step: ST.step, clues: ST.clues, done: ST.done }; }
// Ziele erreichen
export function stepStory(dt) {
  for (const m of markers) m.children[1].position.y = 2.6 + Math.sin(performance.now() / 250) * 0.3;
  if (!storyHas()) return; const cur = steps[ST.step]; const me = X.me;
  if (cur.catch) { if (X.thiefCaught()) request({ step: ST.step + 1, done: true }); return; }
  cur.at.forEach((t, i) => {
    if (cur.clues && ST.clues[i]) return;
    if (Math.hypot(me.p.x - t.x, me.p.z - t.z) < t.r && Math.abs(me.p.y - t.y) < 3) {
      if (cur.clues) { const c = ST.clues.slice(); c[i] = true; X.toast('Hinweis gefunden', 'gold', cur.clues[i]); X.A.fun('collect'); if (c.filter(Boolean).length >= cur.at.length) request({ step: ST.step + 1, clues: [] }); else request({ step: ST.step, clues: c }); }
      else request({ step: ST.step + 1, clues: [] });
    }
  });
}
function rebuildMarkers() {
  for (const m of markers) m.removeFromParent(); markers = [];
  const cur = storyHas() && steps[ST.step]; if (!cur) return;
  cur.at.forEach((t, i) => { if (cur.clues && ST.clues[i]) return; const g = new THREE.Group(); g.position.set(t.x, t.y, t.z);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 40, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#B58AE0', transparent: true, opacity: 0.25, depthWrite: false })); b.position.y = 20; g.add(b);
    const a = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), toon('#B58AE0', { emissive: '#B58AE0', emissiveIntensity: 0.8 })); a.position.y = 2.6; g.add(a); X.scene.add(g); markers.push(g); });
}
function hud() {
  const cur = storyHas() && steps[ST.step];
  $('storyHud').classList.toggle('hidden', !cur);
  if (cur) { const near = cur.at.length ? Math.round(Math.min(...cur.at.map((t, i) => cur.clues && ST.clues[i] ? 1e9 : Math.hypot(X.me.p.x - t.x, X.me.p.z - t.z)))) : null;
    $('storyHud').innerHTML = `<b>Der grosse Stempelraub · Kapitel ${ST.step + 1}/8</b><br>${cur.goal}` + (cur.clues ? `<br>Hinweise ${ST.clues.filter(Boolean).length} / ${cur.at.length}` : '') + (near != null && near < 1e8 ? ` · ${near} m` : ''); }
}
setInterval(() => { if (X) hud(); }, 500);
// Gespräche: unten am Bildschirm, E oder Klick = weiter
function talk(lines) { queue.push(...lines); if ($('storyTalk').classList.contains('hidden')) nextLine(); }
export function nextLine() {
  const l = queue.shift(); if (!l) { $('storyTalk').classList.add('hidden'); return false; }
  $('storyWho').textContent = l[0]; $('storyText').textContent = l[1]; $('storyTalk').classList.remove('hidden'); showT = performance.now();
  if (l[0] !== 'Du') X.A.speak(X.LG.syllables(X.LG.translate(l[1])), X.A.voiceFor(l[0]), { gain: 0.75 });
  return true;
}
export function talking() { return !$('storyTalk').classList.contains('hidden'); }
// Erlaubt die Story gerade ein gesperrtes Gebiet? (Sonder-Passierschein)
export function storyAllowsRegion(name) { const cur = storyHas() && steps[ST.step]; if (!cur) return false; if (cur.region === name) return true; return ST.step >= 3 && name === 'Bergdorf' && ST.step <= 3; }
export function storyAllowsRide(kind) { const cur = storyHas() && steps[ST.step]; if (!cur) return false; return (kind === 'faehre' && cur.region === 'Leuchtturm-Insel') || (kind === 'seilbahn' && cur.region === 'Bergdorf'); }
