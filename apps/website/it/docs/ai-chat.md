---
source-hash: 936ca61bd37b
---

# Chat IA

La chat IA integrata, **Chat con l'agente**, consente a un assistente di leggere
e modificare il tuo albero tramite strumenti integrati. Funziona con qualsiasi
provider IA configurato; vedi
[Provider e modelli IA](ai-providers.md).

## Apertura del pannello della chat

Il pannello **Chat con l'agente** si trova sul lato destro della finestra.
Mostralo o nascondilo con il pulsante nella barra del titolo, **Visualizza →
Mostra/nascondi chat con l'agente**, oppure con `⌘⌥B` (`Ctrl+Alt+B` su Linux e
Windows). Trascina il suo divisorio sinistro per ridimensionarlo. Il pannello è
a livello di finestra: resta lo stesso quando cambi scheda. È aperto per
impostazione predefinita e il suo stato non viene ricordato tra un avvio e
l'altro.

Se nessun provider di IA è ancora configurato e Dóru AI è selezionato, il pannello offre **Scarica Dóru AI** per il modello locale e, sotto, **Apri impostazioni**. Durante il download mostrano al suo posto avanzamento e annullamento; dopo l'annullamento tornano entrambe le scelte. A modello installato, si apre la chat. Se è selezionato un altro provider non ancora configurato, il pannello mostra solo **Apri impostazioni**.

## Sessioni di chat

L'intestazione del pannello gestisce le conversazioni salvate per progetto:

- Il selettore **Sessione chat** elenca le sessioni salvate; **Nuova chat** ne
  crea una e **Elimina chat** rimuove immediatamente la sessione attiva senza
  conferma. Questi controlli sono disabilitati mentre una risposta è in corso.
- Una nuova sessione si chiama **Chat senza titolo**. Dopo il primo messaggio
  prende il titolo dal primo messaggio dell'utente, tagliato a un massimo di 60
  caratteri. Non esiste un'azione di rinomina.
- Le sessioni sono archiviate nella cartella dei dati dell'app, non dentro il
  file `.doru`; vedi [File di configurazione](configuration.md). Un'importazione
  GEDCOM non ancora salvata usa una chiave di progetto temporanea, quindi le sue
  sessioni restano separate dopo il salvataggio.

## Messaggi e risposte

- Digita nella casella del messaggio e premi `Enter` per inviare; `Shift+Enter`
  inserisce un a capo.
- Mentre una risposta è in streaming, il pulsante **Invia** diventa **Ferma** e
  compare un indicatore di elaborazione. **Ferma** annulla l'esecuzione, rimuove
  lo scambio in corso e rimette il tuo testo nella casella di input per
  modificarlo. Uno scambio annullato non viene salvato. Le modifiche agli
  strumenti già eseguite restano applicate: con Dóru AI, Ollama, LM Studio o un
  provider personalizzato compatibile con OpenAI possono essere annullate nella
  finestra, mentre le modifiche di un agente ACP non possono essere annullate
  dalla finestra.
- Le risposte renderizzano il Markdown (titoli, elenchi, tabelle, elenchi di
  attività, blocchi di codice). L'HTML non elaborato non viene renderizzato e
  le immagini non vengono caricate. I link si aprono nel browser e sono
  consentiti solo i link `http:`/`https:`.
- L'attività degli strumenti appare sotto la risposta come passaggi
  **Strumento: nome** con un risultato abbreviato (circa 400 caratteri) o un
  messaggio di errore.
- Ogni risposta con testo o errore ha un pulsante **Copia risposta** che copia
  il suo Markdown non elaborato negli appunti.
- In ogni finestra viene eseguita una risposta alla volta. Gli errori sono
  mostrati nella risposta come avviso e salvati nella trascrizione della
  sessione.

## Cosa può modificare l'agente

La chat e i client MCP esterni condividono un unico set di strumenti:

- `query_persons`, `get_person`, `get_stats` leggono persone e famiglie.
- `add_person` e `update_person` aggiungono una persona o modificano sesso e
  nomi.
- `add_relative` crea o collega un figlio, un coniuge, un genitore o un
  fratello/sorella.
- `get_family` e `update_family` leggono una famiglia e rimuovono partner o
  figli o cambiano i tipi di relazione dei figli.
- `add_fact`, `update_fact` e `delete_fact` aggiungono, modificano ed eliminano
  fatti ed eventi su una persona o una famiglia.

Gli strumenti coprono solo persone, nomi, famiglie, fatti e i luoghi collegati ai fatti. Non possono
modificare fonti, note, citazioni, media, indirizzi, archivi o attività.
L'agente non vede automaticamente la scheda aperta o la persona in focus;
cerca le informazioni con i suoi strumenti. Gli argomenti degli strumenti
vengono controllati prima dell'esecuzione, ma non ci sono richieste di conferma
o autorizzazione: le modifiche avvengono immediatamente.

## Annulla e cronologia

Le modifiche fatte dalla chat integrata con Dóru AI, Ollama, LM Studio o un
provider personalizzato compatibile con OpenAI entrano nella cronologia della
finestra e possono essere annullate con **Annulla**. Le modifiche fatte tramite
un **agente ACP** vengono eseguite in un processo ausiliario separato e non
possono essere annullate dalla finestra; vedi
[Server MCP e agenti esterni](mcp.md). La cronologia di annullamento è in
memoria e si perde quando il progetto viene chiuso o l'app riavviata. La
trascrizione della chat è l'unica registrazione di ciò che ha fatto l'agente —
non esiste un registro di controllo separato.

## Esempi di prompt

- *«Trova tutti i nati prima del 1850.»*
- *«Aggiungi un figlio di nome Alexey a Ivan Petrov, nato intorno al 1923.»*
- *«Rimuovi il nome aggiuntivo Anya da Anna Kovaleva.»*
- *«Segna Pyotr Petrov come figlio adottivo nella famiglia di Ivan Petrov.»*
