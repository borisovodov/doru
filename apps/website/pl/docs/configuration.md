---
source-hash: 58829220a2c5
---

# Pliki konfiguracyjne

## Katalog danych

Dóru przechowuje swoje globalne pliki w katalogu danych aplikacji:

| Platforma | Ścieżka |
| --- | --- |
| macOS | `~/Library/Application Support/Doru` |
| Linux | `~/.config/Doru` |
| Windows | `%APPDATA%\Doru` |
| Linux (Flatpak) | `~/.var/app/org.doru.doru/config/Doru` |

Ustaw `DORU_USER_DATA`, aby użyć innego katalogu danych. Jest to przydatne do izolowanych profili i testów.

Katalog zawiera `settings.json`, `secrets.json`, `themes/`, `models/`,
`sessions/`, `recent.json`, `session.json` oraz dzienniki. Zobacz
[Dane, prywatność i kopie zapasowe](data-backups.md), aby dowiedzieć się, co
zawiera każdy z nich i co kopiować.

## settings.json

`settings.json` jest tworzony przy pierwszym uruchomieniu z samym odwołaniem
`$schema`. Wartości domyślne żyją w aplikacji; plik zapisuje tylko jawne
nadpisania, więc nowe wartości domyślne trafiają wraz z aktualizacjami
aplikacji. Zmiany wykonane w Ustawieniach są tu zapisywane, a zmiany wprowadzone
ręcznie są przechwytywane na bieżąco, gdy aplikacja działa.

Plik jest w formacie JSONC — komentarze i końcowe przecinki są dozwolone — a
opublikowany schemat pod `https://doru.family/settings.json` zapewnia
autouzupełnianie w edytorach obsługujących JSON Schema. Plik jest walidowany
ściśle: jeśli nie da się go przeanalizować lub zawiera nieznany klucz, zostaje
zastąpiony pustym szablonem, a ostrzeżenie trafia do dziennika.

| Pole | Typ | Znaczenie |
| --- | --- | --- |
| `$schema` | string | Odwołanie do opublikowanego schematu. |
| `theme` | string | Identyfikator motywu (nazwa pliku bez `.json`). Domyślnie `doru`. |
| `ai.provider` | string | Identyfikator aktywnego dostawcy: `doru`, `ollama`, `lmstudio`, `custom` lub `acp`. Domyślnie `doru`; nieznane identyfikatory wracają do `doru`. |
| `ai.providers.<id>.baseUrl` | string | Bazowy URL API dla tego dostawcy. Pomiń, aby użyć domyślnego presetu; ignorowane dla `acp`. |
| `ai.providers.<id>.model` | string | Nazwa modelu dla tego dostawcy. Pomiń, aby użyć domyślnego presetu; ignorowane dla `acp`. |
| `ai.providers.<id>.reasoning` | string | Poziom rozumowania: `none`, `minimal`, `low`, `medium`, `high`, `xhigh` lub `max`. Pomiń, aby użyć domyślnego dla dostawcy; ignorowane dla `acp`. |
| `ai.providers.<id>.command` | string | Tylko dla `acp`: plik binarny agenta do uruchomienia. |
| `ai.providers.<id>.args` | string[] | Tylko dla `acp`: argumenty polecenia agenta. |

Każdy dostawca zachowuje własny wpis w `ai.providers`; używany jest tylko
wpis aktywnego dostawcy, a pozostałe są przywracane po przełączeniu z powrotem.
Nie zapisuj pustych ciągów dla `baseUrl` ani `model` — pomiń klucz, aby wrócić
do domyślnego presetu; jawna pusta wartość jest zachowywana i pozostawia
dostawcę nieskonfigurowanego.

Przykład:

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

Klucze API są przechowywane osobno w `secrets.json` w katalogu danych z
uprawnieniami `0600`:

```json
{ "apiKeys": { "custom": "sk-…" } }
```

Plik jest zwykłym JSON-em i nie jest szyfrowany ani przechowywany w keychain
systemu. Klucze są indeksowane identyfikatorem dostawcy, nigdy nie są zapisywane
w `settings.json` i nigdy nie są ponownie pokazywane przez aplikację po
zapisaniu. Usunięcie ostatniego klucza usuwa plik.

## Dzienniki i środowisko

Aplikacja dopisuje diagnostykę do `doru.log` w katalogu danych. Plik jest
rotowany przy 5 MB; poprzedni plik jest zachowywany jako `doru.old.log`.
Domyślna szczegółowość to `warn` (kompilacje deweloperskie logują na `debug`);
ustaw `DORU_LOG_LEVEL=trace|debug|info|warn|error`, aby ją nadpisać.
Ostrzeżenia walidacji schematu dla ustawień i motywów są tu zapisywane.
**Otwórz plik dziennika** w Ustawieniach tworzy plik na żądanie, jeśli nic
jeszcze nie zostało zapisane.

Przy domyślnym poziomie błędy narzędzi zewnętrznych (na przykład agenta ACP, który nie startuje lub nie odpowiada) zawierają w dzienniku ograniczone końcówki ich wyjścia diagnostycznego. `DORU_LOG_LEVEL=debug` dodatkowo zapisuje pełny strumień stderr agentów ACP linia po linii. Serwer MCP działa jako osobny proces Node: klienci, którzy go uruchamiają, czytają jego diagnostykę ze standardowego wyjścia błędów, a pomocnik uruchomiony z czatu przez agenta ACP dopisuje ostrzeżenia i błędy również do `doru.log` (przez `DORU_LOG_FILE`). Dziennik może zawierać ścieżki plików i wyjście narzędzi; przejrzyj go przed udostępnieniem.
