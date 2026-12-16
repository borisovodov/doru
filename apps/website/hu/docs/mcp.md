---
source-hash: 6de3c8772b39
---

# MCP-kiszolgáló és külső ügynökök

Bármely MCP-kliens — Claude Desktop, Cursor, kódoló ügynökök — olvashatja és
szerkesztheti a fáját. Ugyanaz az Electron bináris fej nélküli MCP-kiszolgálóként
fut stdio-n keresztül.

## A kiszolgáló indítása

Futtassa a Dóru-t `--mcp-server` paraméterrel, majd a projekt abszolút
útvonalával:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Az útvonalnak már léteznie kell, hacsak nem szeretne új üres projektet létrehozni
azon az útvonalon. Használja a telepített bináris teljes útvonalát, mert a `doru`
nem feltétlenül van a `PATH`-ban:

| Platform | Parancs |
| --- | --- |
| macOS | `/Applications/Doru.app/Contents/MacOS/Doru --mcp-server /path/family.doru` |
| Linux (AppImage) | `~/Applications/Doru.AppImage --mcp-server /path/family.doru` |
| Linux (Flatpak) | `flatpak run org.doru.doru --mcp-server /path/family.doru` |
| Windows (Scoop) | `%USERPROFILE%\scoop\apps\doru\current\doru.exe --mcp-server C:\path\family.doru` |

A kiszolgáló **fej nélküli és állapotmentes**: nincs ablak, nincs dock ikon,
nincsenek csevegési munkamenetek. Közvetlenül megnyitja a `.doru` fájlt, JSON-RPC-t
beszél stdio-n keresztül, és kilép, amikor a kliens leválik. Ideiglenes
felhasználói adatprofilt használ, amely tiszta kilépéskor törlődik (hacsak a
`DORU_USER_DATA` nincs beállítva), így soha nem ütközik egy futó GUI-profillal. A
standard kimenet a protokollt hordozza; a naplók a standard hibakimenetre mennek.
Ha egy kliens nem tudja elindítani a kiszolgálót, futtassa a parancsot egy
terminálban a hiba megtekintéséhez.

## Kliens konfigurációja

Irányítsa MCP-kliensét a binárisra és a projekt útvonalára:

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

Linuxon és Windowson használja a fenti táblázat megfelelő parancsát a
`"command"` értékeként. Csak a stdio átvitel támogatott; a kiszolgáló nem tesz
elérhetővé erőforrásokat vagy promptokat.

## Eszközök

A kiszolgáló ugyanazokat az eszközöket teszi elérhetővé, mint az alkalmazásba
épített csevegés:

| Eszköz | Mit tesz |
| --- | --- |
| `tree_query` | Személyek keresése név, nem, tények és dátumok szerint, lapozással; tömör összefoglalókat ad vissza |
| `tree_get` | Egy személy olvasása nevekkel, tényekkel és családokkal |
| `tree_stats` | Személy- és családszámok visszaadása |
| `person_add` | Önálló személy hozzáadása nevekkel és nemmel |
| `person_update` | Nem módosítása, nevek szerkesztése vagy hozzáadása, illetve nevek törlése |
| `tree_add_relative`| Gyermek, házastárs, szülő vagy testvér létrehozása vagy kapcsolása; család kiválasztása, ha több van |
| `family_get` | Egy család olvasása partnerekkel, gyermekekkel, kapcsolatokkal és tényekkel |
| `family_update` | Partnerek vagy gyermekek eltávolítása, illetve gyermek kapcsolattípusának módosítása |
| `fact_add` | Életesemény vagy attribútum hozzáadása személyhez vagy családhoz; barátságos dátumszöveget fogad el |
| `fact_update` | Meglévő tény szerkesztése; a kihagyott mezők megtartják értéküket |
| `fact_delete` | Tény törlése annak személyéről vagy családjáról |

Az eszköznevek az UI nyelvétől függetlenül angolul maradnak. Az
eszközargumentumok futtatás előtt ellenőrzésre kerülnek; sok eszköz pontos
azonosítókat igényel egy korábbi `tree_query`, `tree_get` vagy `family_get`
eredményéből. A lefedettség személyekre, nevekre, családokra és tényekre
korlátozódik: jegyzetek, források, hivatkozások, média, helyek, címek, levéltárak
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

A **Beállítások → AI-szolgáltató** helyen konfigurált ACP-ügynök ugyanezt a
mechanizmust használja: a Dóru elindítja ezt a `--mcp-server` segédprogramot, és
átadja az ügynöknek, így az ügynök az MCP-n keresztül megkapja a teljes
eszközkészletet. Az ACP konfigurációjához lásd
[MI-szolgáltatók és modellek](ai-providers.md).
