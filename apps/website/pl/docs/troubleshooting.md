---
source-hash: b0a5b0c0cfbd
---

# Rozwiązywanie problemów

## Projekty i pliki

- **Projekt `.doru` ze starszej kompilacji odmawia otwarcia** — przed wersją
  1.0 schemat projektu zmienia się bez migracji, więc pliki zapisane przez inną
  kompilację nie są rozumiane. Otwórz projekt w kompilacji, która go utworzyła,
  lub przywróć kopię zapasową wykonaną w bieżącej kompilacji. Powód jest
  pokazywany w oknie błędu i zapisywany w dzienniku.
- **Nie można otworzyć projektu po awarii** — przenieś uszkodzony plik `.doru` i
  ewentualny pozostały dziennik (`*.doru-journal`) w inne miejsce i przywróć
  kopię zapasową. Jednorazowe otwarcie projektu w Dóru pozwala SQLite wycofać
  nieszkodliwy pozostały dziennik. Zobacz
  [Dane, prywatność i kopie zapasowe](data-backups.md).
- **Ostatni projekt zniknął** — wpis ostatniego projektu, którego pliku nie można
  już odczytać, jest usuwany po cichu; gdy otwarcie z okna wyboru plików się nie
  powiedzie, pokazuje się okno błędu. Sprawdź, czy plik nadal istnieje i jest
  czytelny.
- **Plik GEDCOM się nie otwiera** — otwórz go z menedżera plików lub linkiem
  `doru://open?path=…`. Bezpośrednio otwierane są tylko pliki `.doru`, `.ged` i
  `.gdz`; inne rozszerzenia są ignorowane.

## Dostawcy AI i czat

- **„Dostawca AI nie jest skonfigurowany. Otwórz ustawienia, aby go skonfigurować.”**
  — otwórz Ustawienia (ikona koła zębatego na pasku aktywności) i wybierz
  dostawcę. Dla Dóru AI naciśnij **Pobierz**; dla Ollamy lub LM Studio uruchom
  lokalny serwer, pobierz modele i wybierz model; dla własnego punktu końcowego
  wpisz bazowy URL (i klucz, jeśli jest potrzebny); dla ACP wpisz polecenie
  agenta.
- **Nie można pobrać Dóru AI** — sprawdź połączenie i wolne miejsce na dysku
  (model ma około 6 GB). Pobieranie wznawia się od miejsca zatrzymania. Na
  komputerze z mniej niż 16 GB RAM przycisk Pobierz jest nieaktywny. Jeśli
  ukończony plik nie przejdzie kontroli integralności, spróbuj pobrać go ponownie;
  użyj **Usuń model**, aby usunąć uszkodzoną kopię.
- **„Dóru AI nie został jeszcze pobrany”** — pobierz model w Ustawieniach lub
  wybierz innego dostawcę.
- **Połączenie z Ollamą lub LM Studio nie działa** — wybierz preset i sprawdź,
  czy lokalny serwer działa pod swoim domyślnym adresem (`http://localhost:11434/v1`
  dla Ollamy, `http://localhost:1234/v1` dla LM Studio). Naciśnij **Pobierz modele
  od dostawcy**; klucz API nie jest potrzebny.
- **Dostawca odrzuca klucz API, model lub adres** — sprawdź klucz, nazwę modelu i
  bazowy URL w Ustawieniach; użyj **Testuj połączenie**, aby sprawdzić
  konfigurację.
- **Agent ACP nie uruchamia się lub nie odpowiada** — sprawdź **Polecenie agenta**
  i **Argumenty** w Ustawieniach. Polecenie musi być wykonywalne, a handshake musi
  zakończyć się w ciągu minuty. Błędy są pokazywane w czacie i zapisywane w
  dzienniku.
- **Agent zmienił coś, czego nie chciałem** — cofnij to za pomocą `⌘Z` /
  `Ctrl+Z` dla dostawców czatu w aplikacji. Zmian agenta ACP i zewnętrznego
  klienta MCP nie można cofnąć z okna; zobacz
  [Serwer MCP i zewnętrzni agenci](mcp.md).

## Ustawienia i motywy

- **`settings.json` został zresetowany** — błąd składni lub nieznany klucz
  powoduje zastąpienie pliku pustym szablonem przez Dóru i zapisanie ostrzeżenia w
  dzienniku. Odtwórz swoje ustawienia; użyj schematu pod
  `https://doru.family/settings.json` do walidacji. Zobacz
  [Pliki konfiguracyjne](configuration.md).
- **Mój motyw zniknął lub się nie stosuje** — sprawdź, czy plik jest zwykłym
  JSON-em (bez komentarzy), pasuje do schematu motywu i ma rozszerzenie `.json`.
  Nieprawidłowe pliki motywów są pomijane i rejestrowane; sprawdź dziennik za
  pomocą **Otwórz plik dziennika** w Ustawieniach. Zobacz [Motywy](themes.md).

## Multimedia

- **Dodanie zdjęcia nic nie robi** — Dóru akceptuje tylko obrazy JPEG i AVIF z
  Twojego komputera, do 100 MB i 100 megapikseli; animowane pliki AVIF są
  odrzucane. Nieobsługiwane pliki są rejestrowane i pomijane.
- **Dodawanie multimediów z linku nie działa** — użyj bezpośredniego linku
  `http(s)` do obrazu JPEG lub AVIF. Nieudane pobrania i nieobsługiwane treści są
  odrzucane z błędem.
- **Zdjęcia brakuje w folderze projektu** — pliki multimediów żyją w `media/`
  obok pliku `.doru`. Przywróć je z kopii zapasowej; rekord multimediów, którego
  pliku nie ma, pokazuje obraz zastępczy.
- **Cofnięcie nie przywróciło usuniętego pliku zdjęcia** — cofnięcie przywraca
  rekord w bazie danych, ale usunięta lokalna kopia pliku nie jest przywracana.
  Przywróć ją z kopii zapasowej.

## Dzienniki i zgłaszanie problemu

Otwórz dziennik przez **Ustawienia → Diagnostyka → Otwórz plik dziennika**. Dziennik żyje w `doru.log` w katalogu danych aplikacji, rotuje do `doru.old.log` przy 5 MB i domyślnie używa szczegółowości `warn`; ustaw `DORU_LOG_LEVEL=trace|debug|info|warn|error`, aby uzyskać więcej szczegółów.

Gdy narzędzie zewnętrzne zawiedzie (na przykład agent ACP, który nie startuje lub nie odpowiada), dziennik zawiera ograniczoną końcówkę jego wyjścia diagnostycznego nawet przy domyślnym poziomie; `DORU_LOG_LEVEL=debug` zapisuje pełny strumień stderr. Diagnostyka serwera MCP trafia na standardowe wyjście błędów dla klientów zewnętrznych, a pomocnik uruchomiony z czatu dopisuje ostrzeżenia i błędy również do `doru.log`. Dzienniki mogą zawierać ścieżki plików i wyjście narzędzi, więc przejrzyj je przed udostępnieniem.

Jeśli problem nadal występuje, zgłoś go z krokami reprodukcji, wersją aplikacji z
**Ustawienia → Informacje** i odpowiednimi wierszami dziennika na
[github.com/borisovodov/doru/issues](https://github.com/borisovodov/doru/issues).
