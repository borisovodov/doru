---
source-hash: 8b74e0c82d63
---

# Einstellungen

Öffnen Sie **Einstellungen** mit dem Zahnradsymbol unten in der Aktivitätsleiste
oder mit `⌘,` (`Ctrl+,` unter Linux und Windows). Sie öffnen sich als Tab mit vier
Abschnitten auf einer scrollenden Seite.

## KI-Anbieter

Wählen Sie den aktiven **Anbieter** und konfigurieren Sie ihn. Die verfügbaren
Anbieter sind Dóru AI, Ollama, LM Studio, Benutzerdefiniert (OpenAI-kompatibel) und
ACP-Agent. Der Abschnitt ändert sich mit dem gewählten Anbieter — zum Beispiel
zeigt Dóru AI die Steuerelemente zum Modell-Download, lokale Anbieter zeigen
Endpunkt, Schlüssel, Modellliste, Reasoning und Verbindungstest, und ACP zeigt
Befehl und Argumente. Den Einrichtungsablauf jedes Anbieters finden Sie unter
[KI-Anbieter und Modelle](ai-providers.md).

## Design

Die Auswahlliste **Design** listet die mitgelieferten und eigenen Themes auf. Die
Wahl wird sofort angewendet und in `settings.json` geschrieben; das
Erscheinungsbild des Betriebssystems entscheidet zwischen dunkler und heller
Palette. **Themenordner öffnen** öffnet den Ordner, in dem eigene Theme-Dateien
liegen. Siehe [Themes](themes.md).

## Diagnose

**Protokolldatei öffnen** öffnet `doru.log` aus dem Datenverzeichnis der App (und
legt sie an, wenn noch nichts protokolliert wurde). Das Protokoll rotiert bei 5 MB
zu `doru.old.log`. Protokollstufen und Umgebungsvariablen finden Sie unter
[Konfigurationsdateien](configuration.md).

## Über

Zeigt die App-Version und eine Schaltfläche **Drittanbieter-Hinweise**, die einen
Tab mit den Lizenzen der mitgelieferten Open-Source-Pakete öffnet.

## Weitere Einstellungen

Es gibt keine Einstellung in der App für Sprache (die Oberfläche folgt dem
Betriebssystem), dunkles/helles Erscheinungsbild (das Erscheinungsbild des
Betriebssystems entscheidet) oder Updates (Updates kommen über Ihren
Paketmanager). Änderungen in den Einstellungen werden in `settings.json`
geschrieben; die Datei kann auch von Hand bearbeitet werden und wird live
übernommen. Die vollständige Referenz finden Sie unter
[Konfigurationsdateien](configuration.md).
