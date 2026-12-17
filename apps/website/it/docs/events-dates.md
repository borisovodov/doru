---
source-hash: fafc70f33317
---

# Eventi, fatti e date

Gli editor di persone e famiglie dividono i loro dati in **Eventi** (cose
accadute: Nascita, Morte, Matrimonio, …) e **Fatti** (attributi: Professione,
Residenza, Istruzione, …). La stessa distinzione vale nella scheda completa del
fatto.

## Eventi e fatti

| Record  | Eventi                                                                                                                                                                                                                         | Fatti                                                                                                              |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Persona | Adozione, Battesimo, Bar/Bat Mitzvah, Nascita, Benedizione, Sepoltura, Censimento, Battesimo infantile, Battesimo adulto, Cresima, Cremazione, Morte, Emigrazione, Prima comunione, Diploma, Immigrazione, Naturalizzazione, Ordinazione, Omologazione del testamento, Pensionamento, Testamento | Casta, Descrizione fisica, Istruzione, Nazionalità, Numero di figli, Numero di matrimoni, Professione, Proprietà, Religione, Residenza, Numero di previdenza sociale, Titolo |
| Famiglia | Annullamento del matrimonio, Censimento, Divorzio, Richiesta di divorzio, Fidanzamento, Pubblicazioni di matrimonio, Contratto di matrimonio, Autorizzazione al matrimonio, Matrimonio, Convenzione matrimoniale | Numero di figli, Residenza |

I menu **Aggiungi evento** e **Aggiungi fatto** mostrano solo i tipi consentiti
per quel record. Scegliere un tipo crea subito la riga e apre un editor rapido
in linea con la data e la descrizione (eventi) o il valore (fatti). La riga ha
badge degli allegati, **Apri in una scheda** e un pulsante di rimozione. La
scheda completa del fatto è dove imposti luogo, indirizzo, causa, ente,
religione, dettagli di adozione e allegati.

## La scheda completa del fatto

- Il tipo è mostrato come etichetta e non può essere cambiato dopo la
  creazione.
- **Non avvenuto** nega un'affermazione di evento (ad esempio `NO DEAT`). È
  offerto per i tipi di evento.
- **Valore** contiene la descrizione o il valore dell'attributo.
- **Famiglia correlata** collega un evento di Adozione, Nascita o Battesimo a
  una famiglia. Un evento di Adozione ha anche **Adottato da** (Padre, Madre,
  Entrambi) e **Frase di adozione**.
- **Data** usa l'editor di date descritto sotto.
- **Luogo** mostra il luogo collegato e può aprirlo, scollegarlo, creare un
  nuovo luogo per nome o collegare un luogo esistente.
- **Causa**, **Ente** e **Religione** sono dettagli di testo libero.
- **Indirizzo** è l'indirizzo privato del fatto (vedi
  [Luoghi, indirizzi e contatti](places.md)).
- **Note**, **Citazioni delle fonti**, **Media**, **Contatti** e **Attività**
  sono le sezioni degli allegati del fatto.
- **Elimina** rimuove il fatto.

## Date

Ogni data usa un solo editor: un campo di testo, un menu **Tipo di data** e un
controllo del calendario. Il menu del tipo offre Esatta, Circa, Prima, Dopo,
Tra, Da…a, Stimata e Calcolata. Tra e Da…a mostrano i campi iniziale e finale.
Il controllo del calendario offre i calendari gregoriano, giuliano,
rivoluzionario francese ed ebraico più qualsiasi calendario personalizzato
importato da un file GEDCOM; una data ha un solo calendario per tutto il suo
valore, compresi entrambi gli estremi di un intervallo.

- Il campo di testo accetta date numeriche strutturate: un anno, anno e mese,
  l'ordine giorno/mese/anno regionale del sistema operativo o date ISO. Le date
  fuori dal calendario gregoriano usano i codici dei mesi del calendario.
  Qualsiasi altra cosa viene rifiutata con un suggerimento **Data non valida** e
  il valore precedente viene mantenuto.
- Un popover del calendario è disponibile per le date gregoriane; ha la
  navigazione per mese e anno, **Oggi** e **Cancella**. Il campo di testo di una
  data non gregoriana viene cancellato modificandone il testo.
- Frasi di testo libero, orari del giorno, anni doppi e date a.C. non vengono
  archiviati.
- Una data senza valore e senza tipo selezionato non viene salvata; cancellare
  tutte le parti rimuove la data.

## Indirizzo

Un fatto ha al massimo un indirizzo privato: un campo **Indirizzo** multiriga
più Città, Stato / regione, Codice postale e Paese. Cancellare tutti i campi
dell'indirizzo e salvare rimuove l'indirizzo. Non esiste un elenco o una scheda
di indirizzi separata; l'indirizzo di una persona è un fatto di residenza.
