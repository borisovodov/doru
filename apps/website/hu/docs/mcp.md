---
source-hash: ff90133e8c74
---

# MCP-kiszolgáló és külső ügynökök

Bármely MCP-kliens — Claude Desktop, OpenCode, Cursor, programozó ügynökök — olvashatja és szerkesztheti a családfáját. A Dóru egy kis headless MCP-kiszolgálót szállít egyszerű Node-belépőként; a kliens a telepített Dóru futtatható fájllal Node módban indítja, így nincs szükség külön Node.js-telepítésre, ablakra vagy Chromium-folyamatra.

## A kiszolgáló indítása

Irányítsa a klienst a telepített futtatható fájlra, a mellékelt `mcp.js` belépőre és a projekt abszolút útvonalára, és állítsa be az `ELECTRON_RUN_AS_NODE=1` értéket, hogy a futtatható fájl Node-ként fusson, ne az asztali alkalmazást indítsa:

| Platform | Futtatható fájl | MCP-belépő |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru`                              | `/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js`        |
| Linux (AppImage)    | `~/Applications/Doru.AppImage`                                            | `~/.config/Doru/mcp/mcp.js`                                                 |
| Linux (Flatpak)     | `flatpak`                                                                 | `~/.var/app/org.doru.doru/config/Doru/mcp/mcp.js`                           |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe`                          | `%USERPROFILE%\scoop\apps\doru\current\resources\app.asar\out\main\mcp.js`  |

A projekt útvonalának már léteznie kell, hacsak nem új üres projektet akar ott létrehozni. Használjon teljes útvonalakat, mert a `doru` nincs feltétlenül a `PATH`-ban. AppImage és Flatpak esetén telepítés vagy frissítés után nyissa meg egyszer a Dórut: az asztali indítás a táblázatban látható felhasználói adatkönyvtárba másolja az aktuális önálló MCP-belépőt.

A kiszolgáló **headless és állapot nélküli**: nincs ablak, dokkikon, böngészőprofil vagy csevegőmunkamenet. Közvetlenül megnyitja a `.doru` fájlt, JSON-RPC-t beszél stdio fölött, és kilép, amikor a kliens lecsatlakozik. Soha nem ütközik futó GUI-profillal. A standard kimenet a protokollt hordozza; a naplók a standard hibaüzenetre mennek. Ha a kliens nem tudja elindítani a kiszolgálót, futtassa a parancsot terminálban:

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Doru.app/Contents/MacOS/Doru" \
  "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js" \
  "/Users/you/FamilyHistory/family.doru"
```

## Kliens konfigurációja

A klasszikus `mcpServers` formátumot használó kliensekhez (Claude Desktop, Cursor, …) használja a táblázat futtatható fájlját és belépőjét:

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

Az OpenCode-hoz adja hozzá a kiszolgálót a `mcp.servers` alatt, és adja át a változót az `environment` mezőn keresztül:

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

Linuxon és Windowson használja a fenti táblázat megfelelő futtatható fájlját és belépőjét. Linux Flatpakon futtassa: `flatpak run --env=ELECTRON_RUN_AS_NODE=1 org.doru.doru <entry> <project>`. Csak a stdio átvitel támogatott; a kiszolgáló nem kínál erőforrásokat vagy promptokat.

## Eszközök

A kiszolgáló ugyanazokat az eszközöket teszi elérhetővé, mint az alkalmazásba
épített csevegés:

| Eszköz | Mit tesz |
| --- | --- |
| `query_persons` | Személyek keresése név, nem, tények és dátumok szerint, lapozással; tömör összefoglalókat ad vissza |
| `get_person` | Egy személy olvasása nevekkel, tényekkel és családokkal |
| `get_stats` | Személy- és családszámok visszaadása |
| `add_person` | Önálló személy hozzáadása nevekkel és nemmel |
| `update_person` | Nem módosítása, nevek szerkesztése vagy hozzáadása, illetve nevek törlése |
| `add_relative`| Gyermek, házastárs, szülő vagy testvér létrehozása vagy kapcsolása; család kiválasztása, ha több van |
| `get_family` | Egy család olvasása partnerekkel, gyermekekkel, kapcsolatokkal és tényekkel |
| `update_family` | Partnerek vagy gyermekek eltávolítása, illetve gyermek kapcsolattípusának módosítása |
| `add_fact` | Életesemény vagy attribútum hozzáadása személyhez vagy családhoz; barátságos dátumszöveget fogad el |
| `update_fact` | Meglévő tény szerkesztése; a kihagyott mezők megtartják értéküket |
| `delete_fact` | Tény törlése annak személyéről vagy családjáról |

Az eszköznevek az UI nyelvétől függetlenül angolul maradnak. Az
eszközargumentumok futtatás előtt ellenőrzésre kerülnek; sok eszköz pontos
azonosítókat igényel egy korábbi `query_persons`, `get_person` vagy `get_family`
eredményéből. A lefedettség személyekre, nevekre, családokra, tényekre és a tényekhez kapcsolt helyekre
korlátozódik: jegyzetek, források, hivatkozások, média, címek, levéltárak
és feladatok nem szerkeszthetők MCP-eszközökkel.

## Egyidejűség, élő újratöltés és visszavonás

Bármennyi kliens mutathat ugyanarra a fájlra egyszerre, egy nyitott Dóru ablak
mellett. Az SQLite sorba állítja az írókat; egy írás rövid ideig (legfeljebb 5
másodpercig) vár, ha egy másik író foglalt, és sikertelen, ha a fájl tovább foglalt
marad. Egy nyitott Dóru ablak figyeli a projektfájlt, és újratölti a fát, amikor egy
külső kliens ír bele.

Minden segédfolyamatnak saját memóriabeli visszavonási előzménye van, így a külső
MCP-klienseken vagy ACP-ügynökökön keresztül végzett módosításokat **nem** állítja
vissza az asztali ablak visszavonás/újra funkciója; a nyitott ablakban élő
újratöltéssel láthatók. A csevegés átiratát a külső kliensek nem frissítik.

## ACP-ügynökök

A **Beállítások → AI-szolgáltató** alatt beállított ACP-ügynök ugyanezt a mechanizmust használja: a Dóru `ELECTRON_RUN_AS_NODE=1` értékkel indítja ezt a Node MCP-belépőt, és átadja az ügynöknek, így az teljes eszközkészletet kap MCP-n keresztül. Az ACP beállításait lásd: [AI-szolgáltatók és modellek](ai-providers.md).
