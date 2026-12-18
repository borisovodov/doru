---
source-hash: 6e3a6d3766eb
---

# Projekty, okna a odkazy

## Soubor projektu

Projekt je jediný soubor `.doru`: databáze SQLite. Fotky a skeny jsou obyčejné soubory ve složce `media/` vedle něj, vytvářené podle potřeby. Název souboru je název projektu; přejmenování nebo přesunutí souboru přejmenuje nebo přesune projekt. Na soubor projektu připadá jeden strom.

**Vytvořit nový projekt…** se zeptá na umístění a název (výchozí `Family Tree.doru`) a vytvoří tam nový, prázdný projekt. Existující soubory se nikdy nenahrazují: pokud je zvolený název již obsazený, Dóru požádá o jiný název a existující soubor ponechá nedotčený. **Otevřít projekt…** otevře existující soubor `.doru`. Otevření projektu, který je již otevřený v okně, zaostří toto okno místo otevření druhé kopie. Vytvoření a uložení projektu vyžaduje souborový systém s podporou pevných odkazů, například místní disk NTFS, APFS nebo ext4; jinak Dóru požádá o výběr jiné složky.

Úvodní stránka uvádí až deset nedávných projektů, nejnovější první. Záznam odeberete tlačítkem **Odebrat z nedávných**.

## Ukládání

U uloženého projektu neexistuje tlačítko Uložit, protože každá změna se ukládá průběžně:

- Přidávání, úprava a mazání záznamů a příloh se projeví okamžitě.
- Existující editory se uloží, když pole ztratí fokus. Opuštění karty nebo zavření okna nejprve vyřídí čekající změny; pokud se uložení nezdaří, karta nebo okno zůstane otevřené a můžete to zkusit znovu.
- Nové osoby, prameny, místa, archivy a úkoly se nezapisují, dokud nestisknete **Vytvořit**. Nový záznam, kterému chybí povinná hodnota, se zobrazí s chybou a při zavření bez opravy se zahodí.
- Mnoho akcí lze vrátit pomocí **Zpět**; viz [Klávesové zkratky](shortcuts.md).

**Uložit** (`⌘S`, `Ctrl+S` nebo tlačítko v záhlaví okna) se používá pouze pro projekt zahájený otevřením souboru GEDCOM. Takový projekt žije na dočasném místě se značkou `•` v názvu, dokud ho neuložíte: dialog Uložit se zeptá na nové umístění `.doru`, přesune tam projekt a jeho média a od té chvíle se projekt ukládá automaticky jako každý jiný. Existující soubory se nenahrazují; pokud je umístění již obsazené, zvolte jiný název.

## Okna

Každý projekt se otevírá ve vlastním okně. **Nové okno** (`⌘⇧N`, `Ctrl+Shift+N`) otevře další úvodní stránku bez zavření aktuálního projektu. Zavření posledního okna projektu na macOS nechá aplikaci běžet; opětovné otevření Dóru zobrazí úvodní stránku.

Otevřená okna projektů se při příštím spuštění obnoví. Seznam otevře pouze okna projektů — rozložení karet se neobnovuje. Na macOS Dóru znovu vydává přístup k nedávným souborům projektů pomocí security-scoped bookmarks, takže nedávné projekty se spolehlivě otevřou i v sandboxovaných buildech.

## Soubory a odkazy

- **Přidružení souborů.** Otevření souboru `.doru` ze správce souborů spustí Dóru (nebo zaostří běžící okno) a otevře projekt. Soubory `.ged` a `.gdz` se otevírají stejně a zahájí import (viz níže). Na Windows nainstalovaném pomocí Scoop jsou přidružení souborů volitelná: jednou importujte soubor `install-associations.reg` ze složky aplikace Scoop a zaregistrujte je.
- **Odkazy `doru://`.** Aplikace registruje schéma URL `doru://`, takže odkaz `doru://open?path=…` otevře projekt — nebo importuje soubor `.ged`/`.gdz` — i když aplikace ještě neběží.

Pro odkazy `doru://`:

- Cesta musí být **absolutní** a **URL-kódovaná** (`%20` pro mezery a tak dále), například `doru://open?path=%2FUsers%2Fyou%2FFamily.doru`.
- Pokud aplikace neběží, odkaz ji spustí a projekt hned otevře. Pokud aplikace již běží, projekt se otevře v běžící instanci — druhá instance se nikdy nespustí a již otevřené okno projektu získá fokus.
- Odkazy fungují jen pro typy souborů, které aplikace otevírá přímo: projekty `.doru` a soubory GEDCOM `.ged`/`.gdz`.

Na macOS odešle odkaz z terminálu nebo z jiných aplikací `open "doru://open?path=…"`; na Linuxu totéž dělá `xdg-open`.

## Otevírání souborů GEDCOM

Dóru importuje soubory GEDCOM 5.x a 7.0 (`.ged`) a archivy GEDZIP (`.gdz`), když je otevřete ze správce souborů, předáte je na příkazové řádce nebo je otevřete přes odkaz `doru://`. Import vytvoří nový, dosud neuložený projekt pojmenovaný podle importovaného souboru; jeho okno zobrazuje značku `•` a tlačítko **Uložit**. Uložte ho jako `.doru`, jak je popsáno výše.

Import je mapování do vlastního modelu Dóru, nikoli kopie bit po bitu: pole a data výrobců, která Dóru nemodeluje, se přeskočí. Média v archivu GEDZIP, místní soubory vedle souboru `.ged` (ve stejné složce) a běžné URL `http(s)` se zkopírují nebo stáhnou do složky `media/` projektu, pokud jde o obrázky JPEG nebo AVIF. Nepodporované soubory se zaznamenají do protokolu a přeskočí; neúspěšné vzdálené stažení zůstane jako externí mediální odkaz se zástupným obrázkem.
