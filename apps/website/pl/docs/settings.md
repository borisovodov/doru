---
source-hash: 8b74e0c82d63
---

# Ustawienia

Otwórz **Ustawienia** ikoną koła zębatego na dole paska aktywności lub za pomocą
`⌘,` (`Ctrl+,` na Linuksie i Windowsie). Otwierają się jako karta z czterema
sekcjami na jednej przewijanej stronie.

## Dostawca AI

Wybierz aktywnego **Dostawcę** i skonfiguruj go. Dostępni dostawcy to Dóru AI,
Ollama, LM Studio, Własny (zgodny z OpenAI) i Agent ACP. Sekcja zmienia się wraz
z wybranym dostawcą — na przykład Dóru AI pokazuje elementy sterujące pobieraniem
modelu, lokalni dostawcy pokazują punkt końcowy, klucz, listę modeli,
rozumowanie i test połączenia, a ACP pokazuje polecenie i argumenty. Zobacz
[Dostawcy AI i modele](ai-providers.md), aby poznać przebieg konfiguracji
każdego dostawcy.

## Motyw

Lista rozwijana **Motyw** wymienia wbudowane i użytkownika motywy. Wybranie
motywu stosuje go natychmiast i zapisuje w `settings.json`; wygląd systemu
operacyjnego decyduje między ciemną i jasną paletą. **Otwórz folder motywów**
otwiera folder, w którym żyją pliki motywów użytkownika. Zobacz [Motywy](themes.md).

## Diagnostyka

**Otwórz plik dziennika** otwiera `doru.log` z katalogu danych aplikacji
(tworząc go, jeśli nic jeszcze nie zostało zapisane). Dziennik jest rotowany przy
5 MB do `doru.old.log`. Zobacz [Pliki konfiguracyjne](configuration.md), aby
poznać poziomy dzienników i zmienne środowiskowe.

## Informacje

Pokazuje wersję aplikacji i przycisk **Informacje o oprogramowaniu stron
trzecich**, który otwiera kartę z licencjami dołączonych pakietów open source.

## Inne ustawienia

Nie ma ustawienia języka w aplikacji (interfejs podąża za systemem
operacyjnym), ciemnego/jasnego wyglądu (decyduje wygląd systemu) ani aktualizacji
(aktualizacje przychodzą z menedżera pakietów). Zmiany wykonane w Ustawieniach są
zapisywane w `settings.json`; plik można też edytować ręcznie, a zmiany są
przechwytywane na bieżąco. Zobacz [Pliki konfiguracyjne](configuration.md), aby
poznać pełną dokumentację.
