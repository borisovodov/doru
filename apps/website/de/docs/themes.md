---
source-hash: 06873577631b
---

# Themes

Die Oberfläche wird über CSS-Custom-Properties gestaltet, die auf App-Ebene
angewendet werden — ein Theme gilt niemals pro Projekt. Wählen Sie ein Theme in
**Einstellungen → Design** oder setzen Sie `"theme"` in `settings.json` (siehe
[Konfigurationsdateien](configuration.md)). Das Erscheinungsbild des
Betriebssystems ist die einzige Instanz für dunkel oder hell: Eine Theme-Datei
enthält beide Paletten, und Dóru wechselt sofort, wenn das Betriebssystem sein
Erscheinungsbild wechselt.

## Eingebaute Themes

Jedes mitgelieferte Theme hat eine dunkle und eine helle Palette:

| Theme-ID     | Anzeigename          |
| ------------ | -------------------- |
| `doru`       | Dóru (Standard)      |
| `one-dark`   | One Dark             |
| `github`     | GitHub               |
| `solarized`  | Solarized            |
| `gruvbox`    | Gruvbox              |
| `catppuccin` | Catppuccin           |
| `ayu`        | Ayu                  |
| `rose-pine`  | Rosé Pine            |
| `everforest` | Everforest           |

Die Standardpalette von Dóru folgt dem App-Symbol: ein tiefes Waldgrün mit warmen
Papiertönen. Die dunkle Palette schichtet Oberflächen von einer fast schwarzen,
grün getönten Leinwand zu hellerem Chrome und Popovers; die helle Palette
verwendet warmes Papier und Creme.

## Eigene Themes

Legen Sie eine Datei `<id>.json` im Ordner `themes` innerhalb des
Datenverzeichnisses der App ab (dort, wo auch `settings.json` liegt; verwenden Sie
**Themenordner öffnen** in den Einstellungen, um ihn zu öffnen). Wählen Sie sie
dann in **Einstellungen → Design** oder schreiben Sie `"theme": "<id>"` in
`settings.json`. Ein eigenes Theme mit derselben ID wie ein mitgeliefertes
überschreibt dieses.

Theme-Dateien werden überwacht: Das Hinzufügen, Bearbeiten oder Entfernen einer
Datei wird ohne Neustart der App angewendet, und die Theme-Liste in den
Einstellungen aktualisiert sich. Eine Datei, die fehlerhaft ist oder nicht zum
Schema passt, wird übersprungen und aus der Liste ausgeblendet, mit einer Warnung
im Protokoll.

Eine Theme-Datei ist reines JSON (keine Kommentare):

```json
{
  "$schema": "https://doru.family/theme.json",
  "name": "My theme",
  "dark": {
    "bg-canvas": "#0f1311",
    "bg-chrome": "#161a17",
    "fg": "#c7cdc8",
    "accent": "#63a37f",
    "ring": "0 0 0 0.5px rgba(255, 255, 255, 0.14)"
  },
  "light": {
    "bg-canvas": "#fdfcf9",
    "bg-chrome": "#f2efe7",
    "fg": "#1f2621",
    "accent": "#3f7355",
    "ring": "0 0 0 0.5px rgba(0, 0, 0, 0.12)"
  }
}
```

Der Dateiname (ohne `.json`) ist die Theme-ID; `name` ist der Anzeigename und
fällt auf die ID zurück. `dark` und `light` sind Objekte, die einen Palettenschlüssel
auf einen beliebigen CSS-Wert abbilden; jeder Schlüssel wird zu einer
Custom-Property `--doru-<key>`. Weggelassene Schlüssel behalten ihren
Basiswert. Fügen Sie die Zeile `$schema` hinzu, um Autovervollständigung und
Validierung in Editoren zu erhalten, die JSON Schema verstehen. Mitgelieferte
Themes sind schreibgeschützt und liegen in den Ressourcen der App.

## Palettenvariablen

| Variable                  | Bedeutung                                            |
| ------------------------- | ---------------------------------------------------- |
| `bg-canvas`               | Editor-Hintergrund und Tab-Leiste                    |
| `bg-chrome`               | Aktivitätsleiste, Seitenleisten, Oberfläche schwebender Panels |
| `bg-chrome-active`        | aktiver Tab und aktive Chrome-Oberflächen            |
| `bg-raised`               | Karten, Chips, die Chat-Eingabe                      |
| `bg-popover`              | Menüs und Auswahlfelder                              |
| `bg-input`                | Schaltflächen, Eingabefelder, Auswahlfelder          |
| `fg`                      | Haupttext                                            |
| `fg-muted`                | gedämpfter Text                                      |
| `fg-faint`                | schwacher Text                                       |
| `border`                  | Haarlinien-Grenzen                                   |
| `border-strong`           | stärkere Grenzen                                     |
| `accent`                  | Akzentfarbe (Wald-/Salbeigrün)                       |
| `accent-hover`            | Akzent beim Hovern                                   |
| `accent-active`           | Akzent beim Drücken                                  |
| `on-accent`               | Text auf dem Akzenthintergrund                       |
| `accent-alpha`            | durchscheinender Akzent (Chips, Chat-Blasen)         |
| `overlay-hover`           | Überlagerung beim Hovern                             |
| `overlay-pressed`         | Überlagerung beim Drücken                            |
| `success`                 | Farbe des Erfolgszustands                            |
| `warning`                 | Farbe des Warnzustands                               |
| `danger`                  | Farbe des Gefahrenzustands                           |
| `info`                    | Farbe des Infozustands                               |
| `ring`                    | 0.5px-Erhebungskranz (ein box-shadow-Wert)           |

Dieselbe Schlüsselbenennung kann andere `--doru-*`-Tokens mit eingebauten
Standardwerten überschreiben: Geometrie (`radius-sm` / `radius-md` / `radius-lg`
= 4 / 6 / 8 px, `control-height` = 28 px, `panel-gutter` = 4 px, `panel-radius` =
8 px), Abstandstokens, `focus` (standardmäßig `accent`) sowie die
Ahnentafel-Linientöne `line-paternal` und `line-maternal`.
