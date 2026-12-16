# 33 Übergabe bei Ausfall der Projektleitung (B-66, R-01)

Für eine Vertretung, die das Projekt kurzfristig übernimmt. Eine Seite: wer welchen Zugang hat, was nicht liegen bleiben darf, wo man weitermacht. Den laufenden Betrieb beschreibt das Betriebshandbuch (docs/20); hier steht nur, was darüber hinausgeht.
Hier stehen nie Passwörter oder Schlüssel. Stand: 16.12.2026.

## 1 Zugänge

| Zugang | Wofür | Inhaber | Übergabe |
|---|---|---|---|
| GitHub-Konto, Eigentümer des Repositorys | App, Keep-alive, Projektunterlagen | Projektverantwortlicher | Repository › Settings › Collaborators › „Add people“: Vertretung mit Schreibrecht einladen |
| Supabase-Konto, Organisation des Projekts | Datenbank, Konten der Lehrkräfte | Projektverantwortlicher | Organization › Team › „Invite“ [INFORMATION FEHLT: ob der Free-Tarif weitere Mitglieder erlaubt]; sonst Zugangsdaten im Tresor der Schulleitung hinterlegen |
| Leitungskonto in der App | Verwaltung, Import, Sicherung | Schulleitung | bleibt bei der Schulleitung |
| Passwort der verschlüsselten Sicherungen | Wiederherstellung | Schulleitung (Tresor) | bleibt bei der Schulleitung |
| IServ-Wolke › Diagnostik › Sicherungen | Ablage der Sicherungsdateien | Schulleitung | bleibt bei der Schulleitung |
| Testkonten A und B (Erprobung) | Rolle Lehrkraft mit Testklassen 4a, 3b | zwei Lehrkräfte | vor echten Daten Zuordnungen entfernen (docs/30, Teil D) |
| Drittanbieter-App „Supanator“ | Supabase am Handy verwalten | Projektverantwortlicher | nicht übergeben; vor echten Daten trennen (I-18) |

[INFORMATION FEHLT: benannte Vertretung]. Ohne sie greift docs/20, Abschnitt 11.

## 2 Was nicht liegen bleiben darf

| Wann | Was | Wo beschrieben |
|---|---|---|
| jeden Montag und Donnerstag (automatisch) | Keep-alive; bei Issue „Keep-alive fehlgeschlagen“ handeln | docs/20, Abschnitt 4 |
| wöchentlich | verschlüsselte Sicherung ziehen und ablegen | docs/20, Abschnitt 3 |
| vor den Ferien 2026/27 | Umstellung auf den publishable key, sonst fällt die Anmeldung „early 2027“ aus | docs/32 |
| 08.01.2027 | G0: Projektauftrag und Lastenheft freigeben | docs/03 |
| bis 04.02.2027 | Konten der Fachkonferenz anlegen | docs/27 |
| 05.02.2027, 14 Uhr | Fachkonferenz: Ampelgrenzen, Aufgabensets (C1–C6) | docs/27, Protokollvorlage docs/28 |
| vor echten Daten | Online-Probe Rückspielen, AV-Vertrag, Freigabe DSB (G1) | docs/23, docs/12, docs/08 |
| Juli 2027 | Schuljahreswechsel | docs/20, Abschnitt 7 |

## 3 Wo man weitermacht

- **Stand der Arbeit:** letzter Statusbericht in `projekt/docs/statusberichte/`, dazu `python3 projekt/tools/status.py` (Storypoints, rote Risiken, offene Annahmen).
- **Was offen ist:** docs/26 (Aufgaben des Projektverantwortlichen), docs/04 (Backlog, Status „Review“ heißt: umgesetzt, nicht abgenommen).
- **Regeln für Änderungen:** `projekt/CLAUDE.md`. Unterlagen nur auf Branch `projekt-dfg`, App-Code nur per Pull Request auf `main` nach Freigabe, `js/config.js` nur der Projektverantwortliche.
- **Datenbank:** eingespielt sind die Migrationen 0002 bis 0007; jede neue nur mit Anleitung und Kontrollabfrage (docs/20, Abschnitt 9).
- **Tests vor jeder App-Änderung:** in `projekt/`: `npm test`, `tests/sql/run.sh`, `npm run test:browser -- <Pfad zur App>`. Alle müssen grün sein.
- **Vorführen ohne Risiko:** App-Adresse mit `?vorfuehrung` (erfundene Daten, keine Datenbank).

## 4 Im Notfall, in dieser Reihenfolge

1. App lädt keine Daten: docs/20, Abschnitt 10 (meist pausiertes Projekt).
2. Daten verloren oder Projekt gelöscht: docs/23 (Rückspielen aus der letzten Sicherung).
3. Verdacht auf Datenpanne (falsche Person sieht Daten, Namen im Freitext): Schulleitung und DSB sofort informieren, betroffene Einträge löschen. Die Meldung an die Aufsichtsbehörde läuft binnen 72 Stunden (Art. 33 DSGVO) über die Schulleitung [INFORMATION FEHLT: Meldeweg der Schule; docs/07 regelt Datenpannen noch nicht].
4. Niemand kann übernehmen: Schulleitung behält die Sicherungen; App bleibt im Vorführmodus nutzbar, die Datenbank pausiert nach 7 Tagen.
