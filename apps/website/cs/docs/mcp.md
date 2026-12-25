---
source-hash: ff90133e8c74
---

# Server MCP a externí agenti

Libovolný MCP klient — Claude Desktop, OpenCode, Cursor, programovací agenti — může číst a upravovat váš strom. Dóru dodává malý headless MCP server jako obyčejný Node vstupní bod; klient ho spustí nainstalovaným spustitelným souborem Dóru v Node režimu, takže není potřeba samostatná instalace Node.js, okno ani proces Chromium.

## Spuštění serveru

Nasměrujte klienta na nainstalovaný spustitelný soubor, vestavěný vstup `mcp.js` a absolutní cestu k projektu a nastavte `ELECTRON_RUN_AS_NODE=1`, aby se spustitelný soubor choval jako Node a nespustil aplikaci:

| Platforma | Spustitelný soubor | Vstup MCP |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru`                              | `/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js`        |
| Linux (AppImage)    | `~/Applications/Doru.AppImage`                                            | `~/.config/Doru/mcp/mcp.js`                                                 |
| Linux (Flatpak)     | `flatpak`                                                                 | `~/.var/app/org.doru.doru/config/Doru/mcp/mcp.js`                           |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe`                          | `%USERPROFILE%\scoop\apps\doru\current\resources\app.asar\out\main\mcp.js`  |

Cesta k projektu musí už existovat, pokud nechcete vytvořit nový prázdný projekt na této cestě. Používejte úplné cesty, protože `doru` nemusí být v `PATH`. V AppImage a Flatpak otevřete Dóru jednou po instalaci nebo aktualizaci: spuštění aplikace zkopíruje aktuální samostatný vstup MCP do uživatelského datového adresáře z tabulky.

Server je **headless a bez stavu**: bez okna, ikony v doku, profilu prohlížeče a chatových relací. Otevírá soubor `.doru` přímo, mluví JSON-RPC přes stdio a při odpojení klienta skončí. Nikdy nekoliduje s běžícím GUI profilem. Standardní výstup nese protokol; logy jdou na standardní chybový výstup. Pokud klient server nespustí, spusťte příkaz v terminálu:

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Doru.app/Contents/MacOS/Doru" \
  "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js" \
  "/Users/you/FamilyHistory/family.doru"
```

## Konfigurace klienta

Pro klienty s klasickým formátem `mcpServers` (Claude Desktop, Cursor, …) použijte spustitelný soubor a vstup z tabulky:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": [
        "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js",
        "/Users/you/FamilyHistory/family.doru"
      ],
      "env": { "ELECTRON_RUN_AS_NODE": "1" }
    }
  }
}
```

Pro OpenCode přidejte server do `mcp.servers` a předejte proměnnou přes `environment`:

```json
{
  "mcp": {
    "servers": {
      "doru": {
        "type": "local",
        "command": [
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\doru.exe",
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\resources\\app.asar\\out\\main\\mcp.js",
          "D:\\FamilyHistory\\family.doru"
        ],
        "environment": { "ELECTRON_RUN_AS_NODE": "1" },
        "protocol": "legacy"
      }
    }
  }
}
```

V Linuxu a Windows použijte odpovídající spustitelný soubor a vstup z tabulky výše. V Linux Flatpak spusťte `flatpak run --env=ELECTRON_RUN_AS_NODE=1 org.doru.doru <entry> <project>`. Podporován je jen transport stdio; server neposkytuje prostředky ani výzvy.

## Nástroje

Server poskytuje stejné nástroje jako chat v aplikaci:

| Nástroj            | Co dělá                                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `query_persons`       | Hledá osoby podle jména, pohlaví, faktů a dat, se stránkováním; vrací kompaktní shrnutí                    |
| `get_person`         | Přečte jednu osobu se jmény, fakty a rodinami                                                              |
| `get_stats`       | Vrátí počty osob a rodin                                                                                   |
| `add_person`       | Přidá samostatnou osobu se jmény a pohlavím                                                                |
| `update_person`    | Změní pohlaví, upraví nebo přidá jména nebo smaže jména                                                    |
| `add_relative`| Vytvoří nebo propojí dítě, manžela/manželku, rodiče nebo sourozence; při více možnostech zvolí rodinu       |
| `get_family`       | Přečte jednu rodinu s partnery, dětmi, vztahy a fakty                                                      |
| `update_family`    | Odebere partnery nebo děti nebo změní typ vztahu dítěte                                                    |
| `add_fact`         | Přidá životní událost nebo atribut osobě nebo rodině; přijímá volně psaný text data                        |
| `update_fact`      | Upraví existující fakt; vynechaná pole si ponechají hodnoty                                                |
| `delete_fact`      | Smaže fakt z jeho osoby nebo rodiny                                                                        |

Názvy nástrojů zůstávají v angličtině bez ohledu na jazyk rozhraní. Argumenty nástrojů se před spuštěním validují; mnoho nástrojů vyžaduje přesná id z předchozího výsledku `query_persons`, `get_person` nebo `get_family`. Pokrytí je omezeno na osoby, jména, rodiny, fakta a místa připojená k faktům: poznámky, prameny, citace, média, adresy, archivy a úkoly nelze prostřednictvím nástrojů MCP upravovat.

## Souběžnost, živé načítání a zpět

Na stejný soubor může ukazovat libovolný počet klientů současně, vedle otevřeného okna Dóru. SQLite serializuje zapisovatele; zápis krátce počká (až 5 sekund), když je jiný zapisovatel zaneprázdněn, a selže, pokud soubor zůstane zaneprázdněný déle. Otevřené okno Dóru sleduje soubor projektu a znovu načte strom, když do něj externí klient zapíše.

Každý pomocný proces má vlastní historii zpět v paměti, takže úpravy provedené prostřednictvím externích klientů MCP nebo agentů ACP se **ne** obnoví zpět/znovu okna desktopu; v otevřeném okně jsou vidět díky živému načítání. Přepis chatu se externími klienty neaktualizuje.

## Agenti ACP

ACP agent nakonfigurovaný v **Nastavení → Poskytovatel AI** používá stejný mechanismus: Dóru spustí tento Node MCP vstup s `ELECTRON_RUN_AS_NODE=1` a předá ho agentovi, takže agent získá celou sadu nástrojů přes MCP. Konfiguraci ACP najdete v [Poskytovatelé AI a modely](ai-providers.md).
