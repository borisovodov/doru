---
source-hash: fafc70f33317
---

# Wydarzenia, fakty i daty

Edytory osoby i rodziny dzielą swoje fakty na **Wydarzenia** (rzeczy, które
się zdarzyły: Narodziny, Śmierć, Małżeństwo, …) i **Fakty** (atrybuty: Zawód,
Miejsce zamieszkania, Wykształcenie, …). To samo rozróżnienie obowiązuje na
pełnej karcie faktu.

## Wydarzenia kontra fakty

| Rekord | Wydarzenia | Fakty |
| --- | --- | --- |
| Osoba | Adopcja, Chrzest, Bar/Bat micwa, Narodziny, Błogosławieństwo, Pogrzeb, Spis ludności, Chrzest dziecka, Chrzest dorosłego, Bierzmowanie, Kremacja, Śmierć, Emigracja, Pierwsza komunia, Ukończenie szkoły, Imigracja, Naturalizacja, Święcenia, Postępowanie spadkowe, Emerytura, Testament | Kasta, Opis fizyczny, Wykształcenie, Narodowość, Liczba dzieci, Liczba małżeństw, Zawód, Majątek, Religia, Miejsce zamieszkania, Numer ubezpieczenia społecznego, Tytuł |
| Rodzina | Unieważnienie małżeństwa, Spis ludności, Rozwód, Pozew o rozwód, Zaręczyny, Zapowiedzi, Umowa małżeńska, Zezwolenie na ślub, Małżeństwo, Ugoda małżeńska | Liczba dzieci, Miejsce zamieszkania |

Menu **Dodaj wydarzenie** i **Dodaj fakt** pokazują tylko typy dozwolone dla
danego rekordu. Wybranie typu natychmiast tworzy wiersz i otwiera wbudowany
szybki edytor z datą i opisem (wydarzenia) albo wartością (fakty). Wiersz ma
plakietki załączników, **Otwórz w karcie** i przycisk usuwania. Pełna karta
faktu służy do ustawiania miejsca, adresu, przyczyny, instytucji, wyznania,
szczegółów adopcji i załączników.

## Pełna karta faktu

- Typ jest pokazywany jako etykieta i nie można go zmienić po utworzeniu.
- **Nie miało miejsca** neguje twierdzenie o wydarzeniu (na przykład `NO DEAT`).
  Jest oferowane dla typów wydarzeń.
- **Wartość** zawiera opis lub wartość atrybutu.
- **Powiązana rodzina** łączy wydarzenie Adopcja, Narodziny lub Chrzest z
  rodziną. Wydarzenie Adopcja ma także **Adoptowany przez** (Ojciec, Matka,
  Oboje) i **Frazę adopcji**.
- **Data** używa edytora daty opisanego poniżej.
- **Miejsce** pokazuje powiązane miejsce i pozwala je otworzyć, odłączyć,
  utworzyć nowe miejsce po nazwie lub dołączyć istniejące miejsce.
- **Przyczyna**, **Instytucja** i **Wyznanie** to szczegóły w wolnym tekście.
- **Adres** to prywatny adres faktu (zobacz
  [Miejsca, adresy i kontakty](places.md)).
- **Notatki**, **Cytowania źródeł**, **Media**, **Kontakty** i **Zadania** to
  sekcje załączników faktu.
- **Usuń** usuwa fakt.

## Daty

Każda data używa jednego edytora: pola tekstowego, listy **Typ daty** i
kontrolki kalendarza. Lista typu oferuje Dokładnie, Około, Przed, Po, Między,
Od…do, Oszacowana i Obliczona. Między i Od…do pokazują pola początku i końca.
Kontrolka kalendarza oferuje kalendarze gregoriański, juliański, francuski
rewolucyjny i hebrajski oraz dowolny własny kalendarz zaimportowany z pliku
GEDCOM; data ma jeden kalendarz dla całej swojej wartości, w tym dla obu granic
zakresu.

- Pole tekstowe akceptuje ustrukturyzowane daty numeryczne: rok, rok i miesiąc,
  regionalny porządek dzień/miesiąc/rok systemu operacyjnego lub daty ISO.
  Daty spoza kalendarza gregoriańskiego używają kodów miesięcy kalendarza.
  Wszystko inne jest odrzucane z podpowiedzią **Nieprawidłowa data** i
  poprzednia wartość zostaje zachowana.
- Dla dat gregoriańskich dostępny jest panel kalendarza; ma nawigację po
  miesiącach i latach, **Dzisiaj** i **Wyczyść**. Pole tekstowe daty
  niegregoriańskiej jest czyszczone przez edycję jej tekstu.
- Swobodne frazy, pory dnia, lata podwójne i daty p.n.e. nie są przechowywane.
- Data bez wartości i bez wybranego typu nie jest zapisywana; wyczyszczenie
  wszystkich części usuwa datę.

## Adres

Fakt ma co najwyżej jeden prywatny adres: wielowierszowe pole **Adres** oraz
Miasto, Stan / region, Kod pocztowy i Kraj. Wyczyszczenie wszystkich pól adresu
i zapisanie usuwa adres. Nie ma osobnej listy adresów ani karty; adres osoby to
fakt zamieszkania.
