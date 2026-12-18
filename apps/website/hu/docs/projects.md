---
source-hash: 6e3a6d3766eb
---

# Projektek, ablakok és hivatkozások

## A projektfájl

Egy projekt egyetlen `.doru` fájl: egy SQLite-adatbázis. A fényképek és
szkennelések egyszerű fájlok a mellette lévő `media/` mappában, igény szerint
létrehozva. A fájl neve a projekt neve; a fájl áthelyezése vagy átnevezése áthelyezi
vagy átnevezi a projektet. Projektfájlonként egy fa van.

Az **Új projekt létrehozása…** helyet és nevet kér (alapértelmezés: `Family Tree.doru`), és ott új, üres projektet hoz létre. A meglévő fájlokat soha nem cseréli le: ha a választott név már foglalt, a Dóru másik nevet kér, és a meglévő fájlt érintetlenül hagyja. A **Projekt megnyitása…** meglévő `.doru` fájlt nyit meg. Egy már nyitott ablakban lévő projekt megnyitása az ablakra fókuszál ahelyett, hogy második példányt nyitna. Projekt létrehozásához és mentéséhez olyan fájlrendszer szükséges, amely támogatja a hard linkeket, például egy helyi NTFS, APFS vagy ext4 meghajtó; ellenkező esetben a Dóru másik mappa választását kéri.

A kezdőlap legfeljebb tíz legutóbbi projektet listáz, a legújabb elöl. Távolítson el
egy bejegyzést az **Eltávolítás a legutóbbiakból** gombjával.

## Mentés

Egy mentett projekthez nincs Mentés gomb, mert minden módosítás munka közben
mentődik:

- A rekordok és csatolmányok hozzáadása, szerkesztése és törlése azonnal
  érvényesül.
- A meglévő szerkesztők a mező fókusza elveszítésekor mentenek. A lap elhagyása
  vagy az ablak bezárása előbb kiírja a függőben lévő módosításokat; ha egy mentés
  sikertelen, a lap vagy az ablak nyitva marad, és újrapróbálható.
- Az új személyek, források, helyek, levéltárak és feladatok nem íródnak ki a
  **Létrehozás** megnyomásáig. Egy hiányzó kötelező értékkel rendelkező új rekord
  hibával jelenik meg, és elvetődik, ha javítás nélkül bezárja.
- Sok művelet visszavonható a **Visszavonás** paranccsal; lásd
  [Billentyűparancsok](shortcuts.md).

A **Mentés** (`⌘S`, `Ctrl+S` vagy a címsor gombja) csak egy GEDCOM-fájl megnyitásával indított projektnél használódik. Az a projekt ideiglenes helyen él `•` jellel a címben, amíg el nem menti: a mentési párbeszéd új `.doru` helyet kér, áthelyezi oda a projektet és a médiáját, és onnantól a projekt úgy automatikusan mentődik, mint bármely másik. A meglévő fájlokat nem cseréli le; válasszon másik nevet, ha a hely már foglalt.

## Ablakok

Minden projekt a saját ablakában nyílik meg. Az **Új ablak** (`⌘⇧N`,
`Ctrl+Shift+N`) egy másik kezdőlapot nyit meg az aktuális projekt bezárása nélkül.
Az utolsó projektablak bezárása macOS-en futva hagyja az alkalmazást; a Dóru újbóli
megnyitása a kezdőlapot mutatja.

A nyitott projektablakok a következő indításkor visszaállnak. A lista csak a
projektek ablakait nyitja meg — a lapelrendezés nem áll vissza. macOS-en a Dóru
biztonsági hatókörű könyvjelzőkön keresztül újra kiadja a hozzáférést a legutóbbi
projektfájlokhoz, így a legutóbbi projektek megbízhatóan újranyílnak még homokozott
buildekben is.

## Fájlok és hivatkozások

- **Fájltársítások.** Egy `.doru` fájl fájlkezelőből való megnyitása elindítja a
  Dórut (vagy a futó ablakra fókuszál), és megnyitja a projektet. A `.ged` és `.gdz`
  fájlok ugyanígy nyílnak meg, és importot indítanak (lásd alább). A Scoop
  segítségével telepített Windowson a fájltársítások nem kötelezőek: egyszer
  importálja a Scoop alkalmazásmappájából az `install-associations.reg` fájlt a
  regisztrálásukhoz.
- **`doru://` hivatkozások.** Az alkalmazás regisztrálja a `doru://` URL-sémát, így
  egy `doru://open?path=…` hivatkozás megnyitja a projektet — vagy importál egy
  `.ged`/`.gdz` fájlt —, még akkor is, ha az alkalmazás még nem fut.

A `doru://` hivatkozásokhoz:

- Az útvonalnak **abszolútnak** és **URL-kódoltnak** kell lennie (`%20` a
  szóközökhöz stb.), például `doru://open?path=%2FUsers%2Fyou%2FFamily.doru`.
- Ha az alkalmazás nem fut, a hivatkozás elindítja, és azonnal megnyitja a
  projektet. Ha az alkalmazás már fut, a projekt a futó példányban nyílik meg —
  soha nem indul második példány, és a már nyitott projektablak kerül előtérbe.
- A hivatkozások csak azokhoz a fájltípusokhoz működnek, amelyeket az alkalmazás
  közvetlenül megnyit: `.doru` projektek és `.ged`/`.gdz` GEDCOM fájlok.

macOS-en az `open "doru://open?path=…"` küldi a hivatkozást a terminálból vagy más
alkalmazásokból; Linuxon az `xdg-open` teszi ugyanezt.

## GEDCOM-fájlok megnyitása

A Dóru GEDCOM 5.x és 7.0 fájlokat (`.ged`) és GEDZIP archívumokat (`.gdz`)
importál, amikor fájlkezelőből nyitja meg őket, a parancssorban adja át őket, vagy
`doru://` hivatkozáson keresztül nyitja meg őket. Az import új, még nem mentett
projektet hoz létre az importált fájl nevével; az ablak `•` jelet és a **Mentés**
gombot mutatja. Mentse el `.doru`-ként a fent leírt módon.

Az import nem bitről bitre másolat, hanem leképezés a Dóru saját modelljébe: a Dóru
által nem modellezett mezők és gyártói adatok kimaradnak. A GEDZIP archívumban lévő
média, a `.ged` fájl melletti helyi fájlok (ugyanabban a mappában) és az egyszerű
`http(s)` URL-ek a projekt `media/` mappájába másolódnak vagy oda töltődnek le, ha
JPEG vagy AVIF képek. A nem támogatott fájlok naplózódnak és kimaradnak; egy
sikertelen távoli letöltés külső médiahivatkozásként marad meg helyettesítő képpel.
