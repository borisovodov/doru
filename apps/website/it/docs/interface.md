---
source-hash: edfd6a52d6b0
---

# La finestra dell'app

Una finestra di Dóru è un banco di lavoro: un progetto, una barra delle
attività e una barra laterale a sinistra, un'area dell'editor a schede e il
pannello della chat con l'agente a destra.

## Barra del titolo e menu

- La barra del titolo mostra il nome del progetto (il nome del file `.doru`
  senza l'estensione). Un progetto importato non ancora salvato mostra il nome
  del file importato con un segno `•`.
- **Indietro** e **Avanti** si muovono nella cronologia di navigazione della
  finestra.
- **Salva** compare solo per un progetto importato non ancora salvato.
- **Mostra/nascondi chat con l'agente** mostra o nasconde il pannello della
  chat.
- Su macOS l'app ha una barra dei menu nativa. Su Linux e Windows gli stessi
  comandi **File**, **Modifica** e **Visualizza** si trovano dietro un pulsante
  **Menu** nella barra del titolo.

## Barra delle attività e barra laterale

La barra a sinistra contiene le viste. Facendo clic su una vista la si apre; la
barra laterale accanto elenca i record per quella vista.

- **Albero genealogico** — la tela dell'albero. Riempie l'area dell'editor,
  quindi la barra laterale è nascosta mentre è attiva.
- **Persone** — tutte le persone; apre una scheda dell'editor persona.
- **Famiglie** — tutte le famiglie; apre una scheda dell'editor famiglia.
- **Luoghi** — tutti i luoghi; apre una scheda dell'editor luogo.
- **Attività** — tutte le attività; apre una scheda dell'editor attività.
- **Fonti** — passa tra **Fonti** e **Archivi**; apre una scheda dell'editor
  fonte o archivio.
- **Media** — la libreria dei media; apre una scheda dell'editor media.
- **Impostazioni** — l'ingranaggio in fondo apre la scheda Impostazioni.

La barra laterale e il pannello della chat con l'agente possono essere
ridimensionati trascinando il divisorio tra i pannelli.

## Schede

Tutto ciò che non è una vista della barra laterale si apre come scheda nell'area
dell'editor: editor di persona, famiglia, fatto, fonte, luogo, archivio, attività
e media, più **Albero genealogico**, **Impostazioni** e **Avvisi di terze
parti**. Le schede restano attive quando passi dall'una all'altra. Chiudi una
scheda con il suo pulsante di chiusura, con il clic centrale o con `⌘W` /
`Ctrl+W`; trascina le schede per riordinarle. Il passaggio da una scheda
all'altra viene registrato nella cronologia di navigazione della finestra, così
**Indietro** e **Avanti** tornano alle schede visitate in precedenza.

Quando tutte le schede sono chiuse, l'area dell'editor mostra un campione a
rotazione di scorciatoie da tastiera. La pagina di benvenuto (Crea nuovo
progetto, Apri progetto e l'elenco dei progetti recenti) viene mostrata in una
finestra senza progetto.

## Cronologia di navigazione

Ogni posizione che visiti — la scheda attiva e, per la scheda dell'albero, la
persona in focus — viene registrata in un'unica cronologia a livello di
finestra. I pulsanti Indietro e Avanti della barra del titolo, le loro
scorciatoie e il doppio clic su una scheda dell'albero per rifocalizzare usano
tutti la stessa cronologia. Passare da una scheda all'altra e mettere a fuoco
una persona aggiungono voci; chiudere una scheda la salta quando navighi
all'indietro.

## Lingua e date

La lingua dell'interfaccia segue il sistema operativo; non c'è un'impostazione
della lingua nell'app. Dóru offre 17 lingue. Le preferenze regionali per
l'ordine numerico e il separatore delle date provengono anch'esse dalla lingua
del sistema operativo, anche quando la lingua dell'interfaccia è l'inglese.

## Impostazioni

La scheda **Impostazioni** ha quattro sezioni: **Provider IA**, **Tema**,
**Diagnostica** e **Informazioni**. Vedi [Impostazioni](settings.md).
