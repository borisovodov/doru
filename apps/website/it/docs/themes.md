---
source-hash: 06873577631b
---

# Temi

L'interfaccia è stilizzata tramite proprietà personalizzate CSS applicate a
livello dell'app — un tema non è mai per progetto. Scegli un tema in
**Impostazioni → Tema** o imposta `"theme"` in `settings.json` (vedi
[File di configurazione](configuration.md)). L'aspetto del sistema operativo è
l'unica autorità per scuro o chiaro: un file di tema contiene entrambe le
palette e Dóru cambia istantaneamente quando il sistema operativo cambia aspetto.

## Temi integrati

Ogni tema integrato ha una palette scura e una chiara:

| Id del tema  | Nome visualizzato |
| ------------ | ----------------- |
| `doru`       | Dóru (predefinito) |
| `one-dark`   | One Dark     |
| `github`     | GitHub       |
| `solarized`  | Solarized    |
| `gruvbox`    | Gruvbox      |
| `catppuccin` | Catppuccin   |
| `ayu`        | Ayu          |
| `rose-pine`  | Rosé Pine    |
| `everforest` | Everforest   |

La palette predefinita di Dóru segue l'icona dell'app: un verde bosco profondo
con toni di carta calda. La palette scura stratifica le superfici da una tela
quasi nera con una sfumatura verde a elementi dell'interfaccia e popover più
chiari; la palette chiara usa carta calda e crema.

## Temi utente

Metti un file `<id>.json` nella cartella `themes` dentro la cartella dei dati
dell'app (lo stesso posto di `settings.json`; usa **Apri la cartella dei temi**
nelle Impostazioni per aprirla). Poi selezionalo in **Impostazioni → Tema** o
scrivi `"theme": "<id>"` in `settings.json`. Un tema utente con lo stesso id di un
tema integrato lo sostituisce.

I file di tema sono osservati: aggiungere, modificare o rimuovere un file viene
applicato senza riavviare l'app e l'elenco dei temi nelle Impostazioni si
aggiorna. Un file malformato o che non corrisponde allo schema viene saltato e
nascosto dall'elenco, con un avviso scritto nel log.

Un file di tema è JSON semplice (senza commenti):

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

Il nome del file (senza `.json`) è l'id del tema; `name` è il nome visualizzato e
ricade sull'id. `dark` e `light` sono oggetti che mappano una chiave della
palette a un qualsiasi valore CSS; ogni chiave diventa una proprietà personalizzata
`--doru-<key>`. Le chiavi omesse mantengono il loro valore di base. Aggiungi la
riga `$schema` per ottenere completamento automatico e validazione negli editor
che comprendono JSON Schema. I temi integrati sono in sola lettura e vivono
nelle risorse dell'app.

## Variabili della palette

| Variabile                  | Significato                                            |
| ------------------------- | ---------------------------------------------------- |
| `bg-canvas`               | sfondo dell'editor e striscia delle schede          |
| `bg-chrome`               | barra delle attività, barre laterali, superficie dei pannelli flottanti |
| `bg-chrome-active`        | scheda attiva e superfici attive dell'interfaccia   |
| `bg-raised`               | schede, chip, input della chat                      |
| `bg-popover`              | menu e selettori                                    |
| `bg-input`                | pulsanti, campi di input, selettori                 |
| `fg`                      | testo principale                                    |
| `fg-muted`                | testo attenuato                                     |
| `fg-faint`                | testo tenue                                         |
| `border`                  | bordi sottili                                       |
| `border-strong`           | bordi più marcati                                   |
| `accent`                  | colore d'accento (verde bosco/salvia)               |
| `accent-hover`            | accento al passaggio del mouse                      |
| `accent-active`           | accento premuto                                     |
| `on-accent`               | testo sullo sfondo d'accento                        |
| `accent-alpha`            | accento traslucido (chip, bolle della chat)         |
| `overlay-hover`           | sovrapposizione al passaggio del mouse              |
| `overlay-pressed`         | sovrapposizione premuta                             |
| `success`                 | colore dello stato di successo                      |
| `warning`                 | colore dello stato di avviso                        |
| `danger`                  | colore dello stato di pericolo                      |
| `info`                    | colore dello stato informativo                      |
| `ring`                    | anello di elevazione da 0.5px (valore box-shadow)  |

La stessa denominazione delle chiavi può sovrascrivere altri token `--doru-*`
che hanno valori predefiniti integrati: geometria (`radius-sm` / `radius-md` /
`radius-lg` = 4 / 6 / 8 px, `control-height` = 28 px, `panel-gutter` = 4 px,
`panel-radius` = 8 px), token di spaziatura, `focus` (predefinito ad `accent`) e
le tinte delle linee del pedigree `line-paternal` e `line-maternal`.
