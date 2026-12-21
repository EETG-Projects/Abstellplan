# Abstellplan Nürnberg

Statische Website für das Eisenbahn-Roleplay. Öffne index.html für einen lokalen Test oder stelle die Datei auf GitHub Pages bereit.

## GitHub Pages

1. Index.html (Dateiname in Kleinbuchstaben) und README.md ins Hauptverzeichnis eines GitHub-Repositories hochladen.
2. Unter **Settings → Pages** die Option **Deploy from a branch** wählen.
3. Den Branch **main** und den Ordner **/ (root)** auswählen und speichern.

[GitHub-Anleitung zur Veröffentlichung](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Einen eigenen Gleisplan bauen

1. **Eigener Gleisplan** und dann **Gleis zeichnen** auswählen.
2. Startpunkt, bei Bedarf Zwischenpunkte und den Endpunkt auf dem Raster anklicken. Punkte in der Nähe eines vorhandenen Gleisendes rasten dort ein.
3. Gleisnummer und optional die Nutzlänge in Metern eingeben. Die gezeichnete Länge auf dem Raster dient der Darstellung.
4. **Gleis speichern** wählen. Das Gleis anklicken, um Züge abzustellen oder herunterzunehmen.

**Plan exportieren** speichert den eigenen Gleisplan samt Belegung als JSON. **Plan importieren** öffnet eine solche Datei. Der Plan und die Zugbelegung werden pro Browser gespeichert. Für den Austausch zwischen Teammitgliedern ist der JSON-Export vorgesehen.

Die Option **Nürnberg Hgbf** zeigt den vorbereiteten Plan mit der eingebetteten DB-Gleisskizze und den veröffentlichten Nutzlängen. Die Quellen stehen unter der Karte.
