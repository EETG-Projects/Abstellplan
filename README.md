# Abstellplan mit Anmeldung

Ein Node.js-Webdienst liefert den Gleisplan erst nach erfolgreicher Anmeldung aus. Der Editor speichert Gleise, Zonen und Belegung pro Konto in diesem Browser. Für den Austausch zwischen Rechnern gibt es den bestehenden JSON-Import und -Export.

## Konten anlegen

1. Ein eigenes Supabase-Projekt für den Abstellplan erstellen.
2. In **Authentication → Sign In / Providers** E-Mail-Anmeldung aktivieren. Öffentliche Registrierung und anonyme Anmeldung deaktivieren.
3. In **Authentication → Users → Add user → Create new user** die E-Mail-Adresse und das Passwort für jedes Konto eintragen. Das Konto für die direkte Anmeldung bestätigen. Zugangsdaten einzeln weitergeben.
4. Zum Sperren eines Zugangs das Konto in Supabase sperren oder entfernen.

[Supabase-Benutzerverwaltung](https://supabase.com/docs/guides/auth/users) · [Anmeldeeinstellungen](https://supabase.com/docs/guides/auth/general-configuration)

## Einrichten und veröffentlichen

1. Die Dateien in ein privates GitHub-Repository hochladen. Den Ordner private beibehalten.
2. Das Repository bei einem Node.js-Host wie Render als **Web Service** verbinden. Als Startbefehl **npm start** verwenden. Das Projekt braucht Node.js ab 22 und hat keine Installationsabhängigkeiten.
3. Dort folgende Umgebungsvariablen setzen.

| Variable | Wert |
| --- | --- |
| APP_ORIGIN | Öffentliche HTTPS-Adresse des Dienstes, z. B. https://mein-abstellplan.onrender.com |
| SUPABASE_URL | Projekt-URL aus Supabase |
| SUPABASE_PUBLISHABLE_KEY | Öffentlicher Publishable Key aus Supabase |
| PORT | Port des Hosts. Render setzt ihn selbst. |

[Render-Webdienste](https://render.com/docs/web-services)

Die geschützte Version über die Adresse des Webdienstes öffnen. Wenn der bisherige GitHub-Pages-Plan bereits online ist, diese öffentliche Kopie auf GitHub Pages separat abschalten oder entfernen. Die Zugangsschranke des neuen Webdienstes wirkt nur auf dessen Adresse.

Zum lokalen Test eine Kopie von .env.example als .env speichern, die Supabase-Werte eintragen und **node --env-file=.env server.mjs** ausführen. Erreichbar unter http://localhost:3000. Die Anmeldesitzung läuft spätestens nach einer Stunde ab. Bestehende Pläne vor dem Umstieg aus der alten Seite exportieren und nach der Anmeldung wieder importieren.

## Bearbeiten und Betrieb

- **Bearbeitungsmodus** zeigt das Raster und die Werkzeuge. In der Liste unter dem Plan kann jedes Gleis einzeln gelöscht werden. Abgestellte Züge auf dem Gleis werden nach Bestätigung mit entfernt.
- **Notiz hinzufügen** speichert eine Notiz am Gleis oder an der Zone. Im Betriebsmodus bleiben die Notizen lesbar.
- Mit **−** und **+** von 50 bis 300 Prozent zoomen. **Zoom zurücksetzen** stellt 100 Prozent wieder her.
