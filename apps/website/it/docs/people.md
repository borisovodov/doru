---
source-hash: 6bae50ca25cd
---

# Persone

La vista **Persone** elenca le persone nell'albero con il loro avatar, nome e
durata della vita; sugli alberi molto grandi mostra le prime 500 e una nota con
il conteggio totale. Fai clic su una persona per aprire la sua scheda
dell'editor e metterla a fuoco sulla tela. **Aggiungi persona** apre una nuova scheda persona
vuota; il pulsante **Modifica** della tela e i link da altri record aprono lo
stesso editor.

## Intestazione della persona

L'intestazione mostra la foto principale (o le iniziali), il nome visualizzato,
la durata della vita e `†` per una persona deceduta, e badge che contano note,
fonti citate e media. Una nuova persona inizia con i pulsanti **Crea** e
**Indietro**; una persona esistente salva le modifiche mentre lavori e non ha un
pulsante Salva.

## Nomi

La sezione **Nomi** elenca ogni nome della persona. Ogni nome ha campi per
Titolo (prefisso), Nome, Secondo nome, Patronimico, Prefisso del cognome,
Cognome, Suffisso e Soprannome. Il nome predefinito senza tipo è sempre presente
e non può essere rimosso. **Aggiungi nome** apre un menu con Nome di nascita,
Nome da nubile, Nome coniugale, Nome all'immigrazione, Conosciuto anche come,
Nome professionale e Nome religioso. Il tipo viene scelto quando si aggiunge il
nome e non può essere cambiato sul posto; gli altri nomi possono essere rimossi
con il loro pulsante di rimozione.

## Sesso

Il campo **Sesso** offre Femminile, Maschile, Sconosciuto e Intersessuale. Il
modulo di bozza rapido sulla tela offre Femminile e Maschile; lasciandoli
entrambi non selezionati il sesso resta Sconosciuto.

## Eventi e fatti

Le sezioni **Eventi** e **Fatti** elencano gli eventi della persona (come
Nascita o Morte) e gli attributi (come Professione o Residenza). **Aggiungi
evento** e **Aggiungi fatto** aprono un menu dei tipi consentiti; scegliere un
tipo crea la riga e apre un editor rapido in linea per la sua data e
descrizione o valore. Ogni riga ha un'azione **Apri in una scheda**, badge degli
allegati e un pulsante di rimozione. Vedi
[Eventi, fatti e date](events-dates.md) per l'editor completo del fatto.

## Fonti e citazioni

La sezione **Citazioni delle fonti** elenca le fonti citate sulla persona.
Aggiungi una citazione scegliendo una fonte esistente o creando una nuova fonte
con titolo e autore, poi compila Pagina, Affidabilità e Testo della citazione.
Ogni citazione può essere modificata in linea o scollegata. Vedi
[Fonti, citazioni e archivi](sources.md).

## Media

La sezione **Media** è una griglia di foto collegate alla persona. La stella
sceglie la foto principale e l'azione di apertura della tessera apre la scheda
media. Usa **Aggiungi media** per aggiungere un file o un link, oppure **Collega
un media esistente** per riutilizzare un record media. **Scollega da questo
record** mantiene il media nella libreria; **Elimina media** rimuove il record e
la sua copia del file non referenziata dopo una conferma. Vedi
[Media](media.md).

## Note

Ogni record ha le proprie **Note**: digita nella casella e premi **Aggiungi
nota**; modifica o elimina una nota con i suoi pulsanti. Le note sono testo
semplice e appartengono a un solo record — le note condivise di un file GEDCOM
importato vengono copiate per ogni record che le referenziava.

## Contatti

La sezione **Contatti** archivia i dettagli di contatto per la persona. Scegli
un tipo — E-mail, Telefono, Fax, Sito web, Skype o Jabber — inserisci un valore
e premi **Aggiungi contatto**. Ogni contatto può essere modificato o eliminato.
I contatti esistono anche su fatti e archivi.

## Attività

La sezione **Attività** elenca le attività collegate alla persona. Aggiungi
un'attività digitando nella casella e premendo **Aggiungi attività**, oppure
riutilizzane una con **Allega un'attività esistente**. Ogni riga apre
l'attività, rimuove solo il suo collegamento o elimina l'attività. Vedi
[Attività](tasks.md).

## Eliminazione di una persona

Il pulsante **Elimina** in fondo all'editor rimuove la persona insieme ai suoi
collegamenti familiari e agli allegati come un unico passaggio annullabile.

## Salvato e non salvato

Non c'è un pulsante Salva. I campi vengono salvati quando perdono il focus; un
errore mostra un avviso con **Riprova**. Una nuova persona viene scritta solo
quando premi **Crea**. Chiudere una scheda esegue prima il flush delle modifiche
in sospeso.
