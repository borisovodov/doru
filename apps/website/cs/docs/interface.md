---
source-hash: edfd6a52d6b0
---

# Okno aplikace

Okno Dóru je pracovní plocha: jeden projekt, levý panel aktivit a postranní panel, oblast editoru s kartami a panel Chat s agentem napravo.

## Záhlaví okna a nabídky

- Záhlaví okna zobrazuje název projektu (název souboru `.doru` bez přípony). Dosud neuložený importovaný projekt zobrazuje název importovaného souboru se značkou `•`.
- **Zpět** a **Vpřed** procházejí historií navigace okna.
- **Uložit** se zobrazuje pouze u dosud neuloženého importovaného projektu.
- **Přepnout chat s agentem AI** zobrazí nebo skryje panel chatu.
- Na macOS má aplikace nativní panel nabídek. Na Linuxu a Windows jsou stejné příkazy **Soubor**, **Úpravy** a **Zobrazení** za tlačítkem **Nabídka** v záhlaví okna.

## Panel aktivit a postranní panel

Levý pruh obsahuje pohledy. Kliknutím na pohled ho otevřete; postranní panel vedle pruhu uvádí záznamy daného pohledu.

- **Rodokmen** — plátno stromu. Vyplňuje oblast editoru, takže postranní panel je skrytý, dokud je aktivní.
- **Osoby** — všechny osoby; otevře kartu editoru osoby.
- **Rodiny** — všechny rodiny; otevře kartu editoru rodiny.
- **Místa** — všechna místa; otevře kartu editoru místa.
- **Úkoly** — všechny úkoly; otevře kartu editoru úkolu.
- **Prameny** — přepíná mezi **Prameny** a **Archivy**; otevře kartu editoru pramene nebo archivu.
- **Média** — mediální knihovna; otevře kartu editoru média.
- **Nastavení** — ozubené kolečko dole otevře kartu Nastavení.

Postranní panel a panel Chat s agentem lze zvětšovat tažením oddělovače mezi panely.

## Karty

Vše, co není pohledem v postranním panelu, se otevírá jako karta v oblasti editoru: editory osoby, rodiny, faktu, pramene, místa, archivu, úkolu a média, plus **Rodokmen**, **Nastavení** a **Oznámení třetích stran**. Karty zůstávají živé, když mezi nimi přepínáte. Zavřete kartu tlačítkem pro zavření, prostředním kliknutím nebo `⌘W` / `Ctrl+W`; přetažením karty změňte jejich pořadí. Přepínání karet se zaznamenává do historie navigace okna, takže **Zpět** a **Vpřed** se vracejí na dříve navštívené karty.

Když jsou všechny karty zavřené, oblast editoru zobrazuje střídající se ukázku klávesových zkratek. Úvodní stránka (Vytvořit nový projekt, Otevřít projekt a seznam nedávných projektů) se zobrazuje v okně bez projektu.

## Historie navigace

Každé navštívené místo — aktivní karta a u karty stromu osoba ve fokusu — se zaznamenává do jedné historie na úrovni okna. Tlačítka Zpět a Vpřed v záhlaví okna, jejich zkratky i dvojklik na kartu stromu pro opětovné zaostření používají stejnou historii. Přepínání karet a zaostření osoby přidávají záznamy; zavřená karta se při navigaci zpět přeskočí.

## Jazyk a data

Jazyk rozhraní se řídí operačním systémem; v aplikaci není nastavení jazyka. Dóru je dodáváno v 17 jazycích. Regionální preference pro pořadí čísel v datu a oddělovač také pocházejí z locales operačního systému, i když je jazyk rozhraní angličtina.

## Nastavení

Karta **Nastavení** má čtyři sekce: **Poskytovatel AI**, **Motiv**, **Diagnostika** a **O aplikaci**. Viz [Nastavení](settings.md).
