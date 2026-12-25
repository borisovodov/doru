---
source-hash: b0a5b0c0cfbd
---

# Hibaelhárítás

## Projektek és fájlok

- **Egy régebbi buildből származó `.doru` projekt nem nyílik meg** — 1.0 előtt a
  projektséma migrációk nélkül változik, így a más builddel írt fájlokat nem érti.
  Nyissa meg a projektet az azt létrehozó buildben, vagy állítsa vissza az aktuális
  builddel készült biztonsági mentést. Az ok a hibaablakban jelenik meg, és a
  naplóba íródik.
- **Egy projekt összeomlás után nem nyitható meg** — helyezze át máshová a sérült
  `.doru` fájlt és az esetleg megmaradt naplót (`*.doru-journal`), és állítsa vissza
  egy biztonsági mentést. A projekt egyszeri megnyitása a Dóruban lehetővé teszi az
  SQLite számára egy ártalmatlan maradék napló visszagörgetését. Lásd
  [Adatok, adatvédelem és biztonsági mentések](data-backups.md).
- **A legutóbbi projekt eltűnt** — egy olyan legutóbbi bejegyzés, amelynek fájlja
  már nem olvasható, csendben eltávolítódik; ha a fájlválasztóból való megnyitás
  sikertelen, a hibaablak jelenik meg. Ellenőrizze, hogy a fájl továbbra is létezik
  és olvasható.
- **Egy GEDCOM-fájl nem nyílik meg** — nyissa meg a fájlkezelőből vagy egy
  `doru://open?path=…` hivatkozással. Csak a `.doru`, `.ged` és `.gdz` fájlok
  nyílnak meg közvetlenül; más kiterjesztések figyelmen kívül maradnak.

## MI-szolgáltatók és csevegés

- **„Az AI-szolgáltató nincs beállítva. Nyissa meg a beállításokat.”** — nyissa meg
  a Beállításokat (fogaskerék ikon a tevékenységsávon), és válasszon szolgáltatót. A
  Dóru AI-hoz nyomja meg a **Letöltés** gombot; az Ollamához vagy az LM Studio-hoz
  indítsa el a helyi kiszolgálót, kérje le a modelleket, és válasszon modellt; egyéni
  végponthoz adja meg az alap URL-t (és szükség esetén a kulcsot); az ACP-hez adja
  meg az ügynök parancsát.
- **A Dóru AI nem tölthető le** — ellenőrizze a kapcsolatot és a szabad lemezterületet
  (a modell körülbelül 6 GB). A letöltés onnan folytatódik, ahol abbamaradt. Egy
  16 GB-nál kevesebb RAM-mal rendelkező számítógépen a Letöltés gomb letiltott. Ha
  az elkészült fájl nem megy át az integritásellenőrzésen, próbálja meg újra a
  letöltést; használja a **Modell eltávolítása** lehetőséget a sérült másolat
  törléséhez.
- **„A Dóru AI még nincs letöltve”** — töltse le a modellt a Beállításokban, vagy
  válasszon másik szolgáltatót.
- **Az Ollama vagy az LM Studio kapcsolata sikertelen** — válassza ki az
  előbeállítást, és ellenőrizze, hogy a helyi kiszolgáló az alapértelmezett címén
  fut-e (`http://localhost:11434/v1` az Ollamához, `http://localhost:1234/v1` az LM
  Studio-hoz). Nyomja meg a **Modellek lekérése a szolgáltatótól** gombot; nem
  szükséges API-kulcs.
- **A szolgáltató elutasítja az API-kulcsot, a modellt vagy a címet** — ellenőrizze
  a kulcsot, a modellnevet és az alap URL-t a Beállításokban; a **Kapcsolat
  tesztelése** gombbal ellenőrizze a konfigurációt.
- **Egy ACP-ügynök nem indul el, vagy nem válaszol** — ellenőrizze az **Ügynök
  parancs** és az **Argumentumok** értékét a Beállításokban. A parancsnak
  futtathatónak kell lennie, és a kézfogásnak egy percen belül be kell fejeződnie. A
  hibák a csevegésben jelennek meg, és a naplóba íródnak.
- **Az ügynök valamit megváltoztatott, amit nem szerettem volna** — vonja vissza a
  `⌘Z` / `Ctrl+Z` billentyűvel az alkalmazásba épített csevegés szolgáltatóinál. Az
  ACP-ügynök és a külső MCP-kliens módosításai nem vonhatók vissza az ablakból; lásd
  [MCP-kiszolgáló és külső ügynökök](mcp.md).

## Beállítások és témák

- **A `settings.json` visszaállt** — egy szintaktikai hiba vagy ismeretlen kulcs
  miatt a Dóru a fájlt az üres sablonnal helyettesíti, és figyelmeztetést naplóz.
  Hozza létre újra a beállításait; használja a `https://doru.family/settings.json`
  sémát az ellenőrzéshez. Lásd [Konfigurációs fájlok](configuration.md).
- **A témám eltűnt, vagy nem érvényesül** — ellenőrizze, hogy a fájl egyszerű JSON-e
  (kommentek nélkül), megfelel-e a témasémának, és `.json` kiterjesztésű-e. Az
  érvénytelen témafájlok kimaradnak és naplózódnak; ellenőrizze a naplót a
  Beállítások **Naplófájl megnyitása** gombjával. Lásd [Témák](themes.md).

## Média

- **Egy fénykép hozzáadása nem csinál semmit** — a Dóru csak JPEG és AVIF képeket
  fogad el a számítógépéről, legfeljebb 100 MB-ig és 100 megapixelig; az animált
  AVIF fájlok elutasításra kerülnek. A nem támogatott fájlok naplózódnak és
  kimaradnak.
- **A média hivatkozásról való hozzáadása sikertelen** — használjon közvetlen
  `http(s)` hivatkozást JPEG vagy AVIF képhez. A sikertelen letöltések és a nem
  támogatott tartalmak hibaüzenettel elutasításra kerülnek.
- **Egy fénykép hiányzik a projektmappából** — a médiafájlok a `.doru` fájl melletti
  `media/` mappában élnek. Állítsa vissza őket egy biztonsági mentésből; egy olyan
  médiarekord, amelynek fájlja eltűnt, helyettesítő képet mutat.
- **A visszavonás nem állította vissza a törölt fényképfájlt** — a visszavonás
  visszaállítja az adatbázis-rekordot, de a törölt helyi fájlmásolat nem áll
  vissza. Állítsa vissza egy biztonsági mentésből.

## Naplók és hiba bejelentése

Nyissa meg a naplót a **Beállítások → Diagnosztika → Naplófájl megnyitása** úton. A napló a `doru.log` fájlban él az alkalmazás adatkönyvtárában, 5 MB-nál `doru.old.log` fájlra váltódik, és alapértelmezés szerint `warn` részletességet használ; állítsa be a `DORU_LOG_LEVEL=trace|debug|info|warn|error` értéket a részletesebb adatokért.

Ha egy külső eszköz meghibásodik (például egy ACP-ügynök, amely nem indul el vagy nem válaszol), a napló alapértelmezett szinten is tartalmazza a diagnosztikai kimenet korlátozott végződését; a `DORU_LOG_LEVEL=debug` a teljes stderr-folyamot rögzíti. Az MCP-kiszolgáló diagnosztikája külső klienseknek a standard hibakimenetre kerül, a csevegésből indított segédprogram pedig a figyelmeztetéseket és hibákat is a `doru.log` fájlhoz fűzi. A naplók fájlútvonalakat és eszközkimenetet tartalmazhatnak, ezért megosztás előtt nézze át őket.

Ha a probléma továbbra is fennáll, jelentse a reprodukálás lépéseivel, az
alkalmazás verziójával a **Beállítások → Névjegy** helyről, és a vonatkozó
naplósorokkal a
[github.com/borisovodov/doru/issues](https://github.com/borisovodov/doru/issues)
oldalon.
