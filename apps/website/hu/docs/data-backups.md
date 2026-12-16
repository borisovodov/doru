---
source-hash: de86eb2425cb
---

# Adatok, adatvédelem és biztonsági mentések

## Mi marad az Ön gépén

Az adatai egyszerű fájlok — és az Önéi maradnak. A Dórúnak nincsenek fiókjai,
felhős háttere, telemetriája, analitikája és frissítésellenőrzése sincs. Semmi
nem kerül feltöltésre sehová, hacsak *Ön* nem konfigurál távoli MI-szolgáltatót,
vagy nem nyit meg tartalmat a hálózatról:

- **MI-szolgáltató.** Az üzenetek és azok a fa-rekordok, amelyeket az asszisztens
  az eszközein keresztül lekér, elmennek az Ön által konfigurált szolgáltatóhoz. A
  helyi szolgáltatók (Dóru AI, Ollama, LM Studio) az Ön számítógépén futnak; a
  Dóru AI a **Letöltés** megnyomásakor egyszer letölti a modelljét a Hugging
  Face-ről, és utána teljesen offline működik.
- **Távoli média.** A **Hivatkozásról** hozzáadott média, vagy egy GEDCOM-fájl
  megnyitása `http(s)` média-URL-ekkel, letölti azokat a képeket a hálózatról. A
  sikertelen letöltések külső hivatkozásként maradnak meg helyettesítő képpel.
- **ACP-ügynökök.** Az ACP-ügynök egy Ön által konfigurált külső program; saját
  hálózati tevékenysége a Dóru ellenőrzésén kívül esik.
- **Projektfájlok.** A `.doru` fájl egyszerű SQLite-adatbázis, és nincs
  titkosítva. Az API-kulcsok a `secrets.json` fájlban tárolódnak az alkalmazás
  adatkönyvtárában `0600` móddal, egyszerű JSON-ként, nem titkosított
  kulcstárolóban. Védje ennek megfelelően a projektet és az adatkönyvtárat.

## Hol élnek az adatok

Egy projekt a `.doru` fájlból és a mellette lévő opcionális `media/` mappából
áll. Az alkalmazás adatkönyvtára globális fájlokat tartalmaz (az útvonalak
táblázata a [Konfigurációs fájlok](configuration.md) oldalon található):

- `settings.json` — kifejezett beállításfelülírások.
- `secrets.json` — API-kulcsok MI-szolgáltatókhoz (`0600` mód).
- `themes/` — az Ön témáfájljai.
- `models/` — a letöltött Dóru AI modell.
- `sessions/` — csevegési munkamenetek, projektenként egy hash-nevű mappa, benne
  `index.json` és munkamenetenként egy `.jsonl` átirat.
- `recent.json` — legutóbbi projektek (és macOS biztonsági hatókörű
  könyvjelzők).
- `session.json` — az indításkor visszaállított nyitott projektablakok.
- `doru.log` és `doru.old.log` — naplók.

Egy importált GEDCOM-projekt egy ideiglenes mappában él, amíg először el nem
menti; addig nem készíthető róla `.doru` fájlként biztonsági mentés. Az átnevezett
vagy áthelyezett projekt új útvonalat kap, így a régi csevegési munkamenetei már
nem kapcsolódnak hozzá, és szükség esetén külön kell menteni őket.

## Biztonsági mentés és visszaállítás

Egy projekt biztonsági mentéséhez állítson le minden folyamatot, amely írhat bele —
zárja be a Dóruban, és állítsa le az esetleg használó MCP-klienseket vagy
ACP-ügynököket —, majd másolja a `.doru` fájlt és a mellette lévő `media/` mappát.
Ez minden. A visszaállítás annyit jelent, hogy visszamásolja a `.doru` fájlt és a
`media/` mappát, miközben a projekt zárva van, és más írófolyamat nem fut.

Mivel a projekt visszagörgetési naplóval működő SQLite-adatbázis, egy
összeomlás naplófájlt hagyhat mellette. Nyissa meg a projektet egyszer a Dóruban,
hogy az SQLite helyreállíthassa az esetleg megmaradt naplót, majd zárja be a
másolás vagy visszaállítás előtt. Ha a projekt nem nyitható meg, a biztonsági
mentés visszaállítása előtt helyezze át máshová a sérült `.doru` fájlt és az
esetleg megmaradt naplót.

Az 1.0 előtt a projektséma migrációk nélkül változik: egy másik builddel írt
`.doru` fájl elutasításra kerül, nem frissül. Tartsa a biztonsági mentéseket ahhoz
a buildhez kötve, amely létrehozta őket; ugyanez igaz a GEDCOM-importra is, amely
az adatokat az aktuális modellbe képezi le, és olyan mezőket is elhagyhat,
amelyeket a modell nem reprezentál.

## Szinkronizálás gépek között

A Dórúnak nincs beépített szinkronizáló motorja — a projektek egyszerű fájlok, és
a szinkronban tartás az Ön feladata: iCloud Drive, Dropbox, rclone, rsync,
USB-stick, amit csak szeret.

Egy figyelmeztetés: a `.doru` fájl SQLite-adatbázis, és egy **nyitott** projekt
élő szinkronizálása fájlszinkronizáló eszközzel másolhatja a fájlt félig megírt
állapotban, és korrumpálhatja. A biztonságos gyakorlat: zárja be a projektet (vagy
az alkalmazást), és állítson le minden más író folyamatot a szinkronizálás előtt.
Egy szabályosan lezárt projekt, amelybe más nem ír, biztonságosan másolható. Egy
összeomlás után nyissa meg a projektet egyszer a Dóruban, hogy az SQLite
visszagörgethesse az esetleg megmaradt naplót, majd zárja be a másolás előtt. Ha a
projekt nem nyitható meg, a biztonsági mentés visszaállítása előtt helyezze át
máshová a sérült `.doru` fájlt és az esetleg megmaradt naplót.

A `.doru` fájl bináris, és minden íráskor változik, ezért egy verziókezelési
előzmény bináris, nem olvasható különbségeket fog tartalmazni; a projekt zárva
léte alatt commitolja, és ne feledje, hogy a buildek közötti sémaváltozások
olvashatatlanná tehetnek egy régebbi fájlt.
