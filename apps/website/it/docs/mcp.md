---
source-hash: 6de3c8772b39
---

# Server MCP e agenti esterni

Qualsiasi client MCP — Claude Desktop, Cursor, agenti di programmazione — può
leggere e modificare il tuo albero. Lo stesso binario Electron funziona come
server MCP headless su stdio.

## Avvio del server

Esegui Dóru con `--mcp-server` seguito dal percorso assoluto del progetto:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Il percorso deve già esistere, a meno che tu non voglia creare un nuovo progetto
vuoto in quel percorso. Usa il percorso completo del binario installato, perché
`doru` non è necessariamente nel tuo `PATH`:

| Piattaforma        | Comando                                                                |
| ------------------ | ---------------------------------------------------------------------- |
| macOS              | `/Applications/Doru.app/Contents/MacOS/Doru --mcp-server /path/family.doru` |
| Linux (AppImage)   | `~/Applications/Doru.AppImage --mcp-server /path/family.doru`          |
| Linux (Flatpak)    | `flatpak run org.doru.doru --mcp-server /path/family.doru`             |
| Windows (Scoop)    | `%USERPROFILE%\scoop\apps\doru\current\doru.exe --mcp-server C:\path\family.doru` |

Il server è **headless e senza stato**: nessuna finestra, nessuna icona nel dock,
nessuna sessione di chat. Apre direttamente il file `.doru`, parla JSON-RPC su
stdio ed esce quando il client si disconnette. Usa un profilo di dati utente
temporaneo che viene rimosso all'uscita pulita (a meno che `DORU_USER_DATA` non
sia impostato), quindi non entra mai in conflitto con un profilo GUI in
esecuzione. Lo standard output trasporta il protocollo; i log vanno allo
standard error. Se un client non riesce ad avviare il server, esegui il comando
in un terminale per vedere l'errore.

## Configurazione del client

Punta il tuo client MCP al binario e al percorso del progetto:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": ["--mcp-server", "/Users/you/FamilyHistory/family.doru"]
    }
  }
}
```

Su Linux e Windows usa il comando appropriato dalla tabella sopra per
`"command"`. È supportato solo il trasporto stdio; il server non espone risorse
né prompt.

## Strumenti

Il server espone gli stessi strumenti della chat integrata:

| Strumento          | Cosa fa                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `tree_query`       | Cerca persone per nome, sesso, fatti e date, con paginazione; restituisce riepiloghi compatti                   |
| `tree_get`         | Legge una persona con nomi, fatti e famiglie                                                               |
| `tree_stats`       | Restituisce i conteggi di persone e famiglie                                                               |
| `person_add`       | Aggiunge una persona autonoma con nomi e sesso                                                             |
| `person_update`    | Cambia il sesso, modifica o aggiunge nomi, oppure elimina nomi                                             |
| `tree_add_relative`| Crea o collega un figlio, un coniuge, un genitore o un fratello/sorella; scegli una famiglia quando ce ne sono diverse |
| `family_get`       | Legge una famiglia con partner, figli, relazioni e fatti                                                    |
| `family_update`    | Rimuove partner o figli, oppure cambia il tipo di relazione di un figlio                                   |
| `fact_add`         | Aggiunge un evento della vita o un attributo a una persona o famiglia; accetta date in testo intuitivo     |
| `fact_update`      | Modifica un fatto esistente; i campi omessi mantengono i loro valori                                       |
| `fact_delete`      | Elimina un fatto dalla sua persona o famiglia                                                               |

I nomi degli strumenti restano in inglese indipendentemente dalla lingua
dell'interfaccia. Gli argomenti degli strumenti vengono validati prima
dell'esecuzione; molti strumenti richiedono id esatti da un precedente
risultato di `tree_query`, `tree_get` o `family_get`. La copertura è limitata a
persone, nomi, famiglie e fatti: note, fonti, citazioni, media, luoghi,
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

Un agente ACP configurato in **Impostazioni → Provider IA** usa lo stesso
meccanismo: Dóru avvia questo helper `--mcp-server` e lo passa all'agente, così
l'agente ottiene l'intero set di strumenti via MCP. Vedi
[Provider e modelli IA](ai-providers.md) per la configurazione di ACP.
