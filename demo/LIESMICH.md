# Demodatensatz (fiktiv)

Alle Werte sind erfunden. Sie stammen weder aus echten Auswertungen noch aus Normtabellen eines Verlags.
T-Werte werden aus einer Normalverteilung gezogen (Mittel 50, Standardabweichung 10); PR, LQ und Stufen
werden daraus berechnet. Rohwerte bleiben leer.

| Schuljahr | Tests |
|---|---|
| 2025/26 | LRP Anfang Kl. 1–4 (Sep), SLS Aug/Sep Kl. 2–4, HSP Mitte Kl. 1 (Feb), SLS Apr/Mai Kl. 1–4, HSP Ende Kl. 1–4 (Jun), STOLLE Ende Kl. 1–3 (Jun) |
| 2026/27 | LRP Anfang Kl. 1–4 (Sep), SLS Aug/Sep Kl. 2–4 (Stand Dezember 2026) |

16 Klassen je Schuljahr (1a–4d, je 20–24 Kinder), 104 Testdurchführungen, 460 fiktive Kennungen.
Eine Kennung gehört über alle Tests und beide Schuljahre zu demselben fiktiven Kind; Klassen rücken
zum Schuljahreswechsel auf (mit kleiner Fluktuation). Einzelne Klassen sind bewusst schwächer oder stärker,
damit alle Ampelfarben vorkommen.

## Verwendung
- **Lokaler Modus** (ohne Supabase-Zugangsdaten): Reiter „Import“ → „Beispieldaten laden“ (`js/demo-data.js`).
- **Mit Supabase:** Reiter „Import“ → `demo/TESTDATEN_Demo_2025-27.csv` ablegen → „Alle speichern“.
  Entfernen: „Verwaltung“ → „Alle Testdaten löschen“ (Dateiname beginnt mit TESTDATEN).

## Neu erzeugen
`python3 demo/erzeuge_demodaten.py` (fester Startwert, gleiches Ergebnis bei jedem Lauf).
