---
source-hash: 6de3c8772b39
---

# Server MCP a externí agenti

Jakýkoli klient MCP — Claude Desktop, Cursor, programovací agenti — může číst a upravovat váš strom. Stejný binární soubor Electronu běží jako server MCP bez grafického rozhraní přes stdio.

## Spuštění serveru

Spusťte Dóru s `--mcp-server` následovaným absolutní cestou k projektu:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Cesta musí již existovat, pokud nechcete na této cestě vytvořit nový prázdný projekt. Použijte úplnou cestu k nainstalovanému binárnímu souboru, protože `doru` nemusí být na vaší `PATH`:

| Platforma            | Příkaz                                                                |
| -------------------- | ---------------------------------------------------------------------- |
| macOS                | `/Applications/Doru.app/Contents/MacOS/Doru --mcp-server /path/family.doru` |
| Linux (AppImage)     | `~/Applications/Doru.AppImage --mcp-server /path/family.doru`          |
| Linux (Flatpak)      | `flatpak run org.doru.doru --mcp-server /path/family.doru`             |
| Windows (Scoop)      | `%USERPROFILE%\scoop\apps\doru\current\doru.exe --mcp-server C:\path\family.doru` |

Server je **bez grafického rozhraní a bezstavový**: žádné okno, žádná ikona v docku, žádné chatové relace. Otevře soubor `.doru` přímo, komunikuje přes JSON-RPC po stdio a skončí, když se klient odpojí. Používá dočasný profil uživatelských dat, který se při čistém ukončení odstraní (pokud není nastavena `DORU_USER_DATA`), takže nikdy nekoliduje s běžícím grafickým profilem. Standardní výstup nese protokol; protokoly jdou na standardní chybový výstup. Pokud klient server nedokáže spustit, spusťte příkaz v terminálu, abyste viděli chybu.

## Konfigurace klienta

Nasměrujte klienta MCP na binární soubor a cestu k projektu:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": ["--mcp-server", "/Users/you/FamilyHistory/family.doru"]
    }
  }
}
```

Na Linuxu a Windows použijte pro `"command"` příslušný příkaz z tabulky výše. Podporován je pouze transport stdio; server neposkytuje žádné zdroje ani prompty.

## Nástroje

Server poskytuje stejné nástroje jako chat v aplikaci:

| Nástroj            | Co dělá                                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `tree_query`       | Hledá osoby podle jména, pohlaví, faktů a dat, se stránkováním; vrací kompaktní shrnutí                    |
| `tree_get`         | Přečte jednu osobu se jmény, fakty a rodinami                                                              |
| `tree_stats`       | Vrátí počty osob a rodin                                                                                   |
| `person_add`       | Přidá samostatnou osobu se jmény a pohlavím                                                                |
| `person_update`    | Změní pohlaví, upraví nebo přidá jména nebo smaže jména                                                    |
| `tree_add_relative`| Vytvoří nebo propojí dítě, manžela/manželku, rodiče nebo sourozence; při více možnostech zvolí rodinu       |
| `family_get`       | Přečte jednu rodinu s partnery, dětmi, vztahy a fakty                                                      |
| `family_update`    | Odebere partnery nebo děti nebo změní typ vztahu dítěte                                                    |
| `fact_add`         | Přidá životní událost nebo atribut osobě nebo rodině; přijímá volně psaný text data                        |
| `fact_update`      | Upraví existující fakt; vynechaná pole si ponechají hodnoty                                                |
| `fact_delete`      | Smaže fakt z jeho osoby nebo rodiny                                                                        |

Názvy nástrojů zůstávají v angličtině bez ohledu na jazyk rozhraní. Argumenty nástrojů se před spuštěním validují; mnoho nástrojů vyžaduje přesná id z předchozího výsledku `tree_query`, `tree_get` nebo `family_get`. Pokrytí je omezeno na osoby, jména, rodiny a fakta: poznámky, prameny, citace, média, místa, adresy, archivy a úkoly nelze prostřednictvím nástrojů MCP upravovat.

## Souběžnost, živé načítání a zpět

Na stejný soubor může ukazovat libovolný počet klientů současně, vedle otevřeného okna Dóru. SQLite serializuje zapisovatele; zápis krátce počká (až 5 sekund), když je jiný zapisovatel zaneprázdněn, a selže, pokud soubor zůstane zaneprázdněný déle. Otevřené okno Dóru sleduje soubor projektu a znovu načte strom, když do něj externí klient zapíše.

Každý pomocný proces má vlastní historii zpět v paměti, takže úpravy provedené prostřednictvím externích klientů MCP nebo agentů ACP se **ne** obnoví zpět/znovu okna desktopu; v otevřeném okně jsou vidět díky živému načítání. Přepis chatu se externími klienty neaktualizuje.

## Agenti ACP

Agent ACP nastavený v **Nastavení → Poskytovatel AI** používá stejný mechanismus: Dóru spustí tohoto pomocníka `--mcp-server` a předá ho agentovi, takže agent získá celou sadu nástrojů přes MCP. Viz [Poskytovatelé AI a modely](ai-providers.md) pro konfiguraci ACP.
