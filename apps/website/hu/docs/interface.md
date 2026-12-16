---
source-hash: edfd6a52d6b0
---

# Az alkalmazás ablaka

A Dóru ablaka egy munkaterület: egy projekt, bal oldalon tevékenységsáv és
oldalsáv, lapszerkesztő-terület és jobb oldalon az Agent-csevegés panel.

## Címsor és menük

- A címsor a projekt nevét mutatja (a `.doru` fájl neve kiterjesztés nélkül). A
  még nem mentett importált projekt az importált fájl nevét mutatja `•` jellel.
- A **Vissza** és az **Előre** az ablak navigációs előzményeiben mozog.
- A **Mentés** csak még nem mentett importált projektnél jelenik meg.
- A **Csevegés az AI-ügynökkel be- és kikapcsolása** megjeleníti vagy elrejti a
  csevegőpanelt.
- macOS-en az alkalmazásnak natív menüsora van. Linuxon és Windowson ugyanezek a
  **Fájl**, **Szerkesztés** és **Nézet** parancsok a címsor **Menü** gombja mögött
  vannak.

## Tevékenységsáv és oldalsáv

A bal sáv a nézeteket tartalmazza. Egy nézetre kattintva megnyílik; a sáv melletti
oldalsáv az adott nézet rekordjait listázza.

- **Családfa** — a favászon. Kitölti a szerkesztőterületet, ezért aktív állapotban
  az oldalsáv rejtve van.
- **Személyek** — minden személy; személyszerkesztő lapot nyit.
- **Családok** — minden család; családszerkesztő lapot nyit.
- **Helyek** — minden hely; hely szerkesztő lapot nyit.
- **Feladatok** — minden feladat; feladat szerkesztő lapot nyit.
- **Források** — a **Források** és a **Levéltárak** között vált; forrás- vagy
  levéltárszerkesztő lapot nyit.
- **Média** — a médiakönyvtár; médiaszerkesztő lapot nyit.
- **Beállítások** — az alul lévő fogaskerék a Beállítások lapot nyitja meg.

Az oldalsáv és az Agent-csevegés panel a panelek közötti elválasztó húzásával
méretezhető.

## Lapok

Minden, ami nem oldalsáv-nézet, lapként nyílik meg a szerkesztőterületen:
személy-, család-, tény-, forrás-, hely-, levéltár-, feladat- és
médiaszerkesztők, valamint a **Családfa**, a **Beállítások** és a **Harmadik
féltől származó megjegyzések**. A lapok életben maradnak a váltáskor. Zárjon be egy
lapot a záró gombjával, középső kattintással vagy a `⌘W` / `Ctrl+W` billentyűvel;
húzza a lapokat az átrendezéshez. A lapváltás az ablak navigációs előzményeibe
kerül, így a **Vissza** és az **Előre** visszatér a korábban meglátogatott lapokra.

Amikor minden lap be van zárva, a szerkesztőterület billentyűparancsok forgó
mintáját mutatja. Az üdvözlőoldal (Új projekt létrehozása, Projekt megnyitása és a
legutóbbi projektek listája) egy projekt nélküli ablakban jelenik meg.

## Navigációs előzmények

Minden meglátogatott hely — az aktív lap, a fa lapon pedig a fókuszált személy —
egyetlen, ablak szintű előzménybe kerül. A címsor Vissza és Előre gombjai, azok
billentyűparancsai és egy fakártya dupla kattintása az újrafókuszáláshoz ugyanazt
az előzményt használják. A lapváltás és egy személy fókuszálása bejegyzést ad
hozzá; egy lap bezárása kihagyja azt a visszafelé navigáláskor.

## Nyelv és dátumok

A felület nyelve az operációs rendszert követi; nincs alkalmazáson belüli
nyelvbeállítás. A Dóru 17 nyelvet kínál. A numerikus dátumok sorrendjére és
elválasztójára vonatkozó regionális beállítások szintén az operációs rendszer
területi beállításaiból származnak, még akkor is, ha a felület nyelve angol.

## Beállítások

A **Beállítások** lapnak négy szakasza van: **AI-szolgáltató**, **Téma**,
**Diagnosztika** és **Névjegy**. Lásd [Beállítások](settings.md).
