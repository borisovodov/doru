---
source-hash: 6de3c8772b39
---

# Serwer MCP i zewnętrzni agenci

Dowolny klient MCP — Claude Desktop, Cursor, agenci programistyczni — może
czytać i edytować Twoje drzewo. Ten sam plik binarny Electron działa jako
bezgłowy serwer MCP przez stdio.

## Uruchamianie serwera

Uruchom Dóru z `--mcp-server`, a po nim bezwzględną ścieżkę do projektu:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Ścieżka musi już istnieć, chyba że chcesz utworzyć nowy pusty projekt w tej
ścieżce. Użyj pełnej ścieżki do zainstalowanego pliku binarnego, ponieważ `doru`
niekoniecznie znajduje się w Twoim `PATH`:

| Platforma | Polecenie |
| --- | --- |
| macOS | `/Applications/Doru.app/Contents/MacOS/Doru --mcp-server /path/family.doru` |
| Linux (AppImage) | `~/Applications/Doru.AppImage --mcp-server /path/family.doru` |
| Linux (Flatpak) | `flatpak run org.doru.doru --mcp-server /path/family.doru` |
| Windows (Scoop) | `%USERPROFILE%\scoop\apps\doru\current\doru.exe --mcp-server C:\path\family.doru` |

Serwer jest **bezgłowy i bezstanowy**: bez okna, bez ikony w docku, bez sesji
czatu. Otwiera plik `.doru` bezpośrednio, mówi JSON-RPC przez stdio i kończy
działanie, gdy klient się rozłączy. Używa tymczasowego profilu danych
użytkownika, który jest usuwany przy czystym wyjściu (chyba że ustawiono
`DORU_USER_DATA`), więc nigdy nie koliduje z działającym profilem GUI.
Standardowe wyjście przenosi protokół; dzienniki trafiają na standardowe wyjście
błędów. Jeśli klient nie może uruchomić serwera, uruchom polecenie w terminalu,
aby zobaczyć błąd.

## Konfiguracja klienta

Wskaż swojego klienta MCP na plik binarny i ścieżkę projektu:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": ["--mcp-server", "/Users/you/FamilyHistory/family.doru"]
    }
  }
}
```

Na Linuksie i Windowsie użyj odpowiedniego polecenia z tabeli powyżej dla
`"command"`. Obsługiwany jest tylko transport stdio; serwer nie udostępnia
zasobów ani promptów.

## Narzędzia

Serwer udostępnia te same narzędzia co czat w aplikacji:

| Narzędzie | Co robi |
| --- | --- |
| `tree_query` | Wyszukuje osoby po imieniu, płci, faktach i datach, ze stronicowaniem; zwraca zwięzłe podsumowania |
| `tree_get` | Czyta jedną osobę z imionami, faktami i rodzinami |
| `tree_stats` | Zwraca liczbę osób i rodzin |
| `person_add` | Dodaje samodzielną osobę z imionami i płcią |
| `person_update` | Zmienia płeć, edytuje lub dodaje imiona albo usuwa imiona |
| `tree_add_relative`| Tworzy lub łączy dziecko, małżonka, rodzica albo rodzeństwo; wybiera rodzinę, gdy jest ich kilka |
| `family_get` | Czyta jedną rodzinę z partnerami, dziećmi, relacjami i faktami |
| `family_update` | Usuwa partnerów lub dzieci albo zmienia typ relacji dziecka |
| `fact_add` | Dodaje wydarzenie życiowe lub atrybut do osoby albo rodziny; akceptuje przyjazny tekst daty |
| `fact_update` | Edytuje istniejący fakt; pominięte pola zachowują swoje wartości |
| `fact_delete` | Usuwa fakt z jego osoby lub rodziny |

Nazwy narzędzi pozostają po angielsku niezależnie od języka interfejsu.
Argumenty narzędzi są walidowane przed wykonaniem; wiele narzędzi wymaga
dokładnych identyfikatorów z poprzedniego wyniku `tree_query`, `tree_get` lub
`family_get`. Zakres ogranicza się do osób, imion, rodzin i faktów: notatki,
źródła, cytowania, multimedia, miejsca, adresy, repozytoria i zadania nie są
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

Agent ACP skonfigurowany w **Ustawienia → Dostawca AI** używa tego samego
mechanizmu: Dóru uruchamia tego pomocnika `--mcp-server` i przekazuje go
agentowi, więc agent otrzymuje pełny zestaw narzędzi przez MCP. Zobacz
[Dostawcy AI i modele](ai-providers.md), aby poznać konfigurację ACP.
