# Capa – Kapazitätsplaner

Ein Board für Projektmanagement-Abteilungen: Alle Projektmanager tragen ihre Auslastung pro Monat (in %) ein.
Die Leitung sieht auf einen Blick, wer wie ausgelastet ist, und das Team sieht, wo noch Kapazität frei ist.

![Board](docs/screenshots/board.png)

**Funktionen**

- Login mit **Microsoft** (Firmenkonto / Entra ID), **Google** oder per **E-Mail-Link** (ohne Passwort, für private Nutzer)
- Beliebig viele **Abteilungen**; nur eingeladene Personen sehen ein Board
- **Rollen:** Owner (vergibt Rechte), Admin (lädt ein, bearbeitet das ganze Board), User (nur die eigene Zeile)
- Einladungen nur innerhalb der **Firmen-Domain** (z.B. `vorname.nachname@firma.ch`), abschaltbar durch den Owner
- Board mit Name, Team Lead, Org Unit und **Januar bis Dezember**; über jedem Monat die **Summe** und die **freie Kapazität**
- Farbige Auslastung, Tastatur-Navigation, Schnell-Ausfüllen, Filter nach Org Unit, **Live-Updates**, CSV-Export für Excel
- **Maximum** pro Person und Monat legt der Admin fest (wird auch in der Datenbank erzwungen)
- **Neues Jahr** per Knopfdruck oder automatisch am 1. Januar: Personen und Angaben bleiben, Prozente starten bei 0, das alte Jahr bleibt als Archiv lesbar

**Technik:** Next.js 16 (App Router) · Supabase (Postgres, Auth, Realtime) · Tailwind CSS 4 · Radix UI / shadcn-Stil · lucide · sonner.
Alle Rechte werden in der Datenbank per Row Level Security durchgesetzt (`supabase/migrations`).

---

## Einrichtung (ca. 30 Minuten)

### 1. Supabase-Projekt

1. Auf [supabase.com](https://supabase.com) ein Projekt anlegen (Region z.B. Zürich/Frankfurt).
2. **SQL Editor** öffnen, den Inhalt von `supabase/migrations/20261217000000_init.sql` einfügen und ausführen.
3. **Project Settings → API**: `Project URL`, `Publishable key` und `Secret key` notieren.

### 2. Login-Anbieter

In Supabase unter **Authentication → URL Configuration**:

- *Site URL*: die spätere Adresse der App, z.B. `https://kapazitaet.vercel.app`
- *Redirect URLs*: `https://kapazitaet.vercel.app/**` und für lokale Entwicklung `http://localhost:3000/**`

**Microsoft (Firmenkonten)** – Authentication → Sign In / Providers → *Azure*:

1. Im [Azure-Portal](https://portal.azure.com) → *Microsoft Entra ID → App-Registrierungen → Neue Registrierung*.
   - Kontotypen: *Konten in einem beliebigen Organisationsverzeichnis* (dann funktioniert es für jede Firma).
     Soll nur die eigene Firma rein, *nur dieses Organisationsverzeichnis* wählen und unten die Tenant-URL setzen.
   - Umleitungs-URI (Web): `https://<projekt>.supabase.co/auth/v1/callback`
2. *Zertifikate & Geheimnisse → Neuer geheimer Clientschlüssel*.
3. In Supabase: *Application (client) ID* und den Schlüssel eintragen; *Azure Tenant URL* leer lassen
   (alle Firmen) oder `https://login.microsoftonline.com/<tenant-id>` (nur eure Firma).

**Google** – Authentication → Sign In / Providers → *Google*:

1. In der [Google Cloud Console](https://console.cloud.google.com/apis/credentials) eine *OAuth-Client-ID* (Webanwendung) erstellen.
2. Autorisierte Weiterleitungs-URI: `https://<projekt>.supabase.co/auth/v1/callback`
3. Client-ID und Secret in Supabase eintragen.

**E-Mail-Link** ist in Supabase standardmässig aktiv. Für den Echtbetrieb unter *Authentication → Emails → SMTP Settings*
einen eigenen Mailserver (z.B. Microsoft 365, Brevo, Resend) eintragen – der eingebaute Versand ist auf wenige Mails pro Stunde begrenzt.

**E-Mail-Vorlage für Einladungen** (*Authentication → Emails → Invite user*), Link ersetzen durch:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/">Einladung annehmen</a>
```

### 3. Veröffentlichen auf Vercel

1. Auf [vercel.com](https://vercel.com) → *Add New Project* → dieses GitHub-Repo importieren.
2. Umgebungsvariablen setzen (siehe `.env.example`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` (optional; damit bekommen neu eingeladene Personen automatisch eine Mail)
3. *Deploy*. Die Adresse anschliessend in Supabase als *Site URL* eintragen (Schritt 2).

### Lokal starten

```bash
cp .env.example .env.local   # Werte eintragen
npm install
npm run dev                   # http://localhost:3000
```

---

## So funktioniert's

| Wer | Darf |
| --- | --- |
| **Owner** (hat die Abteilung erstellt) | alles, was Admins dürfen, plus Rechte vergeben, Personen entfernen, Owner-Rolle übergeben, Einladungs-Domain ändern, Abteilung löschen |
| **Admin** | Personen einladen, alle Zeilen und Einstellungen (Name, Maximum, Jahreswechsel) bearbeiten |
| **User** | Board ansehen, in der eigenen Zeile Kapazitäten, Team Lead und Org Unit eintragen |

- **Einladen:** Admins tragen E-Mail-Adressen ein. Wer sich mit dieser Adresse anmeldet (Microsoft, Google oder E-Mail-Link),
  ist automatisch Mitglied. Hat die Abteilung eine Firmen-Domain, werden andere Adressen abgelehnt.
  Wer die Abteilung mit einer Firmenadresse erstellt, bekommt diese Domain automatisch; Freemail-Adressen (gmail, outlook.com, bluewin …) nicht.
- **Name:** Beim ersten Login fragt die App nach Vor- und Nachname (bei Microsoft/Google vorausgefüllt).
- **Summe über dem Monat:** Summe aller Personen (bzw. der gefilterten Personen) und „frei“ = Personen × Maximum − Summe.
- **Neues Jahr:** *Team & Einstellungen → Board für JJJJ starten* oder Schalter *Jedes Jahr automatisch zurücksetzen*
  (wird beim ersten Öffnen im neuen Jahr ausgeführt).

## Tests

```bash
npm test          # Rechenlogik (Summen, Farben, Eingaben)
npm run test:db   # Rechte & Regeln gegen ein lokales Postgres (PGHOST/PGPORT/PGUSER setzen)
```

`e2e/mock-supabase.mjs` ist ein kleiner Nachbau der Supabase-API mit Beispieldaten, um die Oberfläche ohne echtes Projekt
anzusehen:

```bash
node e2e/mock-supabase.mjs &
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=test npm run dev
NODE_PATH=$(npm root -g) STEPS='[["goto","/"],["shot","home"]]' node e2e/shoot.mjs   # Screenshot mit Test-Login
```
