---
source-hash: 49dce4f19334
---

# Dostawcy AI i modele

Dostawca AI jest konfigurowany w **Ustawienia → Dostawca AI** (ikona koła
zębatego na pasku aktywności lub `⌘,` / `Ctrl+,`). Dóru obsługuje pięciu
dostawców: **Dóru AI**, **Ollama**, **LM Studio**, **Własny (zgodny z OpenAI)**
i **Agent ACP**. Każdy dostawca przechowuje własną zapisaną konfigurację
(model, bazowy URL, rozumowanie, klucz lub polecenie ACP), więc przełączenie
dostawcy przywraca poprzednie ustawienia. Gdy aktywny dostawca nie jest jeszcze
skonfigurowany, pojawia się podpowiedź.

## Dóru AI

**Dóru AI** to domyślny dostawca przy nowej instalacji. Działa w całości na
Twoim komputerze, bez konta i bez połączenia z internetem po pobraniu modelu.

- Model to Qwen3.5-9B (Q4_K_M GGUF, około 6 GB, Apache-2.0 — zobacz
  [kartę modelu](https://huggingface.co/Qwen/Qwen3.5-9B)). Jest przechowywany w
  katalogu danych aplikacji w folderze `models/`.
- Dóru AI wymaga co najmniej 16 GB RAM. Na maszynie poniżej tego progu przycisk
  **Pobierz** jest nieaktywny, a podpowiedź wyjaśnia dlaczego.
- Naciśnij **Pobierz** raz, aby pobrać model. Pobieranie pokazuje postęp i można
  je anulować; po ponownym uruchomieniu wznawia się od miejsca zatrzymania.
  Ukończony plik jest weryfikowany względem przypiętego rozmiaru i skrótu
  SHA-256.
- Gdy model jest zainstalowany, sekcja oferuje **Usuń model**; gdy dostępny
  jest zaktualizowany model, oferuje **Zaktualizuj**.
- Dóru uruchamia dołączony lokalny silnik nasłuchujący tylko na `127.0.0.1` i
  wyłącza tryb myślenia modelu. Model jest przeładowywany przy pierwszym
  użyciu.

## Ollama i LM Studio

Ci dostawcy rozmawiają z lokalnym serwerem, który uruchamiasz samodzielnie.
Klucz API nie jest potrzebny.

| Dostawca | Domyślny bazowy URL |
| --- | --- |
| Ollama | `http://localhost:11434/v1` |
| LM Studio | `http://localhost:1234/v1` |

Najpierw otwórz serwer, a potem wybierz dostawcę. Lista modeli jest pobierana
od dostawcy; naciśnij **Pobierz modele od dostawcy**, jeśli jeszcze się nie
załadowała. Wybierz **Model** z listy rozwijanej. Jeśli zapisany model nie
znajduje się już na pobranej liście, zostaje zastąpiony pierwszym dostępnym
modelem; nieudane pobieranie zachowuje zapisany model.

## Własny (zgodny z OpenAI)

Dla dowolnego punktu końcowego zgodnego z OpenAI:

1. Wprowadź jego **Bazowy URL**.
2. Opcjonalnie wklej **Klucz API** i naciśnij **Zapisz klucz**. Zapisany klucz
   jest pokazywany jako **Zapisano na tym komputerze**; **Usuń klucz** go
   usuwa.
3. Naciśnij **Pobierz modele od dostawcy** i wybierz **Model**.
4. Gdy model jest wybrany, ustaw **Rozumowanie**, jeśli model je obsługuje, i
   użyj **Testuj połączenie**, aby sprawdzić punkt końcowy.

## Agent ACP

**Agent ACP** mówi protokołem Agent Client Protocol. Wybierz dostawcę, wpisz
**Polecenie agenta** i opcjonalnie **Argumenty** (oddzielone spacjami; są
dzielone na spacjach, więc edytuj `settings.json` bezpośrednio, jeśli sam
argument zawiera spacje). Dla ACP nie ma modelu, bazowego URL, klucza API,
rozumowania ani testu połączenia.

Dóru uruchamia agenta z folderem projektu jako katalogiem roboczym i przekazuje
mu drzewo przez własny serwer MCP Dóru. Prośby o uprawnienia agenta są
automatycznie akceptowane. **Zatrzymaj** zabija proces agenta. Błędy, takie jak
brakujące polecenie, przekroczenie limitu czasu handshake'u lub zamknięte
połączenie, są pokazywane w czacie; sprawdź polecenie i argumenty w
Ustawieniach. Zmiany ACP działają w osobnym procesie pomocniczym i nie można
ich cofnąć z okna aplikacji.

## Modele, rozumowanie i klucze

- **Rozumowanie** pojawia się po wybraniu modelu. Opcje to Domyślne, Brak,
  Minimalne, Niskie, Średnie, Wysokie, Bardzo wysokie i Maksymalne; stosowane
  są tylko poziomy obsługiwane przez model, a nieobsługiwany zapisany poziom
  wraca do domyślnego dostawcy. ACP nie ma kontroli rozumowania.
- **Testuj połączenie** wysyła drobne żądanie do dostawcy i pokazuje
  **Połączono** lub błąd.
- Klucze API nigdy nie pojawiają się w `settings.json`. Są przechowywane w
  `secrets.json` w katalogu danych aplikacji z uprawnieniami `0600` jako zwykły
  JSON (niezaszyfrowane, nie w keychain systemu), z kluczem w postaci
  identyfikatora dostawcy. Usunięcie ostatniego klucza usuwa plik. Klucz nigdy
  nie jest ponownie pokazywany po zapisaniu.
- Podstawowy format pliku i wszystkie pola są udokumentowane w
  [Plikach konfiguracyjnych](configuration.md).
