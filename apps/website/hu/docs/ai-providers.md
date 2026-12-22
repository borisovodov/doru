---
source-hash: 49dce4f19334
---

# MI-szolgáltatók és modellek

Az MI-szolgáltató a **Beállítások → AI-szolgáltató** helyen konfigurálható
(fogaskerék ikon a tevékenységsávon vagy `⌘,` / `Ctrl+,`). A Dóru öt szolgáltatót
támogat: **Dóru AI**, **Ollama**, **LM Studio**, **Egyéni (OpenAI-kompatibilis)**
és **ACP-ügynök**. Minden szolgáltató saját mentett konfigurációt tart (modell,
alap URL, következtetés, kulcs vagy ACP-parancs), így a váltás visszaállítja a
korábbi beállítást. Tipp jelenik meg, ha az aktív szolgáltató még nincs beállítva.

## Dóru AI

A **Dóru AI** az alapértelmezett szolgáltató friss telepítésnél. Teljes egészében
az Ön számítógépén fut, fiók nélkül és internetkapcsolat nélkül, miután a modell
letöltődött.

- A modell a Qwen3.5-9B (Q4_K_M GGUF, körülbelül 6 GB, Apache-2.0 — lásd a
  [modellkártyát](https://huggingface.co/Qwen/Qwen3.5-9B)). Az alkalmazás
  adatkönyvtárában a `models/` alatt tárolódik.
- A Dóru AI-hoz legalább 16 GB RAM szükséges. Az ennél gyengébb gépen a
  **Letöltés** gomb letiltott, és egy tipp elmagyarázza, miért.
- Nyomja meg egyszer a **Letöltés** gombot a modell letöltéséhez. A letöltés
  folyamatjelzőt mutat, és megszakítható; újraindításkor onnan folytatódik, ahol
  abbamaradt. Az elkészült fájl ellenőrzése a rögzített méret és SHA-256 hash
  alapján történik.
- Ha a modell telepítve van, a szakasz **Modell eltávolítása** lehetőséget kínál;
  ha frissített modell érhető el, **Frissítés** lehetőséget kínál.
- A Dóru egy beépített helyi motort futtat, amely csak a `127.0.0.1` címen
  figyel, és kikapcsolja a modell gondolkodási módját. A modell az első
  használatkor töltődik újra.

## Ollama és LM Studio

Ezek a szolgáltatók egy helyi kiszolgálóval beszélnek, amelyet Ön futtat. Nem
szükséges API-kulcs.

| Szolgáltató | Alapértelmezett alap URL |
| --- | --- |
| Ollama | `http://localhost:11434/v1` |
| LM Studio | `http://localhost:1234/v1` |

Először indítsa el a kiszolgálót, majd válassza ki a szolgáltatót. A modelllista a
szolgáltatótól kerül lekérésre; nyomja meg a **Modellek lekérése a
szolgáltatótól** gombot, ha még nem töltődött be. Válasszon **Modellt** a
legördülő menüből. Ha egy mentett modell már nincs a lekért listában, az első
elérhető modellre cserélődik; a sikertelen lekérés megtartja a mentett modellt.

## Egyéni (OpenAI-kompatibilis)

Bármely OpenAI-kompatibilis végponthoz:

1. Adja meg az **Alap URL** értékét.
2. Opcionálisan illesszen be egy **API-kulcsot**, és nyomja meg a **Kulcs
   mentése** gombot. A mentett kulcs **Ezen a számítógépen elmentve** felirattal
   jelenik meg; a **Kulcs törlése** eltávolítja.
3. Nyomja meg a **Modellek lekérése a szolgáltatótól** gombot, és válasszon
   **Modellt**.
4. Miután kiválasztott egy modellt, állítsa be a **Következtetést**, ha a modell
   támogatja, és a **Kapcsolat tesztelése** gombbal ellenőrizze a végpontot.

## ACP-ügynök

Az **ACP-ügynök** az Agent Client Protocolt beszéli. Válassza ki a szolgáltatót,
adja meg az **Ügynök parancs** értékét, és opcionálisan az **Argumentumok**
értékét (szóközzel elválasztva; szóközök mentén darabolódnak, ezért ha egy
argumentum maga tartalmaz szóközt, szerkessze közvetlenül a `settings.json`-t).
Az ACP-hez nincs modell, alap URL, API-kulcs, következtetés vagy kapcsolatteszt.

A Dóru a projektmappát adja az ügynök munkakönyvtáraként, és a Dóru saját
MCP-kiszolgálóján keresztül adja át neki a fát. Az ügynök engedélykérései
automatikusan engedélyezettek. A **Leállítás** megöli az ügynökfolyamatot. A
hibák — például hiányzó parancs, kézfogási időtúllépés vagy lezárt kapcsolat — a
csevegésben jelennek meg; ellenőrizze a parancsot és az argumentumokat a
Beállításokban. Az ACP-módosítások külön segédfolyamatban futnak, és nem
vonhatók vissza az asztali alkalmazás ablakából.

## Modellek, következtetés és kulcsok

- A **Következtetés** a modell kiválasztása után jelenik meg. A lehetőségek:
  Alapértelmezett, Nincs, Minimális, Alacsony, Közepes, Magas, Nagyon magas és
  Maximális; csak a modell által támogatott szintek alkalmazódnak, és a nem
  támogatott mentett szint a szolgáltató alapértelmezésére esik vissza. Az ACP-nek
  nincs következtetés-vezérlése.
- A **Kapcsolat tesztelése** apró kérést küld a szolgáltatónak, és
  **Csatlakoztatva** vagy a hibát jeleníti meg.
- Az API-kulcsok soha nem jelennek meg a `settings.json`-ban. A `secrets.json`
  fájlban tárolódnak az alkalmazás adatkönyvtárában `0600` móddal, egyszerű
  JSON-ként (nem titkosítva, nem az operációs rendszer kulcstárolójában),
  szolgáltató-azonosítóval kulcsolva. Az utolsó kulcs törlése eltávolítja a fájlt.
  A kulcs mentés után soha nem jelenik meg újra.
- Az alapul szolgáló fájlformátum és az összes mező dokumentálva van a
  [Konfigurációs fájlok](configuration.md) oldalon.
