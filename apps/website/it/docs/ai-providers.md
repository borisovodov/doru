---
source-hash: 49dce4f19334
---

# Provider e modelli IA

Il provider IA si configura in **Impostazioni → Provider IA** (icona a
ingranaggio nella barra delle attività o `⌘,` / `Ctrl+,`). Dóru supporta cinque
provider: **Dóru AI**, **Ollama**, **LM Studio**, **Personalizzato
(compatibile con OpenAI)** e **Agente ACP**. Ogni provider mantiene la propria
configurazione salvata (modello, URL di base, ragionamento, chiave o comando
ACP), così cambiando provider si ripristina l'impostazione precedente. Compare
un suggerimento quando il provider attivo non è ancora configurato.

## Dóru AI

**Dóru AI** è il provider predefinito su un'installazione nuova. Gira
interamente sul tuo computer, senza account e senza connessione internet dopo
che il modello è stato scaricato.

- Il modello è Qwen3.5-9B (Q4_K_M GGUF, circa 6 GB, Apache-2.0 — vedi la
  [scheda del modello](https://huggingface.co/Qwen/Qwen3.5-9B)). È archiviato
  nella cartella dei dati dell'app, sotto `models/`.
- Dóru AI richiede almeno 16 GB di RAM. Su una macchina con meno, il pulsante
  **Scarica** è disabilitato e un suggerimento spiega il motivo.
- Premi **Scarica** una volta per ottenere il modello. Il download mostra
  l'avanzamento e può essere annullato; riprende da dove si era interrotto
  quando lo riavvii. Il file completato viene verificato rispetto a dimensione
  e hash SHA-256 fissati.
- Quando il modello è installato, la sezione offre **Rimuovi modello**; quando
  è disponibile un modello aggiornato, offre **Aggiorna**.
- Dóru esegue un motore locale integrato in ascolto solo su `127.0.0.1` e
  disattiva la modalità di ragionamento del modello. Il modello viene ricaricato
  al primo utilizzo.

## Ollama e LM Studio

Questi provider comunicano con un server locale che avvii tu. Non serve una
chiave API.

| Provider  | URL di base predefinito         |
| --------- | -------------------------------- |
| Ollama    | `http://localhost:11434/v1`      |
| LM Studio | `http://localhost:1234/v1`       |

Apri prima il server, poi scegli il provider. L'elenco dei modelli viene
recuperato dal provider; premi **Recupera i modelli dal provider** se non è
ancora stato caricato. Scegli un **Modello** dal menu a discesa. Se un modello
salvato non è più nell'elenco recuperato, viene sostituito dal primo modello
disponibile; un recupero fallito mantiene il modello salvato.

## Personalizzato (compatibile con OpenAI)

Per qualsiasi endpoint compatibile con OpenAI:

1. Inserisci il suo **URL di base**.
2. Facoltativamente incolla una **Chiave API** e premi **Salva chiave**. Una
   chiave salvata è mostrata come **Salvato su questo computer**; **Elimina
   chiave** la rimuove.
3. Premi **Recupera i modelli dal provider** e scegli un **Modello**.
4. Quando è scelto un modello, imposta **Ragionamento** se il modello lo
   supporta e usa **Verifica connessione** per controllare l'endpoint.

## Agente ACP

Un **agente ACP** parla l'Agent Client Protocol. Scegli il provider, inserisci
il **Comando dell'agente** e facoltativamente gli **Argomenti** (separati da
spazi; vengono divisi agli spazi, quindi modifica `settings.json` direttamente
se un argomento contiene spazi). Per ACP non ci sono modello, URL di base,
chiave API, ragionamento o verifica di connessione.

Dóru avvia l'agente con la cartella del progetto come directory di lavoro e gli
passa l'albero tramite il server MCP di Dóru. Le richieste di autorizzazione
dell'agente vengono consentite automaticamente. **Ferma** termina il processo
dell'agente. Errori come un comando mancante, un timeout dell'handshake o una
connessione chiusa sono mostrati nella chat; controlla comando e argomenti nelle
Impostazioni. Le modifiche ACP vengono eseguite in un processo ausiliario
separato e non possono essere annullate dalla finestra desktop.

## Modelli, ragionamento e chiavi

- **Ragionamento** compare dopo aver scelto un modello. Le opzioni sono
  Predefinito, Nessuno, Minimo, Basso, Medio, Alto, Molto alto e Massimo; si
  applicano solo i livelli supportati dal modello e un livello salvato non
  supportato ricade sul valore predefinito del provider. ACP non ha controllo
  del ragionamento.
- **Verifica connessione** invia una piccola richiesta al provider e mostra
  **Connesso** o l'errore.
- Le chiavi API non compaiono mai in `settings.json`. Sono archiviate in
  `secrets.json` nella cartella dei dati dell'app con modalità `0600` come JSON
  semplice (non cifrato, non nel portachiavi del sistema), indicizzate per id
  del provider. Eliminare l'ultima chiave rimuove il file. La chiave non viene
  mai mostrata di nuovo dopo il salvataggio.
- Il formato del file sottostante e tutti i campi sono documentati in
  [File di configurazione](configuration.md).
