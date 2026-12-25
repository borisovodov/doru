---
source-hash: b0a5b0c0cfbd
---

# Řešení problémů

## Projekty a soubory

- **Projekt `.doru` ze staršího buildu se odmítá otevřít** — před 1.0 se schéma projektu mění bez migrací, takže soubory zapsané jiným buildem nejsou srozumitelné. Otevřete projekt v buildu, který ho vytvořil, nebo obnovte zálohu vytvořenou aktuálním buildem. Důvod se zobrazí v dialogu chyby a zapíše do protokolu.
- **Projekt nelze po havárii otevřít** — odsuňte poškozený soubor `.doru` a případný zbývající žurnál (`*.doru-journal`) stranou a obnovte zálohu. Otevření projektu jednou v Dóru umožní SQLite vrátit zpět neškodný zbývající žurnál. Viz [Data, soukromí a zálohy](data-backups.md).
- **Nedávný projekt zmizel** — nedávný záznam, jehož soubor již nelze přečíst, se tiše odstraní; když selže otevření z výběru souborů, zobrazí se dialog chyby. Zkontrolujte, že soubor stále existuje a je čitelný.
- **Soubor GEDCOM se neotevře** — otevřete ho ze správce souborů nebo odkazem `doru://open?path=…`. Přímo se otevírají pouze soubory `.doru`, `.ged` a `.gdz`; jiné přípony se ignorují.

## Poskytovatelé AI a chat

- **„Poskytovatel AI není nastaven. Otevřete Nastavení a nakonfigurujte ho.“** — otevřete Nastavení (ikona ozubeného kola na panelu aktivit) a zvolte poskytovatele. Pro Dóru AI stiskněte **Stáhnout**; pro Ollamu nebo LM Studio spusťte místní server, načtěte modely a vyberte model; pro vlastní endpoint zadejte základní URL (a klíč, pokud je potřeba); pro ACP zadejte příkaz agenta.
- **Dóru AI nelze stáhnout** — zkontrolujte připojení a volné místo na disku (model má asi 6 GB). Stahování naváže tam, kde skončilo. Na počítači s méně než 16 GB RAM je tlačítko Stáhnout zakázané. Pokud hotový soubor neprojde kontrolou integrity, zkuste stahování znovu; pomocí **Odebrat model** odstraňte poškozenou kopii.
- **„Dóru AI zatím není stažen“** — stáhněte model v Nastavení nebo zvolte jiného poskytovatele.
- **Připojení k Ollamě nebo LM Studiu selhává** — vyberte předvolbu a zkontrolujte, že místní server běží na výchozí adrese (`http://localhost:11434/v1` pro Ollamu, `http://localhost:1234/v1` pro LM Studio). Stiskněte **Načíst modely od poskytovatele**; klíč API není potřeba.
- **Poskytovatel odmítá klíč API, model nebo adresu** — zkontrolujte klíč, název modelu a základní URL v Nastavení; pomocí **Otestovat připojení** zkontrolujte konfiguraci.
- **Agent ACP se nespustí nebo neodpovídá** — zkontrolujte **Příkaz agenta** a **Argumenty** v Nastavení. Příkaz musí být spustitelný a handshake musí skončit do minuty. Chyby se zobrazí v chatu a zapíší do protokolu.
- **Agent změnil něco, co jsem nechtěl** — vraťte to pomocí `⌘Z` / `Ctrl+Z` u poskytovatelů v chatu aplikace. Úpravy agenta ACP a externího klienta MCP nelze z okna vrátit zpět; viz [Server MCP a externí agenti](mcp.md).

## Nastavení a motivy

- **`settings.json` byl resetován** — syntaktická chyba nebo neznámý klíč způsobí, že Dóru soubor nahradí prázdnou šablonou a zapíše varování do protokolu. Znovu vytvořte nastavení; pro validaci použijte schéma na `https://doru.family/settings.json`. Viz [Konfigurační soubory](configuration.md).
- **Můj motiv zmizel nebo se neaplikuje** — zkontrolujte, že soubor je prostý JSON (bez komentářů), odpovídá schématu motivu a má příponu `.json`. Neplatné soubory motivů se přeskočí a zaznamenají; zkontrolujte protokol pomocí **Otevřít soubor protokolu** v Nastavení. Viz [Motivy](themes.md).

## Média

- **Přidání fotografie nic nedělá** — Dóru přijímá z vašeho počítače pouze obrázky JPEG a AVIF do 100 MB a 100 megapixelů; animované soubory AVIF se odmítají. Nepodporované soubory se zaznamenají do protokolu a přeskočí.
- **Přidání média z odkazu selhává** — použijte přímý odkaz `http(s)` na obrázek JPEG nebo AVIF. Neúspěšná stažení a nepodporovaný obsah se odmítnou s chybou.
- **Fotografie ve složce projektu chybí** — mediální soubory žijí ve složce `media/` vedle souboru `.doru`. Obnovte je ze zálohy; mediální záznam, jehož soubor chybí, zobrazuje zástupný obrázek.
- **Vrácení zpět neobnovilo smazaný soubor fotografie** — vrácení zpět obnoví záznam v databázi, ale smazaná místní kopie souboru se neobnoví. Obnovte ji ze zálohy.

## Protokoly a hlášení problému

Protokol otevřete pomocí **Nastavení → Diagnostika → Otevřít soubor protokolu**. Protokol žije v `doru.log` ve složce s daty aplikace, při 5 MB se otáčí na `doru.old.log` a ve výchozím nastavení používá podrobnost `warn`; nastavte `DORU_LOG_LEVEL=trace|debug|info|warn|error`, chcete-li více podrobností.

Když externí nástroj selže (například ACP agent, který se nespustí nebo neodpoví), protokol obsahuje omezený konec jeho diagnostického výstupu i při výchozí úrovni; `DORU_LOG_LEVEL=debug` zaznamenává celý proud stderr. Diagnostika serveru MCP jde pro externí klienty na standardní chybový výstup a pomocník spuštěný z chatu také připisuje varování a chyby do `doru.log`. Protokoly mohou obsahovat cesty k souborům a výstup nástrojů, proto je před sdílením zkontrolujte.

Pokud problém přetrvává, nahlaste ho s kroky k reprodukci, verzí aplikace z **Nastavení → O aplikaci** a příslušnými řádky protokolu na [github.com/borisovodov/doru/issues](https://github.com/borisovodov/doru/issues).
