---
source-hash: de86eb2425cb
---

# Dati, privacy e backup

## Cosa resta sulla tua macchina

I tuoi dati sono un file semplice — e restano tuoi. Dóru non ha account, né
backend cloud, né telemetria, né analisi, né controlli degli aggiornamenti.
Nulla viene caricato altrove a meno che *tu* non configuri un provider IA
remoto o apra contenuti dalla rete:

- **Provider IA.** I messaggi e i record dell'albero che l'assistente recupera
  tramite i suoi strumenti vengono inviati al provider che configuri. I
  provider locali (Dóru AI, Ollama, LM Studio) girano sul tuo computer; Dóru AI
  scarica il proprio modello una volta da Hugging Face quando premi **Scarica**
  e poi funziona completamente offline.
- **Media remoti.** Aggiungere media **Da un link**, o aprire un file GEDCOM
  con URL media `http(s)`, scarica quelle immagini dalla rete. I download
  falliti restano come riferimenti esterni con un'immagine segnaposto.
- **Agenti ACP.** Un agente ACP è un programma esterno che configuri tu; la sua
  attività di rete sfugge al controllo di Dóru.
- **File di progetto.** Il file `.doru` è un database SQLite semplice e non è
  cifrato. Le chiavi API sono archiviate in `secrets.json` nella cartella dei
  dati dell'app con modalità `0600`, come JSON semplice e non in un portachiavi
  cifrato. Proteggi di conseguenza il progetto e la cartella dei dati.

## Dove vivono i dati

Un progetto è composto dal file `.doru` e da una cartella `media/` facoltativa
accanto. La cartella dei dati dell'app contiene i file globali (la tabella dei
percorsi è in [File di configurazione](configuration.md)):

- `settings.json` — sostituzioni esplicite delle impostazioni.
- `secrets.json` — chiavi API per i provider IA (modalità `0600`).
- `themes/` — i tuoi file di tema.
- `models/` — il modello Dóru AI scaricato.
- `sessions/` — sessioni di chat, una cartella dal nome hash per progetto che
  contiene `index.json` e una trascrizione `.jsonl` per sessione.
- `recent.json` — progetti recenti (e bookmark con ambito di sicurezza su
  macOS).
- `session.json` — le finestre dei progetti aperte ripristinate all'avvio.
- `doru.log` e `doru.old.log` — i log.

Un progetto GEDCOM importato vive in una cartella temporanea finché non lo salvi
per la prima volta; prima di quel salvataggio non può essere sottoposto a backup
come file `.doru`. Un progetto rinominato o spostato ottiene un nuovo percorso,
quindi le sue vecchie sessioni di chat non sono più associate ad esso e vanno
sottoposte a backup separatamente se ti servono.

## Backup e ripristino

Per eseguire il backup di un progetto, ferma ogni processo che può scrivervi —
chiudilo in Dóru e ferma qualsiasi client MCP o agente ACP che lo utilizzi — poi
copia il file `.doru` e la cartella `media/` accanto. Non c'è altro. Il
ripristino consiste nel ricopiare il file `.doru` e la cartella `media/` con il
progetto chiuso e nessun altro processo in scrittura.

Poiché il progetto è un database SQLite con un journal di rollback, un crash può
lasciare un journal accanto ad esso. Apri il progetto una volta in Dóru così che
SQLite possa recuperare eventuali journal rimasti, poi chiudilo prima di copiare
o ripristinare. Se il progetto non può essere aperto, metti da parte il file
`.doru` danneggiato e l'eventuale journal rimasto prima di ripristinare un
backup.

Prima della versione 1.0, lo schema del progetto cambia senza migrazioni: un
file `.doru` scritto da un'altra build viene rifiutato invece di essere
aggiornato. Conserva i backup legati alla build che li ha creati; lo stesso vale
per l'importazione GEDCOM, che mappa i dati nel modello corrente e può scartare
campi che il modello non rappresenta.

## Sincronizzazione tra macchine

Dóru non ha un motore di sincronizzazione integrato — i progetti sono file
semplici e mantenerli sincronizzati è compito tuo: iCloud Drive, Dropbox,
rclone, rsync, una chiavetta USB, quello che preferisci.

Un'avvertenza: il file `.doru` è un database SQLite e sincronizzare in tempo
reale un progetto **aperto** con uno strumento di sincronizzazione file può
copiare il file in uno stato di scrittura incompleta e corromperlo. La pratica
sicura è: chiudi il progetto (o l'app) e ferma ogni altro processo che scrive
prima di sincronizzare. Un progetto chiuso correttamente e senza altri processi
in scrittura può essere copiato in sicurezza. Dopo un crash, apri il progetto una
volta in Dóru così che SQLite possa annullare eventuali journal rimasti, poi
chiudilo prima di copiare. Se il progetto non può essere aperto, metti da parte
il file `.doru` danneggiato e l'eventuale journal rimasto prima di ripristinare
un backup.

Il file `.doru` è binario e cambia a ogni scrittura, quindi una cronologia di
controllo di versione conterrà differenze binarie anziché leggibili; esegui il
commit con il progetto chiuso e ricorda che le modifiche allo schema tra build
possono rendere illeggibile un file più vecchio.
