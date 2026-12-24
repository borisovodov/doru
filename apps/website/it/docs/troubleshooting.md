---
source-hash: b0a5b0c0cfbd
---

# Risoluzione dei problemi

## Progetti e file

- **Un progetto `.doru` di una build precedente rifiuta di aprirsi** — prima
  della 1.0 lo schema del progetto cambia senza migrazioni, quindi i file scritti
  da un'altra build non vengono compresi. Apri il progetto nella build che l'ha
  creato o ripristina un backup fatto con la build corrente. Il motivo è mostrato
  nella finestra di errore e scritto nel log.
- **Un progetto non si apre dopo un crash** — metti da parte il file `.doru`
  danneggiato e qualsiasi journal rimasto (`*.doru-journal`) e ripristina un
  backup. Aprire il progetto una volta in Dóru consente a SQLite di annullare un
  journal rimasto innocuo. Vedi [Dati, privacy e backup](data-backups.md).
- **Il progetto recente è sparito** — una voce recente il cui file non è più
  leggibile viene rimossa silenziosamente; quando l'apertura dal selettore di
  file fallisce, viene mostrata la finestra di errore. Controlla che il file
  esista ancora e sia leggibile.
- **Un file GEDCOM non si apre** — aprilo dal gestore di file o con un link
  `doru://open?path=…`. Solo i file `.doru`, `.ged` e `.gdz` vengono aperti
  direttamente; altre estensioni vengono ignorate.

## Provider IA e chat

- **«Il provider IA non è configurato. Apri le impostazioni per configurarlo.»**
  — apri le Impostazioni (icona a ingranaggio nella barra delle attività) e
  scegli un provider. Per Dóru AI premi **Scarica**; per Ollama o LM Studio avvia
  il server locale, recupera i modelli e scegli un modello; per un endpoint
  personalizzato inserisci l'URL di base (e la chiave se necessario); per ACP
  inserisci il comando dell'agente.
- **Dóru AI non può essere scaricato** — controlla la connessione e lo spazio
  libero su disco (il modello è di circa 6 GB). Il download riprende da dove si
  era interrotto. Su un computer con meno di 16 GB di RAM il pulsante Scarica è
  disabilitato. Se il file completato non supera il controllo di integrità,
  riprova il download; usa **Rimuovi modello** per eliminare una copia corrotta.
- **«Dóru AI non è ancora scaricato»** — scarica il modello nelle Impostazioni o
  scegli un altro provider.
- **La connessione a Ollama o LM Studio fallisce** — seleziona il preset e
  controlla che il server locale sia in esecuzione al suo indirizzo predefinito
  (`http://localhost:11434/v1` per Ollama, `http://localhost:1234/v1` per
  LM Studio). Premi **Recupera i modelli dal provider**; non serve una chiave API.
- **Il provider rifiuta la chiave API, il modello o l'indirizzo** — controlla
  chiave, nome del modello e URL di base nelle Impostazioni; usa **Verifica
  connessione** per controllare la configurazione.
- **Un agente ACP non si avvia o non risponde** — controlla **Comando
  dell'agente** e **Argomenti** nelle Impostazioni. Il comando deve essere
  eseguibile e l'handshake deve terminare entro un minuto. Gli errori sono
  mostrati nella chat e scritti nel log.
- **L'agente ha modificato qualcosa che non volevo** — annullalo con `⌘Z` /
  `Ctrl+Z` per i provider della chat integrata. Le modifiche di un agente ACP e
  di un client MCP esterno non possono essere annullate dalla finestra; vedi
  [Server MCP e agenti esterni](mcp.md).

## Impostazioni e temi

- **`settings.json` è stato reimpostato** — un errore di sintassi o una chiave
  sconosciuta fa sì che Dóru sostituisca il file con il modello vuoto e registri
  un avviso nel log. Ricrea le tue impostazioni; usa lo schema su
  `https://doru.family/settings.json` per la validazione. Vedi
  [File di configurazione](configuration.md).
- **Il mio tema è sparito o non si applica** — controlla che il file sia JSON
  semplice (senza commenti), corrisponda allo schema del tema e abbia
  l'estensione `.json`. I file di tema non validi vengono saltati e registrati;
  controlla il log con **Apri il file di log** nelle Impostazioni. Vedi
  [Temi](themes.md).

## Media

- **Aggiungere una foto non fa nulla** — Dóru accetta solo immagini JPEG e AVIF
  dal tuo computer, fino a 100 MB e 100 megapixel; i file AVIF animati vengono
  rifiutati. I file non supportati vengono registrati e saltati.
- **Aggiungere media da un link fallisce** — usa un link `http(s)` diretto a
  un'immagine JPEG o AVIF. I download falliti e i contenuti non supportati
  vengono rifiutati con un errore.
- **Manca una foto dalla cartella del progetto** — i file media vivono in
  `media/` accanto al file `.doru`. Ripristinali da un backup; un record media il
  cui file è sparito mostra un segnaposto.
- **Annullare non ha ripristinato un file foto eliminato** — annullare ripristina
  il record nel database, ma una copia locale eliminata del file non viene
  ripristinata. Ripristinala da un backup.

## Log e segnalazione di un problema

Apri il log con **Impostazioni → Diagnostica → Apri il file di log**. Il log vive in `doru.log` nella cartella dei dati dell'app, ruota in `doru.old.log` a 5 MB e usa per impostazione predefinita la verbosità `warn`; imposta `DORU_LOG_LEVEL=trace|debug|info|warn|error` per ottenere più dettagli.

Quando uno strumento esterno fallisce (per esempio un agente ACP che non si avvia o non risponde), il log include una coda limitata del suo output di diagnostica anche al livello predefinito; `DORU_LOG_LEVEL=debug` registra l'intero flusso stderr. La diagnostica del server MCP va sull'errore standard per i client esterni, e l'helper avviato dalla chat aggiunge anche avvisi ed errori a `doru.log`. I log possono contenere percorsi di file e output degli strumenti, quindi controllali prima di condividerli.

Se il problema persiste, segnalalo con i passaggi per riprodurlo, la versione
dell'app da **Impostazioni → Informazioni** e le righe di log pertinenti su
[github.com/borisovodov/doru/issues](https://github.com/borisovodov/doru/issues).
