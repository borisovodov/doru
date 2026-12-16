---
source-hash: 0000e85c9312
---

# Bevezetés

A Dóru családfakutatás a mesterséges intelligencia korában: asztali alkalmazás a
családfájához. A fa egy egyszerű mappában él a lemezén, teljesen offline
működik, és MI-ügynökök vezérlik — a beépített chaten vagy bármely MCP/ACP-kliensen
keresztül.

- **Helyi adatok.** Egy projekt egyetlen `.doru` fájl; a fényképek a mellette
  lévő `media/` mappában élnek. Nincs fiók, nincs felhő, nincs telemetria. Az
  adatai a számítógépén maradnak, hacsak nem állít be távoli MI-szolgáltatót —
  akkor a csevegés üzenetei és a fa azon rekordjai, amelyeket az asszisztens az
  eszközein keresztül lekér, elküldésre kerülnek a szolgáltatónak. A helyi
  szolgáltatók teljesen offline futnak.
- **Nyílt forráskód.** Az egész alkalmazás MIT-licencű — szabadon használható,
  módosítható és terjeszthető, a teljes forráskóddal együtt.
- **MI-natív.** A beépített asszisztens, a Dóru AI, teljes egészében a gépén fut.
  A beépített csevegés olvassa és szerkeszti a fát, a külső eszközök (Claude
  Desktop, Cursor, kódoló ügynökök) pedig MCP/ACP-n keresztül működnek vele.
- **Az egész fa egyetlen alkalmazásban.** Személyek, családok, események és
  tények, dátumok naptárakkal, helyek, források és hivatkozások, levéltárak,
  elérhetőségek, feladatok és média.
- **Témák.** Kilenc beépített téma, mindegyik sötét és világos palettával, amelyek
  követik az operációs rendszer megjelenését.
- **17 nyelv.** A felület követi az operációs rendszer nyelvét és regionális
  beállításait.

## Kezdje itt

- [Telepítés és frissítések](installation.md) — telepítse a Dóru-t platformja
  csomagkezelőjével, és tartsa naprakészen.
- [Gyors kezdés](getting-started.md) — hozza létre az első projektjét, és adja
  hozzá az első személyt.
- [Az alkalmazás ablaka](interface.md) — igazodjon el a tevékenységsávon, az
  oldalsávokon, a lapokon és a csevegőpanelen.
- [Projektek, ablakok és hivatkozások](projects.md) — hogyan tárolódnak és
  mentődnek a projektek, hogyan működnek az ablakok, és hogyan nyitható meg egy
  fájl vagy hivatkozás.

## A Dóru használata

- [A családfa vászna](tree.md) — eltolás, nagyítás, fókusz, kártyák és rokonok
  hozzáadása a vásznon.
- [Személyek](people.md) — egy személy nevei, neme, eseményei és tényei,
  csatolmányai és elérhetőségei.
- [Családok](families.md) — partnerek, gyermekek, kapcsolattípusok és a családok
  származtatott sorrendje.
- [Események, tények és dátumok](events-dates.md) — a teljes tényszerkesztő,
  esemény- és attribútumtípusok, valamint dátumbevitel naptárakkal.
- [Helyek, címek és elérhetőségek](places.md) — helyrekordok, privát címek és
  elérhetőségi adatok.
- [Források, hivatkozások és levéltárak](sources.md) — forrásrekordok, rekordokon
  lévő hivatkozások és levéltárak.
- [Feladatok](tasks.md) — prioritások, állapotok, emlékeztetők és feladatok
  megosztása rekordok között.
- [Média](media.md) — a médiakönyvtár, fényképek fájlokból és hivatkozásokból,
  fő fotók és törlés.
- [Témák](themes.md) — beépített témák és saját témáfájljai.
- [Beállítások](settings.md) — az alkalmazás Beállítások oldala.

## MI és ügynökök

- [MI-csevegés](ai-chat.md) — az Agent-csevegés panel, a munkamenetek és hogy mit
  változtathat meg az ügynök.
- [MI-szolgáltatók és modellek](ai-providers.md) — Dóru AI, Ollama, LM Studio,
  egyéni OpenAI-kompatibilis végpont és ACP-ügynökök.
- [MCP-kiszolgáló és külső ügynökök](mcp.md) — használja a fáját külső
  MCP-kliensekből és ACP-ügynökökből.

## Referencia

- [Konfigurációs fájlok](configuration.md) — `settings.json`, `secrets.json`,
  naplók, környezeti változók és adathelyek.
- [Billentyűparancsok](shortcuts.md) — a billentyűparancsok teljes listája macOS-hez,
  Linuxhoz és Windows-hoz.
- [Adatok, adatvédelem és biztonsági mentések](data-backups.md) — mi marad a
  gépén, mi hol tárolódik, és hogyan kell biztonsági mentést készíteni és
  szinkronizálni a projekteket.
- [Hibaelhárítás](troubleshooting.md) — gyakori problémák és megoldásaik.

Új itt? Kezdje a [Gyors kezdéssel](getting-started.md).
