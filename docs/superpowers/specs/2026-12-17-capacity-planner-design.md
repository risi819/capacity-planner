# Kapazitätsplaner – Design (freigegeben 2026-12-17)

## Zweck
Projektmanagement-Abteilungen tracken die Monatsauslastung (in %) aller PMs auf einem gemeinsamen Board.
Der Chef sieht auf einen Blick, wer wie ausgelastet ist; PMs sehen gegenseitig, wer noch Kapazität hat.
Das Tool soll für jede Firma und jede PM-Abteilung funktionieren und Freude machen.

## Ziele
- Login mit Firmenkonto (Microsoft Entra ID **und** Google) sowie E-Mail-Link (ohne Passwort) für private Nutzer.
- Abteilungen erstellen, Personen per E-Mail einladen; nur Mitglieder sehen das Board.
- Rollen: **Owner** (Ersteller; vergibt Admin-/User-Rechte, entfernt Mitglieder), **Admin** (lädt ein, ändert das ganze Board und die Einstellungen), **User** (ändert nur die eigene Zeile).
- Board: Name | Team Lead | Org Unit | Jan … Dez. Zellen = Kapazität in %.
- Über jedem Monat: Summe aller Personen + „frei: X %“ (Mitglieder × Maximum − Summe).
- Maximum pro Person und Monat legt der Admin fest (Standard 100 %); Werte darüber werden abgelehnt (auch in der DB).
- Jahres-Reset: manuell (Button mit Bestätigung) oder automatisch zum neuen Jahr. Personen, Team Lead, Org Unit bleiben; Prozente starten bei 0. Das alte Jahr bleibt als nur lesbares Archiv.

## Nicht-Ziele
Projektliste/Projektzuordnung, Stundenbuchung, Urlaubsplanung, mehrsprachige UI (vorerst Deutsch).

## Anti-Ziele
- Daten einer Abteilung für Nicht-Mitglieder sichtbar.
- User können fremde Zeilen ändern.
- Reset löscht Personen oder deren Angaben.

## Ansätze
1. **Eigene Web-App: Next.js 16 + Supabase (Postgres, Auth, Realtime) + shadcn/ui-Bausteine, Hosting auf Vercel** — gewählt von Aris. Volle Kontrolle, Rechte per Row-Level-Security in der DB.
2. Base44 (No-Code) — schneller, aber weniger Kontrolle über Rechte und Anpassbarkeit.
3. Klickbarer Prototyp zuerst — kein echtes Login.

## Entscheidungen
- Name (Vor-/Nachname) liegt im Profil und wird beim ersten Login abgefragt.
- Team Lead (Auswahl aus den Abteilungsmitgliedern oder Freitext) und Org Unit (Freitext) gehören zur Mitgliedschaft in der Abteilung; editierbar von der Person selbst und von Admins.
- Firmen-Domain: Erstellt jemand mit Firmen-Adresse (keine Freemail-Domain) eine Abteilung, sind Einladungen auf diese Domain beschränkt. Der Owner kann das in den Einstellungen ändern. Private Abteilungen akzeptieren jede E-Mail.
- Einladung: wird in der DB hinterlegt; beim Login mit passender E-Mail tritt man automatisch bei. Neue Personen bekommen zusätzlich eine Einladungs-Mail von Supabase; Admins können außerdem den Login-Link kopieren.
- Jahre: `departments.current_year`; Kapazitäten pro (Abteilung, Person, Jahr, Monat). Reset = `current_year` auf das neue Jahr setzen; alte Jahre sind read-only. Auto-Reset wird beim Öffnen des Boards geprüft (kein Cron nötig).
- Live-Updates über Supabase Realtime, damit alle Änderungen sofort sehen.
- UI: shadcn/ui-Stil (Radix + Tailwind), lucide Icons, sonner Toasts. Farbskala nach Auslastung (grün → gelb → rot). Tastatur-Navigation im Board (Pfeile/Enter/Tab).

## Dem Builder überlassen
Layoutdetails, Komponentenschnitt, Animationen.
