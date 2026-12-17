---
source-hash: b3c8ed481af5
---

# Media

Un record media è un file immagine (o un link esterno a un'immagine), il suo
titolo e la sua data storica, e i record a cui è collegato. La vista **Media**
elenca l'intera libreria; fai clic su un record media per aprire la sua scheda.

## Aggiunta di media

**Aggiungi media** apre un menu con due scelte:

- **Dal computer…** apre un selettore di file a selezione multipla per immagini
  JPEG e AVIF. Le immagini JPEG vengono convertite in AVIF; i file AVIF vengono
  mantenuti così come sono. Ogni file è archiviato sotto `media/` accanto al file
  `.doru`. I file sono nominati in base al loro contenuto, quindi aggiungere due
  volte la stessa immagine condivide un solo file. I file non supportati vengono
  saltati e l'app rifiuta file oltre 100 MB, immagini oltre 100 megapixel e file
  AVIF animati.
- **Da un link** chiede un link `http(s)` diretto a un'immagine JPEG o AVIF.
  Dóru scarica l'immagine e la archivia come copia AVIF locale; il link di
  origine non viene mantenuto sul record. Se il link fallisce il download o non
  è un'immagine supportata, viene mostrato un errore e non viene aggiunto nulla.

I media possono anche essere aggiunti direttamente dalla sezione **Media** di
un record con il suo controllo **Aggiungi media**.

## Record media

La scheda media mostra l'anteprima, i campi **Titolo** e **Data** e il
selettore **Correlato a**. Un record media può essere collegato a una o più
persone, famiglie, eventi, fonti, luoghi o attività. **Note**, **Citazioni delle
fonti** e **Attività** collegano record al media stesso. I media non hanno una
sezione contatti.

**Elimina media** chiede conferma e rimuove il record e, quando nessun altro
record lo referenzia, la sua copia locale del file. Eliminare la copia del file
non può essere annullato, anche se annullare ripristina il record nel database.
Un riferimento media esterno senza file locale (ad esempio un download remoto
fallito da un file GEDCOM importato) mostra un'immagine segnaposto.

## Foto principale e collegamenti

Nella sezione **Media** di un record, le tessere mostrano le immagini collegate:

- La stella **Imposta come foto principale** sceglie la foto principale del
  record, che viene poi mostrata sulla scheda o nell'intestazione. La prima
  immagine locale collegata visibile viene usata quando non è impostato un
  collegamento principale.
- **Apri media** apre la scheda media.
- **Scollega da questo record** rimuove solo questo collegamento, compreso
  l'ultimo; il record media resta nella libreria.
- **Elimina media** rimuove il record media e la sua copia del file non
  referenziata.
- **Collega un media esistente** collega un record media esistente a questo
  record.

Eliminare un record di destinazione rimuove solo i suoi collegamenti, quindi i
media possono restare senza collegamenti e sono comunque elencati nella vista
Media. In un file GEDCOM importato, un record `OBJE` con più file diventa una
scheda media per file; i formati alternativi `TRAN` non vengono importati.
