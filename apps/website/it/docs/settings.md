---
source-hash: 8b74e0c82d63
---

# Impostazioni

Apri **Impostazioni** con l'icona a ingranaggio in fondo alla barra delle
attività o con `⌘,` (`Ctrl+,` su Linux e Windows). Si apre come scheda con
quattro sezioni in un'unica pagina scorrevole.

## Provider IA

Scegli il **Provider** attivo e configuralo. I provider disponibili sono Dóru
AI, Ollama, LM Studio, Personalizzato (compatibile con OpenAI) e Agente ACP. La
sezione cambia con il provider selezionato — ad esempio Dóru AI mostra i
controlli di download del modello, i provider locali mostrano l'endpoint, la
chiave, l'elenco dei modelli, il ragionamento e la verifica di connessione, e
ACP mostra comando e argomenti. Vedi [Provider e modelli IA](ai-providers.md)
per il flusso di configurazione di ciascun provider.

## Tema

Il menu a discesa **Tema** elenca i temi integrati e dell'utente. Sceglierne uno
lo applica immediatamente e lo scrive in `settings.json`; l'aspetto del sistema
operativo decide tra la palette scura e quella chiara. **Apri la cartella dei
temi** apre la cartella in cui vivono i file di tema dell'utente. Vedi
[Temi](themes.md).

## Diagnostica

**Apri il file di log** apre `doru.log` dalla cartella dei dati dell'app
(creandolo se non è ancora stato registrato nulla). Il log ruota a 5 MB in
`doru.old.log`. Vedi [File di configurazione](configuration.md) per i livelli di
log e le variabili d'ambiente.

## Informazioni

Mostra la versione dell'app e un pulsante **Avvisi di terze parti**, che apre
una scheda con le licenze dei pacchetti open source integrati.

## Altre impostazioni

Non c'è un'impostazione nell'app per lingua (l'interfaccia segue il sistema
operativo), aspetto scuro/chiaro (decide l'aspetto del sistema operativo) o
aggiornamenti (gli aggiornamenti arrivano dal gestore di pacchetti). Le
modifiche fatte nelle Impostazioni vengono scritte in `settings.json`; il file
può anche essere modificato a mano e viene rilevato in tempo reale. Vedi
[File di configurazione](configuration.md) per il riferimento completo.
