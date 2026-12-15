---
source-hash: 1ad92715a1d5
---

# A családfa használata

A fa interaktív vászonként nyílik meg. Az alábbiak mind a vásznon történnek; a személylista a bal oldali tevékenységsáv **Személyek** nézetében található.

## Navigáció

- **Eltolás** a háttér húzásával, **nagyítás** a görgővel vagy az érintőpaddal; a nagyítás gombjai a vászon sarkában vannak.
- **Fókuszálás** egy személyre a kártyájára való dupla kattintással. Az ablak Vissza/Előre gombjai visszavisznek a korábbi lapokhoz és fahelyzetekhez.
- **Ősök és utódok** mindig együtt láthatók: négy generáció szülő és nagyszülő a fókusz felett, négy generáció gyermek alatta.
- **Testvérek és házastársak** minden közvetlen személy kártyája mellett jelennek meg. Egy kis jelzés az oldalsó kártyán azt jelzi, hogy vannak még ki nem bontott rokonok.
- **Keresés**: írjon be egy nevet az eszköztár keresőmezőjébe, és válasszon egy találatot az adott személyhez ugráshoz.

## Kártyák

Minden kártya egy monogram-avatart, a nevet, az élettartam éveit (elhunyt személyeknél † jellel) és kis jelvényeket mutat, amelyek a jegyzeteket, forrásokat és médiát számolják. A bal szél az apa (kék) és az anya (rózsaszín) vonalát jelöli az ősábrákon; a kiemelt keret a fókuszban lévő személyt jelöli.

## Szerkesztés

Válasszon ki egy kártyát a műveleti eszköztár megjelenítéséhez:

- **Rokon hozzáadása** — menüt nyit a **Gyermek**, **Házastárs**, **Szülő** és **Testvér** elemekkel. A személy mellett új üres kártya jelenik meg; írja be a nevet közvetlenül a kártyára, és erősítse meg a pipával (az X elveti). Ha több kapcsolat vagy származási család illik, a menü almenüben mutatja a konkrét családot. **Házastárs** mindig új kapcsolatot hoz létre.
- **Szerkesztés** — megnyitja a teljes személyszerkesztőt lapként: nevek, nem, események és tények (születés, halálozás, foglalkozás, lakóhely stb.) dátumaikkal, helyeikkel és forrásaikkal, jegyzetek és média.
- **A személy törlése** a személyszerkesztőben történik, nem a kártya eszköztárában.

Kattintson egy kapcsolatvonalra az eszköztárának megnyitásához. A partners nélküli kapcsolat csak a **Család szerkesztése** lehetőséget mutatja. **Hozzáadás a családhoz** menüt nyit: a **Gyermek** gyermeket ad hozzá, ha a kapcsolatnak van partnere, a **Házastárs** pedig a hiányzó házastársat adja hozzá, ha az egyszülős családnak már van gyermeke. **Család szerkesztése** megnyitja a családszerkesztő lapját.

Egy új (üres) fa egyetlen üres kártyát mutat: kattintson rá, írja be a nevet, erősítse meg a pipával, és az első személy megjelenik a vásznon. Ezután a fát magukról a kártyákról növesztheti.

## Családok

A bal oldali tevékenységsáv **Családok** nézete felsorolja az összes családot.
Kattintson ott egy családra, vagy kattintson egy kapcsolatvonalra a vásznon,
és válassza a **Család szerkesztése** lehetőséget a családszerkesztő
megnyitásához: adjon hozzá egy meglévő személyt partnerként vagy
gyermekként, távolítson el egy tagot, és törölje a családot.

## Források és jegyzetek

- **Forráshivatkozások**: csatoljon forrást egy személyhez (címmel és szerzővel), vagy használjon újra egy meglévő forrást. Minden csatolás saját oldallal, minőséggel és szöveggel rendelkező hivatkozás; szerkessze vagy távolítsa el a listából.
- **Jegyzetek**: egy személyhez csatolt szabad formájú kutatási jegyzetek. Minden jegyzet egyetlen rekordhoz tartozik: a rekord Jegyzetek szakaszában adhatja hozzá, szerkesztheti vagy törölheti. Az importált GEDCOM-fájl megosztott jegyzetét minden hivatkozó rekordhoz átmásoljuk.

## Címek

Minden eseménynek és levéltárnak egy privát címe van. A személy címe lakóhely-tény, ezért más tényekhez hasonlóan lehet dátuma és forrásai. A rekord Cím szakaszában szerkeszthető; a címhez tartozó jegyzetek, források, médiák és feladatok ott maradnak. Külön címlista vagy lap már nincs.

## Feladatok

A feladatoknak létrehozási dátumuk és egy emlékeztető dátumuk van. A feladat lezárása csak az állapotát változtatja meg; külön befejezési dátum nem kerül mentésre. A legtöbb szerkesztőnek van **Feladatok** szakasza: adjon hozzá ott egy feladatot, és az automatikusan ahhoz a rekordhoz kapcsolódik. Kivétel a feladatszerkesztő: a feladatkártya megőrzi a Jegyzeteket és a Médiát, és a médiakapcsolat nem célja feladatoknak. A tények saját Feladatok szakasszal rendelkeznek a csatolási panelükön. A hivatkozásnak csak Jegyzetek szakasza van, ezért a bizonyítékokhoz kapcsolódó feladatokat a forrásához csatolja. A **Kapcsolódó** egy feladatot egy vagy több rekordhoz kapcsol a fában — személyhez, családhoz, eseményhez, forráshoz, médiához, helyhez, levéltárhoz, címhez vagy műhöz, de nem egy másik feladathoz, hivatkozáshoz vagy médiakapcsolathoz; hagyja üresen egy szabadon álló feladathoz. A feladat megosztott: bárhol szerkesztve ugyanazt a rekordot frissíti, és egy kapcsolódó rekord törlése helyben hagyja a feladatot. A **Meglévő feladat csatolása** lehetőséggel új feladat létrehozása helyett újra felhasználhat egy megosztott feladatot.

A művek, címek és családi partner/gyermek kapcsolatok ugyanazokkal a Jegyzetek, Források és Feladatok szakaszokkal rendelkeznek, mint a fő entitáslapok. Az elérhetőségek ahhoz a személyhez, tényhez vagy levéltárhoz tartoznak, akit vagy amit leírnek, nem egy címhez. A feladatok megőrzik a Jegyzeteket és a Médiát, de nincs Forrásuk, Elérhetőségük vagy Feladatuk. A médiakapcsolat nem csatolási cél.

## Média

A fényképek közönséges fájlok a projekt melletti `media/` mappában. Adja hozzá őket egy személytől, családtól, forrástól, helytől, levéltártól, műtől, feladattól vagy címtől; a médialap **Kapcsolódó** szakasza kezeli azokat a rekordokat, amelyekhez ez a média kapcsolódik. Minden médiakártya pontosan egy fájlt tartalmaz. Kattintson egy előnézetre a média lap megnyitásához, ahol szerkesztheti a címet és a dátumot. A cél Médiája szakaszában lévő csillaggal válassza ki a fő fotót.

Egy médiarekord több célhoz vagy egyhez sem kapcsolható. A **Leválasztás erről a rekordról** egy hivatkozást távolít el, és minden hivatkozásnál elérhető, beleértve az utolsót is; a média a könyvtárban marad. A **Média törlése** eltávolítja a rekordot és a fájlmásolatát. Egy célrekord törlése csak a hivatkozásait távolítja el, így egy médiarekord hivatkozások nélkül is megmaradhat. A több fájlt tartalmazó GEDCOM `OBJE` importja fájlonként egy kártyát hoz létre; az alternatív `TRAN` formátumok nem importálhatók.

## Sorrendezés

A család partnerei és gyermekei származtatott sorrendben jelennek meg: a partnerek nem, születési dátum, név és azonosító szerint; a gyermekek születési dátum (keresztelés helyette), név és azonosító szerint. A nevek a kanonikus sorrendjüket követik. A sorrend nem tárolódik és nem húzható; megváltozhat, ha a nevek, dátumok vagy nemek változnak.
