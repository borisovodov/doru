---
source-hash: ff90133e8c74
---

# Serwer MCP i zewnętrzni agenci

Dowolny klient MCP — Claude Desktop, OpenCode, Cursor, agenci programujący — może czytać i edytować twoje drzewo. Dóru dostarcza mały serwer MCP headless jako zwykły punkt wejścia Node; klient uruchamia go zainstalowanym plikiem wykonywalnym Dóru w trybie Node, więc nie trzeba instalować Node.js, otwierać okna ani uruchamiać Chromium.

## Uruchamianie serwera

Wskaż klientowi zainstalowany plik wykonywalny, dołączony punkt wejścia `mcp.js` oraz bezwzględną ścieżkę do projektu i ustaw `ELECTRON_RUN_AS_NODE=1`, aby plik wykonywalny działał jak Node, a nie uruchamiał aplikację pulpitu:

| Platforma | Plik wykonywalny | Wpis MCP |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru`                              | `/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js`        |
| Linux (AppImage)    | `~/Applications/Doru.AppImage`                                            | `~/.config/Doru/mcp/mcp.js`                                                 |
| Linux (Flatpak)     | `flatpak`                                                                 | `~/.var/app/org.doru.doru/config/Doru/mcp/mcp.js`                           |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe`                          | `%USERPROFILE%\scoop\apps\doru\current\resources\app.asar\out\main\mcp.js`  |

Ścieżka projektu musi już istnieć, chyba że chcesz utworzyć tam nowy pusty projekt. Używaj pełnych ścieżek, bo `doru` nie musi być w `PATH`. W AppImage i Flatpak otwórz Dóru raz po instalacji lub aktualizacji: uruchomienie pulpitu kopiuje bieżący samodzielny wpis MCP do katalogu danych użytkownika z tabeli.

Serwer jest **headless i bezstanowy**: bez okna, ikony w doku, profilu przeglądarki i sesji czatu. Otwiera plik `.doru` bezpośrednio, rozmawia przez JSON-RPC na stdio i kończy się po rozłączeniu klienta. Nigdy nie koliduje z działającym profilem GUI. Standardowe wyjście niesie protokół; logi idą na standardowe błędy. Jeśli klient nie może uruchomić serwera, wykonaj polecenie w terminalu:

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Doru.app/Contents/MacOS/Doru" \
  "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js" \
  "/Users/you/FamilyHistory/family.doru"
```

## Konfiguracja klienta

Dla klientów z klasycznym formatem `mcpServers` (Claude Desktop, Cursor, …) użyj pliku wykonywalnego i wpisu z tabeli:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": [
        "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js",
        "/Users/you/FamilyHistory/family.doru"
      ],
      "env": { "ELECTRON_RUN_AS_NODE": "1" }
    }
  }
}
```

W OpenCode dodaj serwer w `mcp.servers` i przekaż zmienną przez `environment`:

```json
{
  "mcp": {
    "servers": {
      "doru": {
        "type": "local",
        "command": [
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\doru.exe",
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\resources\\app.asar\\out\\main\\mcp.js",
          "D:\\FamilyHistory\\family.doru"
        ],
        "environment": { "ELECTRON_RUN_AS_NODE": "1" },
        "protocol": "legacy"
      }
    }
  }
}
```

W systemach Linux i Windows użyj odpowiedniego pliku wykonywalnego i wpisu z powyższej tabeli. W Linux Flatpak uruchom `flatpak run --env=ELECTRON_RUN_AS_NODE=1 org.doru.doru <entry> <project>`. Obsługiwany jest tylko transport stdio; serwer nie udostępnia zasobów ani promptów.

## Narzędzia

Serwer udostępnia te same narzędzia co czat w aplikacji:

| Narzędzie | Co robi |
| --- | --- |
| `query_persons` | Wyszukuje osoby po imieniu, płci, faktach i datach, ze stronicowaniem; zwraca zwięzłe podsumowania |
| `get_person` | Czyta jedną osobę z imionami, faktami i rodzinami |
| `get_stats` | Zwraca liczbę osób i rodzin |
| `add_person` | Dodaje samodzielną osobę z imionami i płcią |
| `update_person` | Zmienia płeć, edytuje lub dodaje imiona albo usuwa imiona |
| `add_relative`| Tworzy lub łączy dziecko, małżonka, rodzica albo rodzeństwo; wybiera rodzinę, gdy jest ich kilka |
| `get_family` | Czyta jedną rodzinę z partnerami, dziećmi, relacjami i faktami |
| `update_family` | Usuwa partnerów lub dzieci albo zmienia typ relacji dziecka |
| `add_fact` | Dodaje wydarzenie życiowe lub atrybut do osoby albo rodziny; akceptuje przyjazny tekst daty |
| `update_fact` | Edytuje istniejący fakt; pominięte pola zachowują swoje wartości |
| `delete_fact` | Usuwa fakt z jego osoby lub rodziny |

Nazwy narzędzi pozostają po angielsku niezależnie od języka interfejsu.
Argumenty narzędzi są walidowane przed wykonaniem; wiele narzędzi wymaga
dokładnych identyfikatorów z poprzedniego wyniku `query_persons`, `get_person` lub
`get_family`. Zakres ogranicza się do osób, imion, rodzin, faktów i miejsc powiązanych z faktami: notatki,
źródła, cytowania, multimedia, adresy, repozytoria i zadania nie są
edytowalne przez narzędzia MCP.

## Współbieżność, przeładowanie na żywo i cofanie

Dowolna liczba klientów może wskazywać ten sam plik naraz, obok otwartego okna
Dóru. SQLite szereguje piszących; zapis czeka krótko (do 5 sekund), gdy inny
piszący jest zajęty, i kończy się niepowodzeniem, jeśli plik pozostaje zajęty
dłużej. Otwarte okno Dóru obserwuje plik projektu i przeładowuje drzewo, gdy
zewnętrzny klient do niego zapisze.

Każdy proces pomocniczy ma własną historię cofania w pamięci, więc zmiany
wykonane przez zewnętrznych klientów MCP lub agentów ACP **nie** są przywracane
przez cofanie/ponawianie okna aplikacji; są widoczne w otwartym oknie dzięki
przeładowaniu na żywo. Transkrypt czatu nie jest aktualizowany przez zewnętrznych
klientów.

## Agenci ACP

Agent ACP skonfigurowany w **Ustawienia → Dostawca AI** używa tego samego mechanizmu: Dóru uruchamia ten wpis Node MCP z `ELECTRON_RUN_AS_NODE=1` i przekazuje go agentowi, który otrzymuje pełny zestaw narzędzi przez MCP. Konfigurację ACP opisuje [Dostawcy AI i modele](ai-providers.md).
