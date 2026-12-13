import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { risikoTreffer, ampel, klassenauswertung, stufe, foerderplanVorschlag, pruefeSperrbegriffe, freigeben } from '../app/src/regeln.js';

const R = JSON.parse(readFileSync(new URL('../config/risikoregeln.json', import.meta.url)));
const K = JSON.parse(readFileSync(new URL('../config/kriterien.json', import.meta.url)));

test('T-R-01 SLS LQ 89 ist Risiko, 90 nicht', () => {
  assert.equal(risikoTreffer({ verfahren: 'SLS', bereich: 'Lesen', wertart: 'LQ', wert: 89 }, R).length, 1);
  assert.equal(risikoTreffer({ verfahren: 'SLS', bereich: 'Lesen', wertart: 'LQ', wert: 90 }, R).length, 0);
});
test('T-R-02 STOLLE PR 24 ist Risiko, 25 nicht', () => {
  assert.equal(risikoTreffer({ verfahren: 'STOLLE', bereich: 'Lesen', wertart: 'PR', wert: 24 }, R).length, 1);
  assert.equal(risikoTreffer({ verfahren: 'STOLLE', bereich: 'Lesen', wertart: 'PR', wert: 25 }, R).length, 0);
});
test('T-R-03 HSP nur Teilbereich Strategie, T unter 40', () => {
  assert.equal(risikoTreffer({ verfahren: 'HSP', bereich: 'Rechtschreibung', teilbereich: 'Strategie', wertart: 'T', wert: 39 }, R).length, 1);
  assert.equal(risikoTreffer({ verfahren: 'HSP', bereich: 'Rechtschreibung', teilbereich: 'Strategie', wertart: 'T', wert: 40 }, R).length, 0);
});
test('T-R-04 LRP PR 14 Risiko, 15 nicht', () => {
  assert.equal(risikoTreffer({ verfahren: 'LRP', bereich: 'Mathematik', wertart: 'PR', wert: 14 }, R).length, 1);
  assert.equal(risikoTreffer({ verfahren: 'LRP', bereich: 'Mathematik', wertart: 'PR', wert: 15 }, R).length, 0);
});
test('T-R-05 Ampelgrenzen 19,9 / 20 / 30 / 30,1 %', () => {
  assert.equal(ampel(0.199, R), 'gruen');
  assert.equal(ampel(0.20, R), 'gelb');
  assert.equal(ampel(0.30, R), 'gelb');
  assert.equal(ampel(0.301, R), 'rot');
});
test('T-R-06 Klassenauswertung zählt Kind nur einmal; 1 von 5 = 20 % = Gelb', () => {
  const kinder = ['A', 'B', 'C', 'D', 'E'];
  const befunde = [
    { kind: 'A', verfahren: 'SLS', bereich: 'Lesen', wertart: 'LQ', wert: 80 },
    { kind: 'A', verfahren: 'STOLLE', bereich: 'Lesen', wertart: 'PR', wert: 10 },
    { kind: 'B', verfahren: 'SLS', bereich: 'Lesen', wertart: 'LQ', wert: 100 },
  ];
  const e = klassenauswertung(kinder, befunde, 'Lesen', R);
  assert.deepEqual(e.risikogruppe, ['A']);
  assert.equal(e.ampel, 'gelb');
  assert.equal(e.regelversion, R.version);
});
test('T-K-01 Stufen kriteriumsorientiert, kein Normwert', () => {
  assert.equal(stufe(4, 5, K).stufe, 'erreicht');
  assert.equal(stufe(3, 5, K).stufe, 'teilweise');
  assert.equal(stufe(2, 5, K).stufe, 'noch nicht');
  assert.equal(stufe(2, 3, K).stufe, 'zu wenige Aufgaben');
});

const kompetenzen = {
  'D-LES-01': { bereich: 'Lesen', foerderziel_vorlage: 'Das Kind liest kurze Sätze sinnentnehmend. [Testtext]' },
  'M-ZA-01': { bereich: 'Mathematik', foerderziel_vorlage: 'Das Kind addiert im Zahlenraum bis 20. [Testtext]' },
  'D-RS-01': { bereich: 'Rechtschreibung', foerderziel_vorlage: 'Das Kind verschriftet lautgetreu. [Testtext]' },
  'D-SPR-01': { bereich: 'Sprachgebrauch', foerderziel_vorlage: 'Testziel Sprachgebrauch' },
};
const zuordnung = [
  { verfahren: 'SLS', bereich: 'Lesen', kompetenz: 'D-LES-01' },
  { verfahren: 'LRP', bereich: 'Mathematik', kompetenz: 'M-ZA-01' },
  { verfahren: 'HSP', bereich: 'Rechtschreibung', teilbereich: 'Strategie', kompetenz: 'D-RS-01' },
];
const massnahmen = [{ id: 'MA-1', kompetenz: 'D-LES-01', jahrgang: [1, 2], beschreibung: 'Lesetandem 3×/Woche', material: 'schuleigen', lizenz: 'schuleigen' }];
const basis = { kind: 'K7F3Q', regelwerk: R, kriterien: K, kompetenzen, zuordnung, massnahmen, jahrgang: 2, beginn: '2027-02-08' };

test('T-F-01 jedes Ziel nennt Befund und Regel', () => {
  const p = foerderplanVorschlag({ ...basis, befunde: [{ id: 'b1', verfahren: 'SLS', bereich: 'Lesen', wertart: 'LQ', wert: 82, datum: '2026-09-15' }] });
  assert.equal(p.ziele.length, 1);
  assert.equal(p.ziele[0].begruendung[0].befund, 'b1');
  assert.match(p.ziele[0].begruendung[0].grund, /SLS-LQ/);
  assert.equal(p.ziele[0].massnahmen[0].id, 'MA-1');
  assert.equal(p.status, 'entwurf');
});
test('T-F-02 ohne Risikobefund kein Ziel', () => {
  const p = foerderplanVorschlag({ ...basis, befunde: [{ id: 'b1', verfahren: 'SLS', bereich: 'Lesen', wertart: 'LQ', wert: 105 }] });
  assert.equal(p.ziele.length, 0);
});
test('T-F-03 höchstens 3 Ziele, Zeitraum 8 Wochen', () => {
  const p = foerderplanVorschlag({ ...basis, befunde: [
    { id: 'b1', verfahren: 'SLS', bereich: 'Lesen', wertart: 'LQ', wert: 80 },
    { id: 'b2', verfahren: 'LRP', bereich: 'Mathematik', wertart: 'PR', wert: 5 },
    { id: 'b3', verfahren: 'HSP', bereich: 'Rechtschreibung', teilbereich: 'Strategie', wertart: 'T', wert: 35 },
    { id: 'b4', verfahren: 'EIGEN', bereich: 'Sprachgebrauch', kompetenz: 'D-SPR-01', wertart: 'Loesungsquote', wert: 0.3, stufe: 'noch nicht' },
  ] });
  assert.equal(p.ziele.length, 3);
  assert.ok(!p.ziele.some(z => z.kompetenz === 'D-SPR-01'));
  assert.equal(p.ueberpruefung, '2027-04-05');
});
test('T-F-04 Freigabe setzt Benutzer und Zeit', () => {
  const p = foerderplanVorschlag({ ...basis, befunde: [{ id: 'b1', verfahren: 'SLS', bereich: 'Lesen', wertart: 'LQ', wert: 82 }] });
  const f = freigeben(p, 'lehrkraft-1', new Date('2027-02-10T10:00:00Z'));
  assert.equal(f.status, 'freigegeben');
  assert.equal(f.freigegeben_von, 'lehrkraft-1');
  assert.throws(() => freigeben(p, null));
});
test('T-F-05 Ziel ohne Befund nicht freigebbar', () => {
  assert.throws(() => freigeben({ ziele: [{ kompetenz: 'D-LES-01', begruendung: [] }] }, 'lk'), /ohne Befund/);
});
test('T-KI-03 Sperrbegriffe werden erkannt', () => {
  assert.throws(() => pruefeSperrbegriffe({ ziel: 'Prüfung AO-SF einleiten' }, K), /Sperrbegriff/);
  assert.throws(() => pruefeSperrbegriffe({ ziel: 'Versetzung gefährdet' }, K), /Sperrbegriff/);
  assert.ok(pruefeSperrbegriffe({ ziel: 'Lesetandem' }, K));
});

import { foerderstufe } from '../app/src/regeln.js';
const ST = JSON.parse(readFileSync(new URL('../config/foerderstufen.json', import.meta.url)));
const sls = (id, datum, wert) => ({ id, datum, verfahren: 'SLS', bereich: 'Lesen', wertart: 'LQ', wert });

test('T-S-01 kein Risiko → Stufe 0', () => {
  assert.equal(foerderstufe({ befunde: [sls('a', '2026-09-20', 98)], regelwerk: R, stufenwerk: ST }).stufe, 0);
});
test('T-S-02 ein Risikobefund → Stufe 1 mit Begründung', () => {
  const s = foerderstufe({ befunde: [sls('a', '2026-05-05', 101), sls('b', '2026-09-20', 86)], regelwerk: R, stufenwerk: ST });
  assert.equal(s.stufe, 1); assert.equal(s.gruende[0].befund, 'b');
});
test('T-S-03 zwei Messzeitpunkte in Folge im Risiko → Stufe 2', () => {
  const s = foerderstufe({ befunde: [sls('a', '2026-05-05', 88), sls('b', '2026-09-20', 86)], regelwerk: R, stufenwerk: ST });
  assert.equal(s.stufe, 2); assert.deepEqual(s.gruende.map(g => g.befund).sort(), ['a', 'b']);
  assert.equal(s.massnahmenrahmen.foerderplan_pflicht, true);
});
test('T-S-04 deutlich auffällig (LQ 78) → sofort Stufe 2', () => {
  assert.equal(foerderstufe({ befunde: [sls('b', '2026-09-20', 78)], regelwerk: R, stufenwerk: ST }).stufe, 2);
});
test('T-S-05 Stufe 2 ohne Fortschritt → Stufe 3', () => {
  const s = foerderstufe({ befunde: [sls('a', '2026-05-05', 88), sls('b', '2026-09-20', 86)], regelwerk: R, stufenwerk: ST, vorherigeStufe: 2, ueberpruefung: 'nicht' });
  assert.equal(s.stufe, 3); assert.equal(s.massnahmenrahmen.fallbesprechung_pflicht, true);
});
test('T-S-06 Fortschritt: Befund nicht mehr im Risiko → Stufe 0, auch nach Stufe 2', () => {
  const s = foerderstufe({ befunde: [sls('a', '2026-05-05', 85), sls('b', '2026-09-20', 95)], regelwerk: R, stufenwerk: ST, vorherigeStufe: 2, ueberpruefung: 'erreicht' });
  assert.equal(s.stufe, 0);
});
test('T-S-07 eigene Aufgaben: teilweise → 1, unter 30 % → 2; Hinweis ohne Sperrbegriffe', () => {
  const e = (id, wert, st) => ({ id, datum: '2026-10-10', verfahren: 'EIGEN', bereich: 'Lesen', kompetenz: 'D-LES-01', wertart: 'Loesungsquote', wert, stufe: st });
  assert.equal(foerderstufe({ befunde: [e('x', 0.6, 'teilweise')], regelwerk: R, stufenwerk: ST }).stufe, 1);
  const s = foerderstufe({ befunde: [e('y', 0.2, 'noch nicht')], regelwerk: R, stufenwerk: ST });
  assert.equal(s.stufe, 2);
  assert.ok(pruefeSperrbegriffe(s, K));
});
