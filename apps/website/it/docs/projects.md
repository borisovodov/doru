---
source-hash: 6e3a6d3766eb
---

# Progetti, finestre e link

## Il file di progetto

Un progetto è un singolo file `.doru`: un database SQLite. Le foto e le
scansioni sono file ordinari in una cartella `media/` accanto ad esso, creata su
richiesta. Il nome del file è il nome del progetto; spostare o rinominare il file
sposta o rinomina il progetto. C'è un solo albero per file di progetto.

**Crea nuovo progetto…** chiede una posizione e un nome (predefinito `Albero genealogico.doru`) e crea lì un nuovo progetto vuoto. I file esistenti non vengono mai sostituiti: se il nome scelto è già in uso, Dóru chiede un altro nome e lascia intatto il file esistente. **Apri progetto…** apre un file `.doru` esistente. Aprire un progetto già aperto in una finestra mette a fuoco quella finestra invece di aprirne una seconda copia. La creazione e il salvataggio di un progetto richiedono un file system che supporti i collegamenti fisici, come un’unità locale NTFS, APFS o ext4; in caso contrario Dóru chiede di scegliere un’altra cartella.

La pagina iniziale elenca fino a dieci progetti recenti, dal più recente al più
vecchio. Rimuovi una voce con il suo pulsante **Rimuovi dai recenti**.

## Salvataggio

Non c'è un pulsante Salva per un progetto già salvato, perché ogni modifica
viene salvata mentre lavori:

- Aggiungere, modificare ed eliminare record e allegati viene applicato
  immediatamente.
- Gli editor esistenti salvano quando un campo perde il focus. Lasciare la
  scheda o chiudere la finestra esegue prima il flush delle modifiche in
  sospeso; se un salvataggio fallisce, la scheda o la finestra resta aperta e
  puoi riprovare.
- Le nuove persone, fonti, luoghi, archivi e attività non vengono scritti fino
  a quando premi **Crea**. Un nuovo record privo di un valore obbligatorio viene
  mostrato con un errore e viene scartato se lo chiudi senza correggerlo.
- Molte azioni possono essere annullate con **Annulla**; vedi
  [Scorciatoie da tastiera](shortcuts.md).

**Salva** (`⌘S`, `Ctrl+S` o il pulsante nella barra del titolo) serve solo per un progetto iniziato aprendo un file GEDCOM. Quel progetto vive in una posizione temporanea con un segno `•` nel titolo finché non lo salvi: la finestra di salvataggio chiede una nuova posizione `.doru`, sposta lì il progetto e i suoi media e da quel momento il progetto si salva automaticamente come qualsiasi altro. I file esistenti non vengono sostituiti; scegli un altro nome se la posizione è già occupata.

## Finestre

Ogni progetto si apre nella propria finestra. **Nuova finestra** (`⌘⇧N`,
`Ctrl+Shift+N`) apre un'altra pagina iniziale senza chiudere il progetto
corrente. Chiudere l'ultima finestra di progetto su macOS lascia l'app in
esecuzione; aprendo di nuovo Dóru viene mostrata la pagina iniziale.

Le finestre dei progetti aperte vengono ripristinate al lancio successivo.
L'elenco apre solo le finestre dei progetti — la disposizione delle schede non
viene ripristinata. Su macOS, Dóru rigenera l'accesso ai file di progetto recenti
tramite bookmark con ambito di sicurezza, così i progetti recenti si riaprono in
modo affidabile anche nelle build sandbox.

## File e link

- **Associazioni di file.** Aprire un file `.doru` dal gestore di file avvia
  Dóru (o mette a fuoco la finestra in esecuzione) e apre il progetto. I file
  `.ged` e `.gdz` si aprono allo stesso modo e avviano un'importazione (vedi
  sotto). Su Windows installato con Scoop, le associazioni di file sono
  facoltative: importa una volta il file `install-associations.reg` dalla
  cartella dell'app di Scoop per registrarle.
- **Link `doru://`.** L'app registra lo schema URL `doru://`, quindi un link
  `doru://open?path=…` apre il progetto — o importa un file `.ged`/`.gdz` — anche
  quando l'app non è ancora in esecuzione.

Per i link `doru://`:

- Il percorso deve essere un **percorso assoluto** e **codificato per URL**
  (`%20` per gli spazi e così via), ad esempio
  `doru://open?path=%2FUsers%2Fyou%2FFamily.doru`.
- Se l'app non è in esecuzione, il link la avvia e apre subito il progetto. Se
  l'app è già in esecuzione, il progetto si apre nell'istanza in esecuzione —
  non viene mai avviata una seconda istanza e una finestra di progetto già aperta
  riceve il focus.
- I link funzionano solo per i tipi di file che l'app apre direttamente: progetti
  `.doru` e file GEDCOM `.ged`/`.gdz`.

Su macOS, `open "doru://open?path=…"` invia il link dal terminale o da altre
app; su Linux, `xdg-open` fa lo stesso.

## Apertura di file GEDCOM

Dóru importa file GEDCOM 5.x e 7.0 (`.ged`) e archivi GEDZIP (`.gdz`) quando li
apri dal gestore di file, li passi sulla riga di comando o li apri tramite un
link `doru://`. L'importazione crea un nuovo progetto non ancora salvato
chiamato come il file importato; la sua finestra mostra il segno `•` e il
pulsante **Salva**. Salvalo come `.doru` come descritto sopra.

L'importazione è una mappatura nel modello di Dóru, non una copia bit per bit: i
campi e i dati dei produttori che Dóru non modella vengono saltati. I media in un
archivio GEDZIP, i file locali accanto al file `.ged` (nella stessa cartella) e
gli URL `http(s)` semplici vengono copiati o scaricati nella cartella `media/`
del progetto quando sono immagini JPEG o AVIF. I file non supportati vengono
registrati e saltati; un download remoto fallito resta come riferimento media
esterno con un'immagine segnaposto.
