---
source-hash: de86eb2425cb
---

# Dane, prywatność i kopie zapasowe

## Co zostaje na Twoim komputerze

Twoje dane to zwykły plik — i pozostają Twoje. Dóru nie ma kont, backendu w
chmurze, telemetrii, analityki ani sprawdzania aktualizacji. Nic nie jest nigdzie
wysyłane, chyba że *Ty* skonfigurujesz zdalnego dostawcę AI lub otworzysz
treści z sieci:

- **Dostawca AI.** Wiadomości i rekordy drzewa, które asystent pobiera za
  pomocą swoich narzędzi, są wysyłane do skonfigurowanego przez Ciebie
  dostawcy. Lokalni dostawcy (Dóru AI, Ollama, LM Studio) działają na Twoim
  komputerze; Dóru AI pobiera swój model raz z Hugging Face po naciśnięciu
  **Pobierz** i potem działa całkowicie offline.
- **Zdalne multimedia.** Dodanie multimediów **Z linku** lub otwarcie pliku
  GEDCOM z adresami URL multimediów `http(s)` pobiera te obrazy z sieci.
  Nieudane pobrania pozostają jako referencje zewnętrzne z obrazem zastępczym.
- **Agenci ACP.** Agent ACP to skonfigurowany przez Ciebie zewnętrzny program;
  jego własna aktywność sieciowa jest poza kontrolą Dóru.
- **Pliki projektu.** Plik `.doru` to zwykła baza danych SQLite i nie jest
  zaszyfrowany. Klucze API są przechowywane w `secrets.json` w katalogu danych
  aplikacji z uprawnieniami `0600`, jako zwykły JSON, a nie w zaszyfrowanym
  keychainie. Odpowiednio zabezpiecz projekt i katalog danych.

## Gdzie żyją dane

Projekt składa się z pliku `.doru` i opcjonalnego folderu `media/` obok niego.
Katalog danych aplikacji przechowuje globalne pliki (tabela ścieżek znajduje się
w [Plikach konfiguracyjnych](configuration.md)):

- `settings.json` — jawne nadpisania ustawień.
- `secrets.json` — klucze API dostawców AI (uprawnienia `0600`).
- `themes/` — Twoje pliki motywów.
- `models/` — pobrany model Dóru AI.
- `sessions/` — sesje czatu, po jednym folderze z hashem na projekt zawierającym
  `index.json` i jeden transkrypt `.jsonl` na sesję.
- `recent.json` — ostatnie projekty (oraz zakładki o zakresie bezpieczeństwa na
  macOS).
- `session.json` — otwarte okna projektów przywracane przy uruchomieniu.
- `doru.log` i `doru.old.log` — dzienniki.

Zaimportowany projekt GEDCOM żyje w tymczasowym folderze, dopóki nie zapiszesz
go po raz pierwszy; przed tym zapisem nie można go skopiować jako pliku
`.doru`. Zmieniony lub przeniesiony projekt otrzymuje nową ścieżkę, więc jego
stare sesje czatu nie są już z nim powiązane i należy je skopiować osobno,
jeśli ich potrzebujesz.

## Tworzenie kopii zapasowych i przywracanie

Aby zrobić kopię zapasową projektu, zatrzymaj każdy proces, który może do niego
zapisywać — zamknij go w Dóru i zatrzymaj ewentualnych klientów MCP lub agentów
ACP, którzy go używają — a następnie skopiuj plik `.doru` i folder `media/`
obok niego. To wszystko. Przywracanie polega na skopiowaniu z powrotem pliku
`.doru` i folderu `media/`, gdy projekt jest zamknięty i nie działają inni
piszący.

Ponieważ projekt to baza danych SQLite z dziennikiem rollback, awaria może
zostawić dziennik obok niego. Otwórz projekt raz w Dóru, aby SQLite mógł
odzyskać ewentualny pozostały dziennik, a następnie zamknij go przed
skopiowaniem lub przywróceniem. Jeśli nie można otworzyć projektu, przed
przywróceniem kopii zapasowej przenieś uszkodzony plik `.doru` i ewentualny
pozostały dziennik w inne miejsce.

Przed wersją 1.0 schemat projektu zmienia się bez migracji: plik `.doru`
zapisany przez inną kompilację jest odrzucany, a nie uaktualniany. Trzymaj
kopie zapasowe powiązane z kompilacją, która je utworzyła; dotyczy to również
importu GEDCOM, który mapuje dane do bieżącego modelu i może pominąć pola,
których model nie reprezentuje.

## Synchronizacja między komputerami

Dóru nie ma wbudowanego mechanizmu synchronizacji — projekty to zwykłe pliki, a
utrzymywanie ich w synchronizacji należy do Ciebie: iCloud Drive, Dropbox,
rclone, rsync, pendrive, cokolwiek wolisz.

Jedno zastrzeżenie: plik `.doru` to baza danych SQLite, a synchronizowanie na
żywo **otwartego** projektu narzędziem do synchronizacji plików może skopiować
plik w stanie połowicznego zapisu i uszkodzić go. Bezpieczna praktyka: zamknij
projekt (lub aplikację) i zatrzymaj wszystkich innych piszących przed
synchronizacją. Projekt prawidłowo zamknięty, do którego nikt inny nie pisze,
można bezpiecznie skopiować. Po awarii otwórz projekt raz w Dóru, aby SQLite
mógł wycofać ewentualny pozostały dziennik, a następnie zamknij go przed
skopiowaniem. Jeśli nie można otworzyć projektu, przed przywróceniem kopii
zapasowej przenieś uszkodzony plik `.doru` i ewentualny pozostały dziennik w
inne miejsce.

Plik `.doru` jest binarny i zmienia się przy każdym zapisie, więc historia
kontroli wersji będzie zawierać różnice binarne, a nie czytelne; zatwierdzaj go,
gdy projekt jest zamknięty, i pamiętaj, że zmiany schematu między kompilacjami
mogą sprawić, że starszy plik stanie się nieczytelny.
