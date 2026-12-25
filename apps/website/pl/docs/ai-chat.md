---
source-hash: 936ca61bd37b
---

# Czat AI

Czat AI w aplikacji, **Czat z agentem**, pozwala asystentowi czytać i edytować
Twoje drzewo za pomocą wbudowanych narzędzi. Działa z każdym skonfigurowanym
dostawcą AI; zobacz [Dostawcy AI i modele](ai-providers.md).

## Otwieranie panelu czatu

Panel **Czat z agentem** znajduje się po prawej stronie okna. Przełącz go
przyciskiem na pasku tytułu, **Widok → Przełącz czat z agentem AI** lub `⌘⌥B`
(`Ctrl+Alt+B` na Linuksie i Windowsie). Przeciągnij jego lewą krawędź, aby
zmienić rozmiar. Panel działa na poziomie okna: pozostaje ten sam przy
przełączaniu kart. Jest domyślnie otwarty, a jego stan nie jest zapamiętywany
między uruchomieniami.

Jeśli dostawca AI nie jest jeszcze skonfigurowany i wybrano Dóru AI, panel oferuje **Pobierz Dóru AI** dla lokalnego modelu, a pod nim **Otwórz ustawienia**. Podczas pobierania w tym miejscu widać postęp i anulowanie; po anulowaniu wracają obie opcje. Po zainstalowaniu modelu otwiera się czat. Jeśli wybrano innego, jeszcze nieskonfigurowanego dostawcę, panel pokazuje tylko **Otwórz ustawienia**.

## Sesje czatu

Nagłówek panelu zarządza rozmowami zapisywanymi dla każdego projektu:

- Selektor **Sesja czatu** wymienia zapisane sesje; **Nowy czat** tworzy nową,
  a **Usuń czat** natychmiast usuwa aktywną sesję bez potwierdzenia. Te
  elementy sterujące są nieaktywne podczas generowania odpowiedzi.
- Nowa sesja nazywa się **Czat bez nazwy**. Po pierwszej wiadomości otrzymuje
  tytuł pierwszej wiadomości użytkownika, przycięty do maksymalnie 60 znaków.
  Nie ma akcji zmiany nazwy.
- Sesje są przechowywane w katalogu danych aplikacji, a nie w pliku `.doru`;
  zobacz [Pliki konfiguracyjne](configuration.md). Import GEDCOM, który nie
  został jeszcze zapisany, używa tymczasowego klucza projektu, więc jego sesje
  pozostają oddzielone po jego zapisaniu.

## Wiadomości i odpowiedzi

- Wpisz wiadomość w polu i naciśnij `Enter`, aby wysłać; `Shift+Enter` wstawia
  nowy wiersz.
- Podczas strumieniowania odpowiedzi przycisk **Wyślij** zmienia się w
  **Zatrzymaj** i pojawia się wskaźnik myślenia. **Zatrzymaj** anuluje
  wykonanie, usuwa wymianę w toku i przywraca Twój tekst do pola edycji.
  Anulowana wymiana nie jest zapisywana. Zmiany narzędzi, które już się
  wykonały, pozostają zastosowane: z Dóru AI, Ollamą, LM Studio lub własnym
  dostawcą zgodnym z OpenAI można je cofnąć w oknie, natomiast zmian agenta ACP
  nie można cofnąć z okna.
- Odpowiedzi renderują Markdown (nagłówki, listy, tabele, listy zadań, bloki
  kodu). Surowy HTML nie jest renderowany, a obrazy nie są ładowane. Linki
  otwierają się w Twojej przeglądarce i dozwolone są tylko linki
  `http:`/`https:`.
- Aktywność narzędzi pojawia się pod odpowiedzią jako kroki **Narzędzie:
  nazwa** ze skróconym wynikiem (około 400 znaków) lub komunikatem błędu.
- Każda odpowiedź z tekstem lub błędem ma przycisk **Kopiuj odpowiedź**,
  który kopiuje jej surowy Markdown do schowka.
- Jedna odpowiedź działa naraz w jednym oknie. Błędy są pokazywane w
  odpowiedzi jako alert i zapisywane w transkrypcie sesji.

## Co agent może zmienić

Czat i zewnętrzni klienci MCP dzielą jeden zestaw narzędzi:

- `query_persons`, `get_person`, `get_stats` czytają osoby i rodziny.
- `add_person` i `update_person` dodają osobę lub edytują płeć i imiona.
- `add_relative` tworzy lub łączy dziecko, małżonka, rodzica albo
  rodzeństwo.
- `get_family` i `update_family` czytają rodzinę i usuwają partnerów lub
  dzieci albo zmieniają typy relacji dziecka.
- `add_fact`, `update_fact` i `delete_fact` dodają, edytują i usuwają fakty
  oraz wydarzenia na osobie lub rodzinie.

Narzędzia obejmują wyłącznie osoby, imiona, rodziny, fakty i miejsca powiązane z faktami. Nie mogą
edytować źródeł, notatek, cytowań, multimediów, adresów,
repozytoriów ani zadań. Agent nie widzi automatycznie otwartej karty ani
wyśrodkowanej osoby; wyszukuje informacje za pomocą swoich narzędzi.
Argumenty narzędzi są sprawdzane przed wykonaniem, ale nie ma podpowiedzi
potwierdzenia ani uprawnień — zmiany następują natychmiast.

## Cofanie i historia

Zmiany wykonane w czacie w aplikacji z Dóru AI, Ollama, LM Studio lub własnym
dostawcą zgodnym z OpenAI trafiają do historii okna i można je cofnąć za pomocą
**Cofnij**. Zmiany wykonane przez **agenta ACP** działają w osobnym procesie
pomocniczym i nie można ich cofnąć z okna; zobacz
[Serwer MCP i zewnętrzni agenci](mcp.md). Historia cofania jest w pamięci i
ginie po zamknięciu projektu lub ponownym uruchomieniu aplikacji. Transkrypt
czatu jest jedynym zapisem działań agenta — nie ma osobnego dziennika audytu.

## Przykładowe prompty

- *„Znajdź wszystkich urodzonych przed 1850 rokiem.”*
- *„Dodaj dziecko o imieniu Aleksiej Iwanowi Pietrowowi, urodzone około 1923 roku.”*
- *„Usuń dodatkowe imię Anya od Anny Kowalowej.”*
- *„Oznacz Piotra Pietrowa jako adoptowane dziecko w rodzinie Iwana Pietrowa.”*
