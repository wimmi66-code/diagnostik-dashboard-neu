# ADR-002 Kinder ohne Benutzerkonto
Status: vorgeschlagen · 13.12.2026
Kontext: Grundschulkinder können keine Passwörter verwalten; Datenminimierung.
Entscheidung: Lehrkraft erzeugt Sitzung (6-stelliger Code, 90 Min). Edge Function gibt ein kurzlebiges Token aus,
das nur Aufgaben der Sitzung lesen und Antworten der Sitzungskinder schreiben darf. Kein Lesezugriff auf Ergebnisse.
Folgen: Kind kann falsche Kennung wählen → Lehrkraft kann Sitzung einer Kennung neu zuordnen (protokolliert).
