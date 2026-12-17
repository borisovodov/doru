---
source-hash: c733d1f3303d
---

# Gyors kezdés

1. Indítsa el a Dóru-t, és a kezdőlapon kattintson az **Új projekt létrehozása…**
   gombra — vagy a **Projekt megnyitása…** gombra meglévő `.doru` fájl
   megnyitásához. Egy projekt létrehozása helyet és nevet kér, és ott létrehoz egy
   `.doru` fájlt. A fájl *maga* a projekt — a neve a projekt neve:

```
My Family.doru      maga a fa (SQLite)
media/              fényképek és szkennelések, igény szerint létrehozva (opcionális)
```

2. Egy új fa egyetlen üres kártyát mutat **Első személy hozzáadása** címkével.
   Kattintson rá, írja be az utónevet és a vezetéknevet, szükség esetén válassza a
   Nő vagy Férfi lehetőséget (különben a nem Ismeretlen marad), és erősítse meg a
   pipával. A személy megjelenik a vásznon. Válasszon ki bármely kártyát, és a
   **Rokon hozzáadása** lehetőséggel adjon hozzá gyermeket, házastársat, szülőt
   vagy testvért; a **Szerkesztés** gombbal nyissa meg a teljes személyszerkesztőt
   nevekhez, eseményekhez, tényekhez, forrásokhoz, jegyzetekhez és médiához.

3. A projekthez nincs Mentés gomb: a módosítások munka közben mentődnek. A
   meglévő rekordok mentődnek, amikor egy mező elveszíti a fókuszt, az új rekordok
   pedig a megerősítésükkor íródnak. A **Mentés** (`⌘S`, `Ctrl+S`) csak a
   fájlkezelőből vagy hivatkozásról megnyitott GEDCOM-fájlhoz kell, amely még nem
   mentett projektként indul.

Minden projekt a **saját ablakában** nyílik meg; a személyek, családok, tények,
források, helyek, levéltárak, feladatok, média és beállítások lapokként nyílnak meg
benne. Az **Új ablak** (`⌘⇧N`, Linuxon és Windowson `Ctrl+Shift+N`) egy másik
kezdőlapot nyit meg az aktuális projekt bezárása nélkül. A legutóbb használt
projektek a kezdőlapon jelennek meg, a nyitott projektablakok pedig a következő
indításkor visszaállnak.

## További lépések

- [Az alkalmazás ablaka](interface.md) — a címsor, a tevékenységsáv, az
  oldalsávok, a lapok és az Agent-csevegés panel.
- [Projektek, ablakok és hivatkozások](projects.md) — mentés, ablakok,
  fájltársítások és `doru://` hivatkozások.
- [A családfa használata](tree.md) — a vászon, a kártyák és rokonok hozzáadása.
- [Beállítások](settings.md) — MI-szolgáltatók, témák, diagnosztika és névjegy.
- [MI és ügynökök](ai-providers.md) — állítsa be a Dóru AI-t vagy más szolgáltatót,
  majd hagyja, hogy az [MI-csevegés](ai-chat.md) olvassa és szerkessze a fáját.
