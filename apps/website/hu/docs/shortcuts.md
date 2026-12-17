---
source-hash: 2940599328bc
---

# Billentyűparancsok

A Dóru a szokásos szerkesztői konvenciókat követi: macOS-en a parancsokhoz ⌘,
Linuxon és Windowson Ctrl; a Shift és az Alt/Option (⌥) mindenhol ugyanaz. A
billentyűparancs-kombinációk (⌘/Ctrl/Alt használatával) bárhonnan működnek,
beleértve a szövegmezőket és a csevegésbevitelt is; a sima gépelés soha nem indít
el billentyűparancsot.

## Projektek

| Művelet | macOS | Linux / Windows |
| --- | --- | --- |
| Új projekt… | `⌘N` | `Ctrl+N` |
| Új ablak | `⌘⇧N` | `Ctrl+Shift+N` |
| Projekt megnyitása… | `⌘O` | `Ctrl+O` |
| Mentés (nem mentett importok) | `⌘S` | `Ctrl+S` |
| Beállítások megnyitása | `⌘,` | `Ctrl+,` |

## Navigáció

| Művelet | macOS | Linux / Windows |
| --- | --- | --- |
| Vissza | `⌘[` | `Alt+←` |
| Előre | `⌘]` | `Alt+→` |
| Agent-csevegés be- és kikapcsolása | `⌘⌥B` | `Ctrl+Alt+B` |

A Vissza és az Előre az ablak navigációs előzményeiben mozog: az aktív lap,
valamint a fa lapon a fókuszált személy.

## Lapok

| Művelet | macOS | Linux / Windows |
| --- | --- | --- |
| Lap bezárása | `⌘W` | `Ctrl+W` |
| Következő lap | `⌘⇧]` / `Ctrl+Tab` | `Ctrl+Tab` / `⌘⇧]` |
| Előző lap | `⌘⇧[` / `Ctrl+Shift+Tab` | `Ctrl+Shift+Tab` / `⌘⇧[` |
| Váltás az 1–9. lapra | `⌘1`…`⌘9` | `Ctrl+1`…`Ctrl+9` |

A következő és előző lapra vonatkozó billentyűparancsok minden platformon
működnek: a `Ctrl+Tab` pár és a `⌘⇧]` / `⌘⇧[` pár is elfogadott. A lapváltás a
végeken körbeér. A `⌘9` (`Ctrl+9`) az utolsó lapra ugrik, még akkor is, ha
kevesebb mint kilenc lap van nyitva; egy az utolsó lapon túli szám szintén az
utolsó lapra visz.

## Szerkesztés

| Művelet | macOS | Linux / Windows |
| --- | --- | --- |
| Visszavonás | `⌘Z` | `Ctrl+Z` |
| Újra | `⌘⇧Z` | `Ctrl+Shift+Z` |

Minden ablakban végzett famódosítás — beleértve az alkalmazásba épített csevegés
helyi vagy OpenAI-kompatibilis szolgáltatójával végzett szerkesztéseket is — egyetlen
visszavonható lépés. A GEDCOM-fájl importálása és a projekt létrehozása nem
vonható vissza, egy nem mentett import mentése pedig nullázza a visszavonási
előzményeket. Az ACP-ügynök csevegéssel vagy külső MCP-klienssel végzett
módosítások külön segédfolyamatban futnak, és nem állítja vissza őket az ablak
visszavonás/újra funkciója. A visszavonási előzmények a memóriában vannak, és
elvesznek a projekt bezárásakor vagy az alkalmazás újraindításakor.

## Vászon és menük

- A vásznon az `Enter` vagy a `Space` kiválaszt egy fókuszált kártyát vagy
  családvonalat, az `Escape` pedig törli a kijelölést. Egy vázlatkártyában az
  `Enter` vagy a `Space` elindítja a szerkesztést, az `Escape` megszakítja.
- A menük támogatják a nyílbillentyűket, a `Home`/`End`, az `Enter`/`Space`, az
  `ArrowRight` billentyűt almenü megnyitásához, valamint az `ArrowLeft`/`Escape`
  billentyűt a bezáráshoz.
- A naptárfelugró panelek az `Escape` billentyűvel záródnak; a naptárrendszer menüje
  nyílnavigációt támogat.
- A lapok húzása az `Escape` billentyűvel megszakad.

## Gépelés közben

- **Csevegés**: az `Enter` elküldi az üzenetet; a `Shift+Enter` új sort szúr be.
- **Jegyzetek**: nyomja meg a **Jegyzet hozzáadása** gombot jegyzet hozzáadásához; a
  jegyzetmezőben az `Enter` nem küldi el.

## Szabványos menüelemek

macOS-en a natív **Fájl**, **Szerkesztés**, **Nézet**, **Alkalmazás** és **Ablak**
menük biztosítják a platformszabványos elemeket és gyorsítókat a szerkesztési,
ablak- és alkalmazásműveletekhez (másolás, kivágás, beillesztés, összes kijelölése,
nagyítás, teljes képernyő, újratöltés, fejlesztői eszközök, minimalizálás, ablak
bezárása, kilépés). Linuxon és Windowson ugyanezek a parancsok az ablakon belüli
**Menü** gombban jelennek meg; a másolás, kivágás, beillesztés és összes kijelölése a
szokásos szövegszerkesztési billentyűparancsokkal is működik, magukat az ablakokat
pedig az operációs rendszer ablakvezérlői zárják be.

Az üres szerkesztőoldal (amely akkor látszik, ha minden lap be van zárva) öt
billentyűparancs forgó mintáját mutatja emlékeztetőként; nyisson meg és zárjon be egy
lapot egy másik készlet megtekintéséhez.
