---
source-hash: 5842427b76e7
---

# Płótno drzewa genealogicznego

Drzewo otwiera się jako interaktywne płótno na karcie **Drzewo genealogiczne**.
Lewy pasek aktywności zawiera listy rekordów; płótno pokazuje krewnych
wyśrodkowanej osoby wokół niej.

## Poruszanie się po płótnie

- **Przesuwaj** przeciągając tło lub przewijaj kółkiem albo dwupalcowym gestem
  trackpada. **Powiększaj** za pomocą `Ctrl`+przewijanie (`Cmd`+przewijanie na
  macOS) lub gestem szczypania. Trzy przyciski w lewym dolnym rogu pomniejszają,
  powiększają i **Dopasowują do ekranu**.
- **Ustaw fokus** na osobie, dwukrotnie klikając jej kartę lub korzystając z
  akcji **Skup się na osobie** na pasku narzędzi karty albo w nagłówku edytora
  osoby. Widok **Osoby** tylko otwiera kartę edytora osoby.
- **Wstecz** i **Dalej** na pasku tytułu wracają do poprzednich kart i lokalizacji
  w drzewie.

## Co pokazuje wykres

- **Przodkowie i potomkowie** są pokazywani razem: cztery pokolenia nad fokusem i
  cztery pod nim.
- **Rodzeństwo i małżonkowie** każdej bezpośredniej osoby pojawiają się obok jej
  karty, jeden poziom w głąb. Gdy poza schematem są kolejni krewni, krótka
  strzałka przy krawędzi karty wskazuje ich kierunek: w górę dla ukrytych
  rodziców, w dół dla ukrytych dzieci, w bok dla ukrytego rodzeństwa lub
  małżonków. Strzałka jest tylko podpowiedzią i niczego nie otwiera.
- Osoba z kilkoma związkami lub kilkoma rodzinami rodziców pojawia się z
  osobnymi liniami rodziny; każdy związek i każda rodzina rodziców są rysowane
  jawnie.
- Kliknięcie pustego fragmentu płótna czyści zaznaczenie. Karty są układane
  automatycznie i nie można ich przeciągać; nie ma ustawienia zwijania/rozwijania.

## Karty

Każda karta pokazuje główne zdjęcie osoby (lub awatar z inicjałami, gdy nie ma
zdjęcia), jej imię, lata życia (z `†`, gdy osoba zmarła) i małe plakietki liczące
notatki, cytowane źródła i multimedia. Lewa krawędź oznacza linię ojca na
niebiesko i linię matki na różowo. Ramka akcentu oznacza wybraną kartę i osobę w
centrum.

## Dodawanie krewnych

Wybierz kartę, aby pokazać jej pasek narzędzi:

- **Dodaj krewnego** otwiera menu z **Dzieckiem**, **Małżonkiem**, **Rodzicem** i
  **Rodzeństwem**. Obok osoby pojawia się nowa karta szkicu; wpisz imię i
  nazwisko, wybierz Żeńska lub Męska, jeśli chcesz, i potwierdź znacznikiem
  wyboru. Krzyżyk odrzuca szkic. **Małżonek** zawsze tworzy nową rodzinę. Gdy
  kilka rodzin pasuje do dziecka, rodzica lub rodzeństwa, menu pokazuje podmenu z
  konkretną rodziną oraz opcję nowej rodziny, gdzie ma zastosowanie.
- **Edytuj** otwiera pełny edytor osoby jako kartę.
- **Skup się na osobie** umieszcza tę osobę w centrum diagramu. Ta sama akcja
  jest w nagłówku edytora osoby, gdzie przełącza także na kartę **Drzewo
  genealogiczne**.
- Usuwanie osoby odbywa się w edytorze osoby, a nie na płótnie.

Nowe (puste) drzewo pokazuje jedną kartę szkicu z etykietą **Dodaj pierwszą
osobę**. Kliknij ją (lub naciśnij `Enter` albo `Space`), aby otworzyć ten sam
mały formularz; zapisanie go tworzy pierwszą osobę.

Jeśli zapis się nie powiedzie, płótno pokazuje powiadomienie w prawym dolnym
rogu. Gdy zmiana została zapisana, ale widok nie mógł się odświeżyć,
powiadomienie oferuje **Ponów**.

## Linie rodzin

Kliknij linię rodziny, aby ją wybrać. Jej pasek narzędzi oferuje **Dodaj do
rodziny** i **Edytuj rodzinę**:

- **Dodaj do rodziny** dodaje dziecko, gdy rodzina ma co najmniej jednego
  partnera, i dodaje brakującego małżonka, gdy rodzina ma jednego partnera i co
  najmniej jedno dziecko.
- **Edytuj rodzinę** otwiera kartę edytora rodziny. Rodzina bez partnerów
  pokazuje tylko **Edytuj rodzinę**.

Zobacz [Rodziny](families.md), aby poznać edytor rodziny.

## Klawiatura

Karty można aktywować fokusem klawiatury. `Enter` lub `Space` wybiera kartę z
fokusem, `Escape` czyści zaznaczenie, a dwukrotne kliknięcie ponownie ustawia
fokus na karcie wskaźnikiem. Linie rodzin to przyciski z możliwością fokusu z
własną aktywacją `Enter`/`Space`. Na karcie szkicu `Enter` lub `Space`
rozpoczyna edycję, a `Escape` ją anuluje. Delete i Backspace nie są przypisane na
płótnie.
