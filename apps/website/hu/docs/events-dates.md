---
source-hash: fafc70f33317
---

# Események, tények és dátumok

A személy- és családszerkesztők a tényeiket **Eseményekre** (megtörtént dolgok:
Születés, Halál, Házasság, …) és **Tényekre** (attribútumok: Foglalkozás,
Lakóhely, Iskolai végzettség, …) osztják. Ugyanez a különbségtétel érvényes a
teljes ténylapon.

## Események és tények

| Rekord | Események | Tények |
| --- | --- | --- |
| Személy | Örökbefogadás, Keresztelés, Bar/Bat micva, Születés, Áldás, Temetés, Népszámlálás, Gyermekkeresztelés, Felnőttkeresztelés, Bérmálás, Hamvasztás, Halál, Kivándorlás, Első áldozás, Tanulmányok befejezése, Bevándorlás, Honosítás, Pappá szentelés, Hagyatéki eljárás, Nyugdíjazás, Végrendelet | Kaszt, Külső leírás, Iskolai végzettség, Nemzetiség, Gyermekek száma, Házasságok száma, Foglalkozás, Vagyon, Vallás, Lakóhely, Társadalombiztosítási szám, Cím |
| Család | Házasság érvénytelenítése, Népszámlálás, Válás, Válási kérelem, Eljegyzés, Házassági hirdetés, Házassági szerződés, Házassági engedély, Házasság, Házassági vagyonjogi megállapodás | Gyermekek száma, Lakóhely |

A **Esemény hozzáadása** és a **Tény hozzáadása** menük csak az adott rekordnál
engedélyezett típusokat mutatják. Egy típus kiválasztása azonnal létrehozza a sort,
és beágyazott gyorsszerkesztőt nyit a dátummal és a leírással (események) vagy az
értékkel (tények). A sor csatolásjelvényekkel, **Megnyitás lapon** gombbal és
eltávolító gombbal rendelkezik. A teljes ténylap az, ahol a helyet, címet, okot,
szervet, vallást, örökbefogadási adatokat és csatolmányokat be lehet állítani.

## A teljes ténylap

- A típus címkével jelenik meg, és létrehozás után nem módosítható.
- A **Nem történt meg** tagadja az esemény állítását (például `NO DEAT`). Az
  eseménytípusoknál érhető el.
- Az **Érték** tartalmazza a leírást vagy az attribútum értékét.
- A **Kapcsolódó család** egy Örökbefogadás, Születés vagy Keresztelés eseményt
  családhoz kapcsol. Az Örökbefogadás eseménynek van **Örökbefogadó** (Apa, Anya,
  Mindkettő) és **Örökbefogadási megjegyzés** mezője is.
- A **Dátum** az alább leírt dátumszerkesztőt használja.
- A **Hely** a kapcsolt helyet mutatja, és megnyithatja, leválaszthatja, név
  szerint új helyet hozhat létre, vagy meglévő helyet csatolhat.
- Az **Ok**, a **Szerv** és a **Vallás** szabad szöveges részek.
- A **Cím** a tény privát címe (lásd
  [Helyek, címek és elérhetőségek](places.md)).
- A **Jegyzetek**, **Forráshivatkozások**, **Média**, **Elérhetőségek** és
  **Feladatok** a tény csatolmányszekciói.
- A **Törlés** eltávolítja a tényt.

## Dátumok

Minden dátum egy szerkesztőt használ: szövegmezőt, **Dátum típusa** választót és
naptárvezérlőt. A típusválasztó a következőket kínálja: Pontos, Körülbelül,
Előtt, Után, Között, Ettől…eddig, Becsült és Számított. A Között és az
Ettől…eddig mezők kezdő és záró dátumot mutatnak. A naptárvezérlő a Gergely-,
Julián-, Francia forradalmi és Héber naptárat, valamint bármely GEDCOM-fájlból
importált egyéni naptárt kínál; egy dátumnak egyetlen naptára van a teljes
értékére, beleértve a tartomány mindkét határát.

- A szövegmező strukturált numerikus dátumokat fogad el: évet, évet és hónapot az
  operációs rendszer regionális nap/hónap/év sorrendjét, vagy ISO-dátumokat. A
  Gergely-naptáron kívüli dátumok a naptár hónapkódjait használják. Minden más
  **Érvénytelen dátum** tippel elutasításra kerül, és az előző érték megmarad.
- A Gergely-dátumokhoz naptárfelugró panel érhető el; hónap- és évnavigációt,
  **Ma** és **Törlést** tartalmaz. A nem Gergely-naptárú dátum szövegmezőjét a
  szöveg szerkesztése törli.
- Szabad szöveges kifejezések, napszakok, kettős évek és i. e. dátumok nem
  kerülnek tárolásra.
- Az érték és kiválasztott típus nélküli dátum nem kerül mentésre; az összes rész
  törlése eltávolítja a dátumot.

## Cím

Egy ténynek legfeljebb egy privát címe van: egy többsoros **Cím** mező, valamint
Város, Régió, Irányítószám és Ország. Az összes címmező törlése és mentése
eltávolítja a címet. Nincs külön címlista vagy lap; egy személy címe egy lakóhely
tény.
