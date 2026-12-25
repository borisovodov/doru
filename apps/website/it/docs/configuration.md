---
source-hash: 58829220a2c5
---

# File di configurazione

## Cartella dei dati

Dóru archivia i propri file globali nella cartella dei dati dell'app:

| Piattaforma            | Percorso                                                      |
| ---------------------- | ------------------------------------------------------------- |
| macOS                  | `~/Library/Application Support/Doru`                          |
| Linux                  | `~/.config/Doru`                                              |
| Windows                | `%APPDATA%\Doru`                                              |
| Linux (Flatpak)        | `~/.var/app/org.doru.doru/config/Doru`                        |

Imposta `DORU_USER_DATA` per usare una cartella dei dati diversa. È utile per profili isolati e test.

La cartella contiene `settings.json`, `secrets.json`, `themes/`, `models/`,
`sessions/`, `recent.json`, `session.json` e i log. Vedi
[Dati, privacy e backup](data-backups.md) per cosa contiene ciascuno e cosa
copiare.

## settings.json

`settings.json` viene creato al primo avvio con solo un riferimento a `$schema`.
I valori predefiniti vivono nell'app; il file registra solo le sostituzioni
esplicite, così i nuovi valori predefiniti arrivano con gli aggiornamenti
dell'app. Le modifiche fatte nelle Impostazioni vengono scritte qui e quelle
fatte a mano vengono rilevate in tempo reale mentre l'app è in esecuzione.

Il file è JSONC — commenti e virgole finali sono consentiti — e lo schema
pubblicato su `https://doru.family/settings.json` fornisce il completamento
automatico negli editor che supportano JSON Schema. Il file viene validato in
modo rigoroso: se non viene analizzato o contiene una chiave sconosciuta, viene
sostituito con il modello vuoto e un avviso viene scritto nel log.

| Campo                          | Tipo     | Significato                                                                                      |
| ------------------------------ | -------- | ------------------------------------------------------------------------------------------------ |
| `$schema`                      | string   | Riferimento allo schema pubblicato.                                                              |
| `theme`                        | string   | Id del tema (il nome del file senza `.json`). Predefinito `doru`.                                |
| `ai.provider`                  | string   | Id del provider attivo: `doru`, `ollama`, `lmstudio`, `custom` o `acp`. Predefinito `doru`; gli id sconosciuti ricadono su `doru`. |
| `ai.providers.<id>.baseUrl`    | string   | URL di base dell'API per quel provider. Omettilo per usare il valore predefinito; ignorato per `acp`. |
| `ai.providers.<id>.model`      | string   | Nome del modello per quel provider. Omettilo per usare il valore predefinito; ignorato per `acp`. |
| `ai.providers.<id>.reasoning`  | string   | Livello di ragionamento: `none`, `minimal`, `low`, `medium`, `high`, `xhigh` o `max`. Omettilo per il valore predefinito del provider; ignorato per `acp`. |
| `ai.providers.<id>.command`    | string   | Solo per `acp`: il binario dell'agente da avviare.                                               |
| `ai.providers.<id>.args`       | string[] | Solo per `acp`: argomenti per il comando dell'agente.                                            |

Ogni provider mantiene la propria voce sotto `ai.providers`; viene usata solo la
voce del provider attivo e le altre vengono ripristinate quando torni a quel
provider. Non scrivere stringhe vuote per `baseUrl` o `model` — ometti la chiave
per ricadere sul valore predefinito; un valore vuoto esplicito viene mantenuto
e lascia il provider non configurato.

Esempio:

```jsonc
{
  "$schema": "https://doru.family/settings.json",
  "theme": "doru",
  "ai": {
    "provider": "doru",
    "providers": {
      "ollama": { "model": "llama3.2" },
      "custom": { "baseUrl": "https://example.com/v1", "model": "my-model", "reasoning": "medium" },
      "acp": { "command": "my-acp-agent", "args": ["--stdio"] }
    }
  }
}
```

## secrets.json

Le chiavi API sono archiviate separatamente in `secrets.json` nella cartella dei
dati con modalità `0600`:

```json
{ "apiKeys": { "custom": "sk-…" } }
```

Il file è JSON semplice e non è cifrato né archiviato nel portachiavi del
sistema. Le chiavi sono indicizzate per id del provider, non vengono mai scritte
in `settings.json` e non vengono mai più mostrate dall'app dopo il salvataggio.
Eliminare l'ultima chiave cancella il file.

## Log e ambiente

L'app aggiunge diagnostica a `doru.log` nella cartella dei dati. Il file ruota a
5 MB; il file precedente viene conservato come `doru.old.log`. La verbosità
predefinita è `warn` (le build di sviluppo registrano a `debug`); imposta
`DORU_LOG_LEVEL=trace|debug|info|warn|error` per sostituirla. Gli avvisi di
validazione dello schema per impostazioni e temi vengono registrati qui. **Apri
il file di log** nelle Impostazioni crea il file su richiesta se non è ancora
stato registrato nulla.

Al livello predefinito, gli errori di strumenti esterni (come un agente ACP che non si avvia o non risponde) includono nel log code limitate dell'output di diagnostica. `DORU_LOG_LEVEL=debug` registra inoltre l'intero flusso stderr degli agenti ACP riga per riga. Il server MCP gira come processo Node separato: i client che lo avviano ne leggono la diagnostica dall'errore standard, mentre l'helper avviato dalla chat tramite un agente ACP aggiunge anche i propri avvisi ed errori a `doru.log` (tramite `DORU_LOG_FILE`). Il log può contenere percorsi di file e output degli strumenti; controllalo prima di condividerlo.
