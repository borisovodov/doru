---
source-hash: ff90133e8c74
---

# Server MCP e agenti esterni

Qualsiasi client MCP — Claude Desktop, OpenCode, Cursor, agenti di programmazione — può leggere e modificare il tuo albero. Dóru include un piccolo server MCP headless come normale voce Node; il client lo avvia con l'eseguibile Dóru installato in modalità Node, senza installare Node.js, senza finestra né processo Chromium.

## Avvio del server

Indica al client l'eseguibile installato, la voce inclusa `mcp.js` e il percorso assoluto del progetto, e imposta `ELECTRON_RUN_AS_NODE=1` così l'eseguibile gira come Node invece di avviare l'app desktop:

| Piattaforma | Eseguibile | Voce MCP |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru`                              | `/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js`        |
| Linux (AppImage)    | `~/Applications/Doru.AppImage`                                            | `~/.config/Doru/mcp/mcp.js`                                                 |
| Linux (Flatpak)     | `flatpak`                                                                 | `~/.var/app/org.doru.doru/config/Doru/mcp/mcp.js`                           |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe`                          | `%USERPROFILE%\scoop\apps\doru\current\resources\app.asar\out\main\mcp.js`  |

Il percorso del progetto deve esistere già, a meno che tu non voglia creare lì un nuovo progetto vuoto. Usa percorsi completi, perché `doru` non è necessariamente nel tuo `PATH`. Su AppImage e Flatpak, apri Dóru una volta dopo l'installazione o l'aggiornamento: l'avvio dell'app copia la voce MCP autonoma attuale nella cartella dati utente indicata dalla tabella.

Il server è **headless e senza stato**: niente finestra, icona nel dock, profilo del browser o sessioni di chat. Apre direttamente il file `.doru`, parla JSON-RPC su stdio ed esce quando il client si disconnette. Non entra mai in conflitto con un profilo GUI in esecuzione. Lo stdout porta il protocollo; i log vanno su stderr. Se un client non riesce ad avviare il server, esegui il comando in un terminale:

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Doru.app/Contents/MacOS/Doru" \
  "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js" \
  "/Users/you/FamilyHistory/family.doru"
```

## Configurazione del client

Per i client con il formato classico `mcpServers` (Claude Desktop, Cursor, …), usa l'eseguibile e la voce dalla tabella:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": [
        "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js",
        "/Users/you/FamilyHistory/family.doru"
      ],
      "env": { "ELECTRON_RUN_AS_NODE": "1" }
    }
  }
}
```

Per OpenCode, aggiungi il server sotto `mcp.servers` e passa la variabile tramite `environment`:

```json
{
  "mcp": {
    "servers": {
      "doru": {
        "type": "local",
        "command": [
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\doru.exe",
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\resources\\app.asar\\out\\main\\mcp.js",
          "D:\\FamilyHistory\\family.doru"
        ],
        "environment": { "ELECTRON_RUN_AS_NODE": "1" },
        "protocol": "legacy"
      }
    }
  }
}
```

Su Linux e Windows usa l'eseguibile e la voce appropriati dalla tabella sopra. Su Linux Flatpak esegui `flatpak run --env=ELECTRON_RUN_AS_NODE=1 org.doru.doru <entry> <project>`. È supportato solo il trasporto stdio; il server non espone risorse o prompt.

## Strumenti

Il server espone gli stessi strumenti della chat integrata:

| Strumento          | Cosa fa                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `query_persons`       | Cerca persone per nome, sesso, fatti e date, con paginazione; restituisce riepiloghi compatti                   |
| `get_person`         | Legge una persona con nomi, fatti e famiglie                                                               |
| `get_stats`       | Restituisce i conteggi di persone e famiglie                                                               |
| `add_person`       | Aggiunge una persona autonoma con nomi e sesso                                                             |
| `update_person`    | Cambia il sesso, modifica o aggiunge nomi, oppure elimina nomi                                             |
| `add_relative`| Crea o collega un figlio, un coniuge, un genitore o un fratello/sorella; scegli una famiglia quando ce ne sono diverse |
| `get_family`       | Legge una famiglia con partner, figli, relazioni e fatti                                                    |
| `update_family`    | Rimuove partner o figli, oppure cambia il tipo di relazione di un figlio                                   |
| `add_fact`         | Aggiunge un evento della vita o un attributo a una persona o famiglia; accetta date in testo intuitivo     |
| `update_fact`      | Modifica un fatto esistente; i campi omessi mantengono i loro valori                                       |
| `delete_fact`      | Elimina un fatto dalla sua persona o famiglia                                                               |

I nomi degli strumenti restano in inglese indipendentemente dalla lingua
dell'interfaccia. Gli argomenti degli strumenti vengono validati prima
dell'esecuzione; molti strumenti richiedono id esatti da un precedente
risultato di `query_persons`, `get_person` o `get_family`. La copertura è limitata a
persone, nomi, famiglie, fatti e luoghi collegati ai fatti: note, fonti, citazioni, media,
indirizzi, archivi e attività non sono modificabili tramite gli strumenti MCP.

## Concorrenza, ricaricamento in tempo reale e annullamento

Qualsiasi numero di client può puntare allo stesso file contemporaneamente,
accanto a una finestra di Dóru aperta. SQLite serializza gli scrittori; una
scrittura attende brevemente (fino a 5 secondi) quando un altro scrittore è
occupato e fallisce se il file resta occupato più a lungo. Una finestra di Dóru
aperta osserva il file del progetto e ricarica l'albero quando un client esterno
vi scrive.

Ogni processo helper ha la propria cronologia di annullamento in memoria, quindi
le modifiche fatte tramite client MCP esterni o agenti ACP **non** vengono
ripristinate dall'annulla/ripeti della finestra desktop; sono visibili nella
finestra aperta tramite il ricaricamento in tempo reale. La trascrizione della
chat non viene aggiornata dai client esterni.

## Agenti ACP

Un agente ACP configurato in **Impostazioni → Provider IA** usa lo stesso meccanismo: Dóru avvia questa voce Node MCP con `ELECTRON_RUN_AS_NODE=1` e la passa all'agente, che ottiene così l'intero set di strumenti via MCP. Vedi [Provider IA e modelli](ai-providers.md) per la configurazione ACP.
