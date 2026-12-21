# Gemeinsamer Abstellplan

Alle angemeldeten Teammitglieder sehen und bearbeiten denselben Plan. Die Anwendung verwaltet ihre eigenen Benutzerkonten. Die Anmeldung erfolgt mit Benutzername und Passwort. Supabase dient als Datenbank für die Konten, Sitzungen und einen gemeinsamen Plan. Die Serveranwendung ist der einzige Zugang zur Datenbank.

## 1. Supabase vorbereiten

1. Ein eigenes Supabase-Projekt für den Abstellplan erstellen.
2. Im Supabase **SQL Editor** den Inhalt von supabase.sql ausführen. Das legt die Tabellen und die geschützten Serverfunktionen an.
3. Die Projekt-URL und unter **Settings → API Keys** einen **Secret Key** mit dem Präfix **sb_secret_** holen. Der Schlüssel gehört ausschließlich in die Server-Umgebung oder in die lokale Datei .env zur Kontenverwaltung. Schlüssel und .env nicht in GitHub hochladen.

[Supabase API-Schlüssel](https://supabase.com/docs/guides/getting-started/api-keys)

## 2. Konten erstellen und lokal ausprobieren

1. Node.js 24 oder neuer installieren und das Projekt entpacken.
2. Im Projektordner .env.example zu .env kopieren. Die Platzhalter SUPABASE_URL und SUPABASE_SECRET_KEY ausfüllen. APP_ORIGIN für den lokalen Test auf http://localhost:3000 lassen.
3. Unter Windows im Projektordner in PowerShell ausführen:

   ```powershell
   .\konto.ps1 -Action create -Name jeremy
   ```

   Das Passwort wird verdeckt abgefragt und muss mindestens 12 Zeichen lang sein. Der Benutzername hat 3 bis 32 Zeichen und enthält Buchstaben ohne Umlaute, Ziffern, Punkt, Unterstrich oder Bindestrich.
4. **npm start** ausführen und http://localhost:3000 öffnen. Mit diesem Konto anmelden und einen Zug oder ein Gleis hinzufügen. In einem zweiten Browserfenster mit einem weiteren Konto prüfen, ob der Stand nach einigen Sekunden erscheint.
5. Mit **.\konto.ps1 -Action password -Name jeremy** ein Passwort ändern. Mit **.\konto.ps1 -Action remove -Name jeremy** ein Konto entfernen. Bestehende Sitzungen des betroffenen Kontos werden ungültig.

## 3. Online veröffentlichen

Die Projektdateien ohne .env in ein privates GitHub-Repository laden. Einen Node.js-Webdienst mit **npm start** starten. Beim Hoster SUPABASE_URL und SUPABASE_SECRET_KEY eintragen. APP_ORIGIN auf die genaue öffentliche HTTPS-Adresse des Webdienstes setzen. Die Konten kannst du weiterhin lokal über konto.ps1 verwalten, wenn die lokale .env mit demselben Supabase-Projekt verbunden ist.

[Render-Webdienste](https://render.com/docs/web-services)

## Bestehenden Plan übernehmen

Vor dem Wechsel den alten Plan als JSON exportieren. In der neuen App im Bearbeitungsmodus **Plan importieren** wählen. Das ersetzt den gemeinsamen Plan nach Bestätigung. Alte lokal gespeicherte Konten werden nicht übernommen. Die Administratorin oder der Administrator legt sie einmal neu an.

## Gleichzeitig arbeiten

Im Betriebsmodus lädt die Seite den gemeinsamen Stand regelmäßig nach. Ein Schreibvorgang wird nur übernommen, wenn die zugehörige Version noch aktuell ist. Bei einem Konflikt lässt sich der eigene Entwurf exportieren. Danach den Serverstand laden und die gewünschte Änderung erneut vornehmen. Ein JSON-Import ersetzt den ganzen Stand und führt keine Änderungen zusammen.

Alle angelegten Konten haben Zugriff auf denselben Plan und dieselben Bearbeitungsfunktionen. Konten selbst lassen sich über die Verwaltungsdatei und den serverseitigen Schlüssel verwalten.

## Konten auf der Website anlegen

1. Die aktualisierte supabase.sql im SQL Editor ausführen. Bestehende Konten und der gemeinsame Plan bleiben erhalten.
2. In Render BOOTSTRAP_ADMIN_USERNAME (z. B. admin) und BOOTSTRAP_ADMIN_PASSWORD (mindestens 12 Zeichen) setzen. Der Benutzername darf noch nicht vergeben sein.
3. Deploy starten. Sobald das Log die erfolgreiche Ersteinrichtung meldet, beide Bootstrap-Variablen aus Render entfernen. Die einmalige Einrichtung kann danach nicht nochmals über die Variablen gestartet werden.
4. Mit dem Admin-Konto anmelden und oben **Konten verwalten** anklicken. Benutzername und Passwort eintragen. Normale Teamkonten sehen den Admin-Bereich nicht.

Kontoänderungen und das Entfernen normaler Konten sind weiterhin über konto.ps1 möglich. Ein Admin-Passwort lässt sich mit konto.ps1 zurücksetzen. Das Admin-Konto selbst ist vor dem Löschen per konto.ps1 geschützt.
