---
source-hash: 5842427b76e7
---

# A családfa vászna

A fa interaktív vászonként nyílik meg a **Családfa** lapon. A bal oldali
tevékenységsáv a rekordok listáit tartalmazza; a vászon a fókuszált személy
rokonait mutatja körülötte.

## Mozgás a vásznon

- **Eltolás** a háttér húzásával, vagy görgetés egérgörgővel vagy kétujjas
  érintőpad-mozdulattal. **Nagyítás** `Ctrl`+görgetéssel (`Cmd`+görgetés macOS-en)
  vagy csippentő mozdulattal. A bal alsó sarok három gombja kicsinyít, nagyít és
  **Képernyőhöz igazít**.
- **Fókuszálás** egy személyre a kártyájára való dupla kattintással vagy a
  **Központosítás a személyre** művelettel a kártya eszköztárában vagy a
  személyszerkesztő fejlécében. A **Személyek** nézet csak megnyitja a személy
  szerkesztőlapját.
- **Vissza** és **Előre** a címsorban visszatér a korábbi lapokra és fahelyzetekre.

## Mit mutat a diagram

- **Ősök és utódok** együtt láthatók: négy generáció a fókusz felett és négy alatta.
- **Testvérek és házastársak** minden közvetlen személy kártyája mellett jelennek
  meg, egy szint mélységig. Ha további rokonok vannak a diagramon kívül, a kártya
  szélén lévő rövid nyíl jelzi az irányukat: felfelé a rejtett szülők, lefelé a
  rejtett gyermekek, oldalra a rejtett testvérek vagy házastársak felé. A nyíl
  csak jelzés, semmit sem nyit meg.
- Egy személy, akinek több uniója vagy több szülői családja van, külön
  családvonalakkal jelenik meg; minden unió és minden szülői család explicit
  megrajzolódik.
- A vászon üres részére kattintva törlődik a kijelölés. A kártyák automatikusan
  rendeződnek, és nem húzhatók; nincs összecsukás/kinyitás beállítás.

## Kártyák

Minden kártya egy személy fő fotóját (vagy fotó hiányában monogram-avatart), nevét,
élettartamának éveit (elhunyt személynél `†` jellel) és kis jelvényeket mutat, amelyek
a jegyzeteket, hivatkozott forrásokat és médiát számlálják. A bal szél az apa
vonalát kékkel, az anya vonalát rózsaszínnel jelöli. A kiemelő keret a kiválasztott
kártyát és a fókuszban lévő személyt jelöli.

## Rokonok hozzáadása

Válasszon ki egy kártyát az eszköztárának megjelenítéséhez:

- A **Rokon hozzáadása** menüt nyit a **Gyermek**, **Házastárs**, **Szülő** és
  **Testvér** elemekkel. A személy mellett új vázlatkártya jelenik meg; írja be az
  utónevet és a vezetéknevet, szükség esetén válassza a Nő vagy Férfi lehetőséget,
  és erősítse meg a pipával. Az X elveti a vázlatot. A **Házastárs** mindig új
  családot hoz létre. Ha több család illik egy gyermekhez, szülőhöz vagy
  testvérhez, a menü almenüt mutat a konkrét családdal, valamint új család
  lehetőséggel, ahol alkalmazható.
- A **Szerkesztés** a teljes személyszerkesztőt nyitja meg lapként.
- A **Központosítás a személyre** a diagram közepére helyezi ezt a személyt.
  Ugyanez a művelet a személyszerkesztő fejlécében is megtalálható, ahol a
  **Családfa** lapra is vált.
- Egy személy törlése a személyszerkesztőben történik, nem a vásznon.

Egy új (üres) fa egyetlen vázlatkártyát mutat **Első személy hozzáadása** címkével.
Kattintson rá (vagy nyomja meg az `Enter` vagy a `Space` billentyűt) ugyanazon kis
űrlap megnyitásához; mentése létrehozza az első személyt.

Ha egy mentés sikertelen, a vászon értesítést mutat a jobb alsó sarokban. Ha egy
módosítás mentődött, de a nézet nem tudott frissülni, az értesítés **Újra**
lehetőséget kínál.

## Családvonalak

Kattintson egy családvonalra a kiválasztásához. Az eszköztára **Hozzáadás a
családhoz** és **Család szerkesztése** lehetőséget kínál:

- A **Hozzáadás a családhoz** gyermeket ad hozzá, ha a családnak legalább egy
  partnere van, és a hiányzó házastársat adja hozzá, ha a családnak egy partnere és
  legalább egy gyermeke van.
- A **Család szerkesztése** megnyitja a családszerkesztő lapot. A partner nélküli
  család csak a **Család szerkesztése** lehetőséget mutatja.

Lásd [Családok](families.md) a családszerkesztőhöz.

## Billentyűzet

A kártyák billentyűzetről fókuszálhatók. Az `Enter` vagy a `Space` kiválaszt egy
fókuszált kártyát, az `Escape` törli a kijelölést, a dupla kattintás pedig mutatóval
újrafókuszál egy kártyát. A családvonalak külön `Enter`/`Space` aktiválással
rendelkező fókuszálható gombok. Egy vázlatkártyában az `Enter` vagy a `Space`
elindítja a szerkesztést, az `Escape` megszakítja. A Delete és a Backspace nincs
hozzákapcsolva a vásznon.
