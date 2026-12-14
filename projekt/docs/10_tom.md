# 10 Technische und organisatorische Maßnahmen (Art. 32 DSGVO) – Entwurf

Stand 13.12.2026 · B-03. Spalte „Stand“: umgesetzt (im Bestand vorhanden und im Repo nachprüfbar) · geplant (Backlog-ID) · organisatorisch (Regel, keine Technik).

| Ziel | Maßnahme | Stand |
|---|---|---|
| Pseudonymisierung | nur Kennungen, keine Namen; Zuordnung bleibt im Verlagsportal bzw. bei der Lehrkraft | umgesetzt (Bestand) |
| Datenminimierung | PDFs/xlsx werden nur im Browser ausgelesen, nicht hochgeladen; gespeichert werden Ergebniswerte | umgesetzt (Bestands-README) |
| Vertraulichkeit Zugang | Anmeldung E-Mail/Passwort; Selbstregistrierung abgeschaltet, Konten nur per Einladung | umgesetzt laut Einrichtungsanleitung; Einstellung im Projekt prüfen |
| Vertraulichkeit Zugriff | Row Level Security: Lehrkraft nur zugeordnete Klassen, Schulleitung alle | umgesetzt (supabase/schema.sql); Erweiterung B-05/B-06 |
| Transport | HTTPS (GitHub Pages, Supabase) | umgesetzt |
| Speicherort | Supabase-Region Frankfurt | umgesetzt laut Einrichtung; im Projekt prüfen |
| Schlüssel | im Frontend nur der öffentliche anon-Schlüssel; Service-Schlüssel nie im Repo, nur als GitHub-Secret | organisatorisch, R-17 |
| Öffentliches Repo | keine echten Ergebnisse, Namen oder Geheimnisse im Repo; Beispieldaten nur erfunden | organisatorisch; Bereinigung B-38 |
| Integrität/Nachvollziehbarkeit | Protokoll von Importen, Freigaben, Schuljahreswechsel und Löschläufen (Schulleitung liest es in der Verwaltung); Regelversion an jeder Auswertung | umgesetzt B-11, B-26; B-30 (PR #16 gemergt) |
| Verfügbarkeit | Keep-alive gegen Pausierung (Supabase Free, Workflow montags und donnerstags, Issue bei Fehler); verschlüsselte Sicherung durch die Schulleitung; Wiederherstellungsanleitung | B-32 umgesetzt (PR #12), B-33 geplant |
| Belastbarkeit/Wiederherstellung | wöchentliche verschlüsselte Sicherung durch die Schulleitung in der IServ-Wolke; Wiederherstellungstest (Prüfen) je Halbjahr; Rückspielen per Werkzeug und Anleitung docs/23 (B-54a; Online-Probe offen) | Sicherung umgesetzt (B-32), Ablauf im Betriebshandbuch docs/20 |
| Löschung | Löschlauf nach Frist (A-14) mit Protokoll, Vorschau für die Schulleitung; monatlich über pg_cron oder von Hand | umgesetzt: Migration 0006 online, PR #16 gemergt, Tests SJ8, SJ9 |
| Kein Tracking | keine Analyse- oder Drittskripte | umgesetzt laut Bestand [im Code zu prüfen, B-02] |
| Endgeräte | Bildschirmsperre an Schul-PCs und iPads; keine Ergebnisexporte auf privaten Geräten | organisatorisch [Regelung der Schule: INFORMATION FEHLT] |
| Kinderseite (iPad) | ohne Anmeldung, nur mit Sitzungscode; zeigt nur Kennungen; Antworten liegen bis zur Übertragung im Browser-Speicher des iPads (IndexedDB) und werden danach gelöscht; keine Lösungen auf dem Gerät | umgesetzt B-16, B-18 (PR #13 gemergt), Tests KA0–KA14 |
| Schulung | 30-Minuten-Einweisung mit Datenschutzteil, Kurzanleitung auf einer Seite (docs/21) | Unterlage fertig (B-34), Einweisungen offen |
| Überprüfung | TOM jährlich und bei jeder Architekturänderung prüfen | organisatorisch |
