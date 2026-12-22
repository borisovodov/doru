---
source-hash: 5842427b76e7
---

# Tela dell'albero genealogico

L'albero si apre come una tela interattiva nella scheda **Albero genealogico**.
La barra delle attività a sinistra contiene gli elenchi dei record; la tela
mostra i parenti della persona in focus attorno a lei.

## Muoversi sulla tela

- **Panoramica** trascinando lo sfondo, oppure scorri con la rotellina o il
  gesto a due dita del trackpad. **Zoom** con `Ctrl`+scorrimento
  (`Cmd`+scorrimento su macOS) o con un gesto di pizzicamento. I tre pulsanti
  nell'angolo in basso a sinistra riducono, ingrandiscono e **Adatta allo
  schermo**.
- **Rifocalizza** una persona facendo doppio clic sulla sua scheda o con
  l'azione **Metti a fuoco la persona** nella barra degli strumenti della scheda
  o nell'intestazione dell'editor persona. La vista **Persone** apre solo la
  scheda dell'editor persona.
- **Indietro** e **Avanti** nella barra del titolo tornano alle schede e alle
  posizioni precedenti dell'albero.

## Cosa mostra il diagramma

- **Antenati e discendenti** sono mostrati insieme: quattro generazioni sopra il
  focus e quattro sotto.
- **Fratelli, sorelle e coniugi** di ogni persona diretta compaiono accanto alla
  sua scheda, a un livello di profondità. Quando ci sono altri parenti fuori
  dallo schema, una breve freccia sul bordo della scheda ne indica la direzione:
  in alto per i genitori nascosti, in basso per i figli nascosti e di lato per
  fratelli, sorelle o coniugi nascosti. La freccia è solo un indizio e non apre
  nulla.
- Una persona con più unioni o più famiglie di origine compare con linee di
  famiglia separate; ogni unione e ogni famiglia di origine è disegnata
  esplicitamente.
- Facendo clic su una parte vuota della tela si cancella la selezione. Le
  schede sono disposte automaticamente e non possono essere trascinate; non
  esiste un'impostazione di compressione/espansione.

## Schede

Ogni scheda mostra la foto principale della persona (o un avatar con le iniziali
quando non c'è una foto), il suo nome, gli anni di vita (con `†` quando la persona
è deceduta) e piccoli badge che contano note, fonti citate e media. Il bordo
sinistro segna la linea del padre in blu e della madre in rosa. La cornice
d'accento segna la scheda selezionata e la persona in focus.

## Aggiunta di parenti

Seleziona una scheda per rivelare la sua barra degli strumenti:

- **Aggiungi parente** apre un menu con **Figlio**, **Coniuge**, **Genitore** e
  **Fratello**. Accanto alla persona appare una nuova scheda di bozza; digita il
  nome e il cognome, scegli Femminile o Maschile se vuoi e conferma con il segno
  di spunta. La croce scarta la bozza. **Coniuge** crea sempre una nuova famiglia.
  Quando più famiglie si adattano a un figlio, genitore o fratello/sorella, il
  menu mostra un sottomenu con la famiglia concreta, più un'opzione di nuova
  famiglia dove si applica.
- **Modifica** apre l'editor completo della persona come scheda.
- **Metti a fuoco la persona** porta questa persona al centro del grafico. La
  stessa azione è nell'intestazione dell'editor persona, dove passa anche alla
  scheda **Albero genealogico**.
- L'eliminazione di una persona si fa nell'editor della persona, non dalla tela.

Un albero nuovo (vuoto) mostra una scheda di bozza etichettata **Aggiungi la
prima persona**. Fai clic (o premi `Enter` o `Spazio`) per aprire lo stesso
piccolo modulo; salvarlo crea la prima persona.

Se un salvataggio fallisce, la tela mostra un avviso in basso a destra. Quando una
modifica è stata salvata ma la vista non ha potuto aggiornarsi, l'avviso offre
**Riprova**.

## Linee di famiglia

Fai clic su una linea di famiglia per selezionarla. La sua barra degli strumenti
offre **Aggiungi alla famiglia** e **Modifica famiglia**:

- **Aggiungi alla famiglia** aggiunge un figlio quando la famiglia ha almeno un
  partner, e aggiunge il coniuge mancante quando la famiglia ha un partner e
  almeno un figlio.
- **Modifica famiglia** apre la scheda dell'editor della famiglia. Una famiglia
  senza partner mostra solo **Modifica famiglia**.

Vedi [Famiglie](families.md) per l'editor della famiglia.

## Tastiera

Le schede sono raggiungibili con la tastiera. `Enter` o `Spazio` seleziona una
scheda in focus, `Escape` cancella la selezione e il doppio clic rifocalizza una
scheda con il puntatore. Le linee di famiglia sono pulsanti focalizzabili con la
propria attivazione `Enter`/`Spazio`. In una scheda di bozza, `Enter` o `Spazio`
avvia la modifica e `Escape` la annulla. Elimina e Backspace non sono associati
sulla tela.
