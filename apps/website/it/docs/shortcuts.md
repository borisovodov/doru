---
source-hash: 2940599328bc
---

# Scorciatoie da tastiera

Dóru segue le consuete convenzioni degli editor: su macOS le scorciatoie usano
⌘, su Linux e Windows Ctrl; Shift e Alt/Option (⌥) sono uguali ovunque. Le
combinazioni di scorciatoie (con ⌘/Ctrl/Alt) funzionano ovunque, compresi i
campi di testo e l'input della chat; la semplice digitazione non attiva mai una
scorciatoia.

## Progetti

| Azione                    | macOS   | Linux / Windows   |
| ------------------------- | ------- | ----------------- |
| Nuovo progetto…           | `⌘N`    | `Ctrl+N`          |
| Nuova finestra            | `⌘⇧N`   | `Ctrl+Shift+N`    |
| Apri progetto…            | `⌘O`    | `Ctrl+O`          |
| Salva (import non salvati) | `⌘S`    | `Ctrl+S`          |
| Apri impostazioni         | `⌘,`    | `Ctrl+,`          |

## Navigazione

| Azione                 | macOS   | Linux / Windows |
| ---------------------- | ------- | --------------- |
| Indietro               | `⌘[`    | `Alt+←`         |
| Avanti                 | `⌘]`    | `Alt+→`         |
| Mostra/nascondi chat con l'agente | `⌘⌥B`  | `Ctrl+Alt+B`    |

Indietro e Avanti si muovono nella cronologia di navigazione della finestra: la
scheda attiva più, sulla scheda dell'albero, la persona in focus.

## Schede

| Azione              | macOS      | Linux / Windows         |
| ------------------- | ---------- | ----------------------- |
| Chiudi scheda       | `⌘W`       | `Ctrl+W`                |
| Scheda successiva   | `⌘⇧]` / `Ctrl+Tab` | `Ctrl+Tab` / `⌘⇧]` |
| Scheda precedente   | `⌘⇧[` / `Ctrl+Shift+Tab` | `Ctrl+Shift+Tab` / `⌘⇧[` |
| Passa alla scheda 1–9 | `⌘1`…`⌘9`  | `Ctrl+1`…`Ctrl+9`       |

Le scorciatoie per la scheda successiva e precedente funzionano su ogni
piattaforma: sono accettate sia la coppia `Ctrl+Tab` sia la coppia `⌘⇧]` /
`⌘⇧[`. Il passaggio tra le schede ricomincia dall'inizio alle estremità. `⌘9`
(`Ctrl+9`) salta all'ultima scheda, anche quando sono aperte meno di nove
schede; un numero oltre l'ultima scheda arriva comunque all'ultima scheda.

## Modifica

| Azione | macOS   | Linux / Windows |
| ------ | ------- | --------------- |
| Annulla | `⌘Z`    | `Ctrl+Z`        |
| Ripeti | `⌘⇧Z`   | `Ctrl+Shift+Z`  |

Ogni modifica all'albero fatta nella finestra — comprese le modifiche dalla chat
integrata con un provider locale o compatibile con OpenAI — è un unico passaggio
annullabile. Importare un file GEDCOM e creare un progetto non sono operazioni
annullabili, e salvare un'importazione senza titolo azzera la cronologia. Le
modifiche fatte dalla chat con un agente ACP o da un client MCP esterno vengono
eseguite in un processo ausiliario separato e non vengono ripristinate
dall'annulla/ripeti della finestra. La cronologia di annullamento è in memoria e
si perde quando il progetto viene chiuso o l'app riavviata.

## Tela e menu

- Sulla tela, `Enter` o `Spazio` seleziona una scheda o una linea di famiglia
  in focus, e `Escape` cancella la selezione. In una scheda di bozza, `Enter` o
  `Spazio` avvia la modifica e `Escape` la annulla.
- I menu supportano i tasti freccia, `Home`/`End`, `Enter`/`Spazio`,
  `ArrowRight` per aprire un sottomenu e `ArrowLeft`/`Escape` per chiudere.
- I popover del calendario si chiudono con `Escape`; il menu del sistema di
  calendari supporta la navigazione con le frecce.
- Il trascinamento delle schede viene annullato con `Escape`.

## Durante la digitazione

- **Chat**: `Enter` invia il messaggio; `Shift+Enter` inserisce un a capo.
- **Note**: premi **Aggiungi nota** per aggiungere una nota; `Enter` nella
  casella delle note non la invia.

## Voci di menu standard

Su macOS i menu nativi **File**, **Modifica**, **Visualizza**, **App** e
**Finestra** forniscono le voci e gli acceleratori standard della piattaforma
per le azioni di modifica, finestra e app (copia, taglia, incolla, seleziona
tutto, zoom, schermo intero, ricarica, strumenti di sviluppo, riduci a icona,
chiudi finestra, esci). Su Linux e Windows gli stessi comandi compaiono nel
pulsante **Menu** dentro la finestra; copia, taglia, incolla e seleziona tutto
funzionano anche tramite le usuali scorciatoie di modifica del testo, mentre le
finestre stesse si chiudono con i controlli della finestra del sistema
operativo.

La pagina dell'editor vuota (mostrata quando tutte le schede sono chiuse) mostra
un campione a rotazione di cinque scorciatoie come promemoria; apri e chiudi una
scheda per vedere un altro set.
