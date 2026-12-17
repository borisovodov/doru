---
source-hash: 2940599328bc
---

# Klávesové zkratky

Dóru se řídí obvyklými konvencemi editorů: na macOS zkratky používají ⌘, na Linuxu a Windows Ctrl; Shift a Alt/Option (⌥) jsou všude stejné. Kombinace zkratek (s ⌘/Ctrl/Alt) fungují odkudkoli, včetně textových polí a vstupu chatu; prosté psaní nikdy zkratku nespustí.

## Projekty

| Akce                    | macOS   | Linux / Windows   |
| ----------------------- | ------- | ----------------- |
| Nový projekt…           | `⌘N`    | `Ctrl+N`          |
| Nové okno               | `⌘⇧N`   | `Ctrl+Shift+N`    |
| Otevřít projekt…        | `⌘O`    | `Ctrl+O`          |
| Uložit (neuložené importy) | `⌘S`    | `Ctrl+S`          |
| Otevřít nastavení       | `⌘,`    | `Ctrl+,`          |

## Navigace

| Akce           | macOS   | Linux / Windows |
| -------------- | ------- | --------------- |
| Zpět           | `⌘[`    | `Alt+←`         |
| Vpřed          | `⌘]`    | `Alt+→`         |
| Přepnout chat s agentem AI | `⌘⌥B`  | `Ctrl+Alt+B`    |

Zpět a Vpřed procházejí historií navigace okna: aktivní kartu plus u karty stromu osobu ve fokusu.

## Karty

| Akce              | macOS      | Linux / Windows         |
| ----------------- | ---------- | ----------------------- |
| Zavřít kartu      | `⌘W`       | `Ctrl+W`                |
| Další karta       | `⌘⇧]` / `Ctrl+Tab` | `Ctrl+Tab` / `⌘⇧]` |
| Předchozí karta   | `⌘⇧[` / `Ctrl+Shift+Tab` | `Ctrl+Shift+Tab` / `⌘⇧[` |
| Přepnout na kartu 1–9 | `⌘1`…`⌘9`  | `Ctrl+1`…`Ctrl+9`       |

Zkratky pro další a předchozí kartu fungují na všech platformách: přijímají se jak dvojice `Ctrl+Tab`, tak dvojice `⌘⇧]` / `⌘⇧[`. Přepínání karet se na koncích zacyklí. `⌘9` (`Ctrl+9`) skočí na poslední kartu, i když je otevřeno méně než devět karet; číslo za poslední kartou také skončí na poslední kartě.

## Úpravy

| Akce     | macOS   | Linux / Windows |
| -------- | ------- | --------------- |
| Zpět     | `⌘Z`    | `Ctrl+Z`        |
| Znovu    | `⌘⇧Z`   | `Ctrl+Shift+Z`  |

Každá změna stromu provedená v okně — včetně úprav z chatu v aplikaci s místním poskytovatelem nebo poskytovatelem kompatibilním s OpenAI — je jeden krok, který lze vrátit zpět. Import souboru GEDCOM a vytvoření projektu nelze vrátit zpět a uložení neuloženého importu vynuluje historii. Úpravy provedené chatem s agentem ACP nebo externím klientem MCP běží v samostatném pomocném procesu a nelze je vrátit pomocí zpět/znovu okna. Historie zpět je v paměti a ztratí se při zavření projektu nebo restartování aplikace.

## Plátno a nabídky

- Na plátně `Enter` nebo `Space` vybere kartu nebo rodinnou linii ve fokusu a `Escape` vymaže výběr. V konceptové kartě `Enter` nebo `Space` zahájí úpravy a `Escape` je zruší.
- Nabídky podporují šipky, `Home`/`End`, `Enter`/`Space`, `ArrowRight` pro otevření podnabídky a `ArrowLeft`/`Escape` pro zavření.
- Vyskakovací kalendáře se zavírají pomocí `Escape`; nabídka kalendářního systému podporuje navigaci šipkami.
- Přetahování karet se zruší pomocí `Escape`.

## Během psaní

- **Chat**: `Enter` odešle zprávu; `Shift+Enter` vloží nový řádek.
- **Poznámky**: stiskněte **Přidat poznámku** pro přidání poznámky; `Enter` v poli poznámek ji neodešle.

## Standardní položky nabídek

Na macOS nativní nabídky **Soubor**, **Úpravy**, **Zobrazení**, **Aplikace** a **Okno** nabízejí standardní položky a akcelerátory platformy pro úpravy, okno a aplikaci (kopírovat, vyjmout, vložit, vybrat vše, přiblížit, oddálit, obnovit zvětšení, celá obrazovka, znovu načíst, vývojářské nástroje, minimalizovat, zavřít okno, ukončit). Na Linuxu a Windows se stejné příkazy objevují v tlačítku **Nabídka** v okně; kopírování, vyjmutí, vložení a vybrat vše také fungují prostřednictvím obvyklých zkratek pro úpravy textu, zatímco samotná okna se zavírají ovládacími prvky okna operačního systému.

Prázdná stránka editoru (zobrazená, když jsou všechny karty zavřené) zobrazuje střídající se ukázku pěti zkratek jako připomínku; otevřete a zavřete kartu, abyste viděli jinou sadu.
