---
source-hash: 00741f2d5f70
---

# Lavorare con l'albero

L'albero si apre come una tela interattiva. Tutto ciò che segue avviene sulla
tela stessa; l'elenco delle persone vive nella vista **Persone** della barra
delle attività a sinistra.

## Navigazione

- **Panoramica** trascinando lo sfondo, **zoom** con la rotellina del mouse o
  il trackpad; i pulsanti dello zoom si trovano nell'angolo della tela.
- **Ricentra** una persona con un doppio clic sulla sua scheda. I pulsanti Indietro/Avanti della finestra riportano alle schede e alle posizioni precedenti dell'albero.
- **Antenati e discendenti** sono sempre mostrati insieme: quattro generazioni di genitori e nonni sopra il focus, quattro generazioni di figli sotto.
- **Fratelli, sorelle e coniugi** di ogni persona diretta compaiono accanto alla sua scheda. Un piccolo indizio su una scheda laterale indica che ci sono altri parenti non espansi.
- **Ricerca**: digita un nome nella casella di ricerca della barra degli
  strumenti e scegli un risultato per passare a quella persona.

## Schede

Ogni scheda mostra un avatar con le iniziali, il nome, gli anni di vita (con †
per le persone defunte) e piccoli badge con il numero di note, fonti e media.
Il bordo sinistro segna la linea del padre (blu) e della madre (rosa) nei
diagrammi degli antenati; la cornice colorata segna la persona in focus.

## Modifica

Seleziona una scheda per mostrare la barra degli strumenti delle azioni:

- **Aggiungi parente** — apre un menu con **Figlio**, **Coniuge**, **Genitore** e **Fratello**. Accanto alla persona appare una nuova scheda vuota; digita il nome direttamente nella scheda e confermalo con il segno di spunta (la croce la scarta). Quando si adattano più unioni o famiglie di origine, il menu mostra un sottomenu con la famiglia concreta. **Coniuge** crea sempre una nuova unione.
- **Modifica** — apre l’editor completo della persona come scheda: nomi, sesso, famiglie, eventi e fatti (nascita, morte, professione, residenza, ecc.) con date, luoghi e fonti, note e media.
- **Collegare una persona esistente, rimuovere un membro della famiglia o eliminare la persona** si fa nell’editor della persona, non nella barra della scheda.

Fai clic su una linea di unione per aprire la sua barra degli strumenti. Un'unione senza partner mostra solo **Modifica famiglia**. **Aggiungi alla famiglia** apre un menu: **Figlio** aggiunge un figlio quando l'unione ha un partner, e **Coniuge** aggiunge il coniuge mancante quando la famiglia monoparentale ha già un figlio. **Modifica famiglia** apre la scheda dell'editor della famiglia.

Un albero nuovo (vuoto) mostra una scheda vuota: fai clic, digita il nome,
conferma con il segno di spunta e la prima persona appare sulla tela.
Dopodiché, fai crescere l'albero dalle schede stesse.

## Famiglie

Nell'editor completo della persona, aggiungi genitori, un partner o figli.
Digita un nome per scegliere una persona esistente; le chip mostrano i membri
di ogni famiglia. Rimuovere una persona da una famiglia o eliminare una
famiglia è un clic.

## Fonti e note

- **Citazioni delle fonti**: collega una fonte a una persona (con titolo e autore) o riutilizza una fonte esistente. Ogni collegamento è una citazione con pagina, qualità e testo propri; modificala o rimuovila dall’elenco.
- **Note**: note di ricerca libere collegate a una persona. Ogni nota appartiene a un solo record: aggiungila, modificala o eliminala nella sezione Note di quel record. Una nota condivisa da un file GEDCOM importato viene copiata per ogni record che la referenzia.

## Indirizzi

Ogni evento e archivio ha un indirizzo privato. L’indirizzo di una persona è un fatto di residenza, quindi può avere una data e delle fonti come qualsiasi altro fatto. Modificalo direttamente nella sezione Indirizzo della scheda; se cancelli tutti i campi dell’indirizzo, l’indirizzo viene rimosso. Non esiste un elenco o una scheda Indirizzi separata.

## Attività

Le attività hanno una data di creazione e una data di promemoria. Chiudere un'attività cambia solo il suo stato; non viene salvata una data di completamento separata. La maggior parte degli editor ha una sezione **Attività**: aggiungi un'attività lì e viene collegata automaticamente a quel record. Fa eccezione l'editor delle attività: la scheda di un'attività conserva Note e Media, e un collegamento multimediale non è una destinazione per le attività. Gli eventi hanno la propria sezione Attività nel loro pannello degli allegati. Una citazione ha solo Note, quindi allega le attività relative alle prove alla sua fonte. **Collegato a** collega un'attività a uno o più record dell'albero — una persona, famiglia, evento, fonte, media, luogo, archivio o opera, ma non un'altra attività, una citazione o un collegamento multimediale; lascialo vuoto per un'attività indipendente. Un'attività è condivisa: modificarla ovunque aggiorna lo stesso record e l'eliminazione di un record collegato lascia l'attività al suo posto. Usa **Allega un'attività esistente** per riutilizzare un'attività condivisa invece di crearne una nuova.

Opere, indirizzi e collegamenti partner/figlio delle famiglie hanno le stesse sezioni Note, Fonti e Attività delle schede delle entità principali. I contatti appartengono alla persona, all'evento o all'archivio che descrivono, non a un indirizzo. Le attività mantengono Note e Media, ma non hanno Fonti, Contatti o Attività. Un collegamento multimediale non è una destinazione di allegati.

## Media

Le foto sono normali file nella cartella `media/` accanto al progetto. Aggiungile da una persona, famiglia, fonte, luogo, archivio, opera, attività o indirizzo; la sezione **Correlato a** della scheda media gestisce i record a cui è collegato questo media. Ogni scheda media contiene esattamente un file. Fai clic su un’anteprima per aprire la scheda media, dove puoi modificare il titolo e la data. Usa la stella nella sezione Media di un destinatario per scegliere la sua foto principale.

Un record media può essere collegato a più destinatari o a nessuno. **Scollega da questo record** rimuove un collegamento ed è disponibile per ogni collegamento, incluso l’ultimo; il media resta nella libreria. **Elimina media** rimuove il record e la copia del file. L’eliminazione di un record di destinazione rimuove solo i suoi collegamenti, quindi un record media può restare senza collegamenti. Un media importato da un `OBJE` GEDCOM con più file diventa una scheda per ogni file; i formati alternativi `TRAN` non vengono importati.

## Ordinamento

I partner e i figli di una famiglia sono mostrati in un ordine derivato: i partner per sesso, data di nascita, nome e id; i figli per data di nascita (battesimo come fallback), nome e id. I nomi seguono il loro ordine canonico. L’ordine non viene memorizzato e non può essere trascinato; può cambiare quando cambiano nomi, date o sessi.
