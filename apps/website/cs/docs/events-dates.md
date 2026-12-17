---
source-hash: fafc70f33317
---

# Události, fakta a data

Editory osoby a rodiny dělí svá fakta na **Události** (věci, které se staly: Narození, Úmrtí, Sňatek, …) a **Fakta** (atributy: Povolání, Bydliště, Vzdělání, …). Stejné rozlišení platí i na úplné kartě faktu.

## Události versus fakta

| Záznam | Události                                                                                                                                                                                                                         | Fakta                                                                                                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Osoba  | Adopce, Křest, Bar/Bat micva, Narození, Požehnání, Pohřeb, Sčítání lidu, Křest, Křest dospělého, Biřmování, Kremační obřad, Úmrtí, Emigrace, První přijímání, Ukončení studia, Imigrace, Naturalizace, Vysvěcení, Dědické řízení, Odchod do důchodu, Závěť | Kasta, Tělesný popis, Vzdělání, Národnost, Počet dětí, Počet sňatků, Povolání, Majetek, Náboženství, Bydliště, Číslo sociálního pojištění, Titul |
| Rodina | Anulování, Sčítání lidu, Rozvod, Podaný rozvod, Zasnoubení, Oznámení sňatku, Manželská smlouva, Sňatkový licenční list, Sňatek, Manželské ujednání                                                                                        | Počet dětí, Bydliště                                                                                      |

Nabídky **Přidat událost** a **Přidat fakt** zobrazují pouze typy povolené pro daný záznam. Volba typu okamžitě vytvoří řádek a otevře vložený rychlý editor s datem a popisem (události) nebo hodnotou (fakta). Řádek má odznaky příloh, **Otevřít na kartě** a tlačítko pro odebrání. Úplná karta faktu je místo, kde nastavíte místo, adresu, příčinu, agenturu, náboženskou příslušnost, údaje o adopci a přílohy.

## Úplná karta faktu

- Typ se zobrazuje jako popisek a po vytvoření ho nelze změnit.
- **Nestalo se** popírá tvrzení o události (například `NO DEAT`). Nabízí se u typů událostí.
- **Hodnota** obsahuje popis nebo hodnotu atributu.
- **Související rodina** propojí událost Adopce, Narození nebo Křest s rodinou. Událost Adopce má také **Adoptován kým** (Otec, Matka, Oba) a **Formulaci adopce**.
- **Datum** používá editor data popsaný níže.
- **Místo** zobrazuje propojené místo a může ho otevřít, odpojit, vytvořit nové místo podle názvu nebo připojit existující místo.
- **Příčina**, **Agentura** a **Náboženská příslušnost** jsou volné textové údaje.
- **Adresa** je soukromá adresa faktu (viz [Místa, adresy a kontakty](places.md)).
- **Poznámky**, **Citace pramenů**, **Média**, **Kontakty** a **Úkoly** jsou sekce příloh faktu.
- **Smazat** fakt odstraní.

## Data

Každé datum používá jeden editor: textové pole, výběr **Typ data** a ovládací prvek kalendáře. Výběr typu nabízí Přesné, Kolem, Před, Po, Mezi, Od–do, Odhadované a Vypočtené. Mezi a Od–do zobrazují pole pro začátek a konec. Ovládací prvek kalendáře nabízí gregoriánský, juliánský, francouzský republikánský a hebrejský kalendář plus každý vlastní kalendář importovaný ze souboru GEDCOM; datum má jeden kalendář pro celou svou hodnotu, včetně obou mezí rozsahu.

- Textové pole přijímá strukturovaná číselná data: rok, rok a měsíc, regionální pořadí den/měsíc/rok operačního systému nebo data ISO. Data mimo gregoriánský kalendář používají kódy měsíců daného kalendáře. Cokoli jiného se odmítne s nápovědou **Neplatné datum** a předchozí hodnota se zachová.
- Pro gregoriánská data je k dispozici vyskakovací kalendář; má navigaci po měsících a letech, **Dnes** a **Vymazat**. Textové pole negregoriánského data se vymaže úpravou jeho textu.
- Volné textové fráze, denní časy, dvojitá léta a data před naším letopočtem se neukládají.
- Datum bez hodnoty a bez zvoleného typu se neuloží; vymazání všech částí datum odstraní.

## Adresa

Fakt má nejvýše jednu soukromou adresu: víceřádkové pole **Adresa** plus Město, Stát / region, PSČ a Země. Vymazání všech polí adresy a uložení adresu odstraní. Neexistuje samostatný seznam ani karta adres; adresa osoby je fakt o bydlišti.
