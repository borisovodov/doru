---
source-hash: 5842427b76e7
---

# Plátno rodokmenu

Strom se otevírá jako interaktivní plátno na kartě **Rodokmen**. Levý panel aktivit obsahuje seznamy záznamů; plátno zobrazuje příbuzné osoby ve fokusu kolem ní.

## Pohyb po plátně

- **Posouváním** táhněte pozadí nebo otáčejte kolečkem či gestem dvou prstů na trackpadu. **Přibližujte** pomocí `Ctrl`+kolečko (`Cmd`+kolečko na macOS) nebo gesta špetky. Tři tlačítka v levém dolním rohu oddalují, přibližují a **Přizpůsobit obrazovce**.
- **Znovu zaostřete** na osobu dvojklikem na její kartu nebo akcí **Zaměřit na osobu** na panelu nástrojů karty či v záhlaví editoru osoby. Pohled **Osoby** pouze otevře kartu editoru osoby.
- **Zpět** a **Vpřed** v záhlaví okna se vracejí na předchozí karty a pozice ve stromu.

## Co graf zobrazuje

- **Předci a potomci** se zobrazují společně: čtyři generace nad fokusem a čtyři pod ním.
- **Sourozenci a manželé/manželky** každé přímé osoby se zobrazují vedle její karty, do jedné úrovně. Pokud jsou další příbuzní mimo schéma, krátká šipka u okraje karty ukazuje jejich směr: nahoru — skrytí rodiče, dolů — skryté děti, do strany — skrytí sourozenci nebo manželé/manželky. Šipka je jen nápověda a nic neotevírá.
- Osoba s několika svazky nebo několika rodičovskými rodinami se zobrazuje s oddělenými rodinnými liniemi; každý svazek a každá rodičovská rodina se kreslí výslovně.
- Kliknutím na prázdnou část plátna vymažete výběr. Karty se rozmísťují automaticky a nelze je přetahovat; neexistuje nastavení sbalení/rozbalení.

## Karty

Každá karta zobrazuje hlavní fotografii osoby (nebo avatar s iniciálami, pokud fotografie není), její jméno, roky života (s `†`, když osoba zemřela) a malé odznaky s počtem poznámek, citovaných pramenů a médií. Levý okraj označuje otcovskou linii modře a mateřskou růžově. Akcentní rámeček označuje vybranou kartu a osobu ve fokusu.

## Přidávání příbuzných

Vyberte kartu a zobrazí se její panel nástrojů:

- **Přidat příbuzného** otevře nabídku s **Dítě**, **Manžel/ka**, **Rodič** a **Sourozenec**. Vedle osoby se objeví nová konceptová karta; napište jméno a příjmení, případně zvolte Žena nebo Muž, a potvrďte zaškrtnutím. Křížek koncept zahodí. **Manžel/ka** vždy vytvoří novou rodinu. Když dítěti, rodiči nebo sourozenci vyhovuje několik rodin, nabídka zobrazí podnabídku s konkrétní rodinou a navíc volbu nové rodiny, kde to má smysl.
- **Upravit** otevře úplný editor osoby jako kartu.
- **Zaměřit na osobu** umístí tuto osobu do středu grafu. Stejná akce je v záhlaví editoru osoby, kde také přepne na kartu **Rodokmen**.
- Mazání osoby probíhá v editoru osoby, nikoli z plátna.

Nový (prázdný) strom zobrazuje jednu konceptovou kartu s popiskem **Přidat první osobu**. Klikněte na ni (nebo stiskněte `Enter` či `Space`) pro otevření stejného malého formuláře; jeho uložením se vytvoří první osoba.

Pokud se uložení nezdaří, plátno vpravo dole zobrazí oznámení. Když se změna uložila, ale pohled se nepodařilo aktualizovat, oznámení nabídne **Zkusit znovu**.

## Rodinné linie

Kliknutím na rodinnou linii ji vyberete. Její panel nástrojů nabízí **Přidat do rodiny** a **Upravit rodinu**:

- **Přidat do rodiny** přidá dítě, když má rodina alespoň jednoho partnera, a přidá chybějícího manžela/manželku, když má rodina jednoho partnera a alespoň jedno dítě.
- **Upravit rodinu** otevře kartu editoru rodiny. Rodina bez partnerů zobrazuje pouze **Upravit rodinu**.

Viz [Rodiny](families.md) pro editor rodiny.

## Klávesnice

Karty lze fokusovat klávesnicí. `Enter` nebo `Space` vybere kartu ve fokusu, `Escape` vymaže výběr a dvojklik myší kartu znovu zaostří. Rodinné linie jsou fokusovatelná tlačítka s vlastní aktivací `Enter`/`Space`. V konceptové kartě `Enter` nebo `Space` zahájí úpravy a `Escape` je zruší. Delete a Backspace na plátně nejsou vázány.
