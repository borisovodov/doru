---
source-hash: b3c8ed481af5
---

# Multimedia

Rekord multimediów to jeden plik obrazu (lub zewnętrzny link do obrazu), jego
tytuł i data historyczna oraz rekordy, z którymi jest powiązany. Widok **Media**
wymienia całą bibliotekę; kliknij rekord multimediów, aby otworzyć jego kartę.

## Dodawanie multimediów

**Dodaj multimedia** otwiera menu z dwoma wyborami:

- **Z komputera…** otwiera wielokrotny wybór plików dla obrazów JPEG i AVIF.
  Obrazy JPEG są konwertowane na AVIF; pliki AVIF są zachowywane bez zmian.
  Każdy plik jest przechowywany w `media/` obok pliku `.doru`. Pliki są
  nazywane według swojej zawartości, więc dwukrotne dodanie tego samego obrazu
  współdzieli jeden plik. Nieobsługiwane pliki są pomijane, a aplikacja odrzuca
  pliki większe niż 100 MB, obrazy powyżej 100 megapikseli i animowane pliki
  AVIF.
- **Z linku** pyta o bezpośredni link `http(s)` do obrazu JPEG lub AVIF. Dóru
  pobiera obraz i przechowuje go jako lokalną kopię AVIF; link źródłowy nie
  jest zachowywany w rekordzie. Jeśli link nie pobierze się lub nie jest
  obsługiwanym obrazem, pokazuje się błąd i nic nie zostaje dodane.

Multimedia można też dodać bezpośrednio z sekcji **Media** rekordu za pomocą
jej elementu sterującego **Dodaj multimedia**.

## Rekordy multimediów

Karta multimediów pokazuje podgląd, pola **Tytuł** i **Data** oraz selektor
**Powiązane z**. Rekord multimediów można powiązać z jedną lub kilkoma osobami,
rodzinami, wydarzeniami, źródłami, miejscami lub zadaniami. **Notatki**,
**Cytowania źródeł** i **Zadania** dołączają rekordy do samych multimediów.
Multimedia nie mają sekcji kontaktów.

**Usuń multimedia** pyta o potwierdzenie i usuwa rekord oraz, gdy żaden inny
rekord do niego nie odwołuje się, jego lokalną kopię pliku. Usunięcia kopii
pliku nie można cofnąć, nawet jeśli cofnięcie przywraca rekord w bazie danych.
Zewnętrzna referencja multimediów bez lokalnego pliku (na przykład nieudane
pobranie zdalne z zaimportowanego pliku GEDCOM) pokazuje obraz zastępczy.

## Główne zdjęcie i linki

W sekcji **Media** rekordu kafle pokazują powiązane obrazy:

- Gwiazdka **Ustaw jako główne zdjęcie** wybiera główne zdjęcie rekordu, które
  jest potem pokazywane na karcie lub w nagłówku. Pierwszy widoczny powiązany
  lokalny obraz jest używany, gdy nie ustawiono głównego powiązania.
- **Otwórz multimedia** otwiera kartę multimediów.
- **Odłącz od tego rekordu** usuwa tylko to powiązanie, w tym ostatnie;
  rekord multimediów pozostaje w bibliotece.
- **Usuń multimedia** usuwa rekord multimediów i jego nieodwoływaną kopię
  pliku.
- **Dołącz istniejące multimedia** łączy istniejący rekord multimediów z tym
  rekordem.

Usunięcie rekordu docelowego usuwa tylko jego powiązania, więc multimedia mogą
pozostać bez powiązań i nadal są wymieniane w widoku Media. W zaimportowanym
pliku GEDCOM rekord `OBJE` z kilkoma plikami staje się jedną kartą multimediów
na plik; alternatywne formaty `TRAN` nie są importowane.
