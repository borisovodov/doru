---
source-hash: 936ca61bd37b
---

# MI-csevegés

Az alkalmazásba épített MI-csevegés, az **Agent-csevegés**, lehetővé teszi egy
asszisztens számára, hogy beépített eszközökön keresztül olvassa és szerkessze a
fáját. Bármely beállított MI-szolgáltatóval működik; lásd
[MI-szolgáltatók és modellek](ai-providers.md).

## A csevegőpanel megnyitása

Az **Agent-csevegés** panel az ablak jobb oldalán található. A címsor gombjával,
a **Nézet → Csevegés az AI-ügynökkel be- és kikapcsolása** paranccsal vagy a
`⌘⌥B` (`Ctrl+Alt+B` Linuxon és Windowson) billentyűkombinációval kapcsolható
be és ki. A bal oldali elválasztó húzásával méretezhető. A panel ablak szintű:
lapváltáskor ugyanaz marad. Alapértelmezés szerint nyitva van, és nyitott
állapota nem marad meg az újraindítások között.

Ha még nincs AI-szolgáltató beállítva, és a Dóru AI van kiválasztva, a panel a helyi modellhez a **Dóru AI letöltése** lehetőséget, alatta pedig a **Beállítások megnyitása** lehetőséget kínálja. Letöltés közben a helyén az előrehaladás és a megszakítás látható; megszakítás után mindkét választás visszatér. A modell telepítése után megnyílik a csevegés. Ha egy másik, még be nem állított szolgáltató van kiválasztva, a panel csak a **Beállítások megnyitása** lehetőséget mutatja.

## Csevegési munkamenetek

A panel fejléce a projektenként mentett beszélgetéseket kezeli:

- A **Csevegési munkamenet** választó listázza a mentett munkameneteket; az
  **Új csevegés** újat hoz létre, a **Csevegés törlése** pedig azonnal, megerősítés
  nélkül eltávolítja az aktív munkamenetet. Ezek a vezérlők válasz közben
  letiltottak.
- Az új munkamenet neve **Névtelen csevegés**. Az első üzenet után az első
  felhasználói üzenet címét kapja, legfeljebb 60 karakterre levágva. Nincs
  átnevezési művelet.
- A munkamenetek az alkalmazás adatkönyvtárában tárolódnak, nem a `.doru` fájlban;
  lásd [Konfigurációs fájlok](configuration.md). A még nem mentett GEDCOM-import
  ideiglenes projektkulcsot használ, így a munkamenetei a mentés után is külön
  maradnak.

## Üzenetek és válaszok

- Írja be az üzenetet az üzenetmezőbe, és nyomja meg az `Enter` billentyűt a
  küldéshez; a `Shift+Enter` új sort szúr be.
- Amíg a válasz streamelődik, a **Küldés** gomb **Leállítás** gombbá válik, és
  gondolkodásjelző jelenik meg. A **Leállítás** megszakítja a futást, eltávolítja a
  folyamatban lévő cserét, és visszateszi a szöveget a beviteli mezőbe
  szerkesztésre. A megszakított csere nem kerül mentésre. A már lefutott
  eszközmódosítások érvényben maradnak: a Dóru AI, Ollama, LM Studio vagy egyéni
  OpenAI-kompatibilis szolgáltató használatával visszavonhatók az ablakban, míg
  az ACP-ügynök módosításai nem vonhatók vissza az ablakból.
- A válaszok Markdownt renderelnek (címek, listák, táblázatok, feladatlisták,
  kódblokkok). Nyers HTML nem kerül renderelésre, és képek nem töltődnek be. A
  hivatkozások a böngészőben nyílnak meg, és csak `http:`/`https:` hivatkozások
  engedélyezettek.
- Az eszközaktivitás a válasz alatt **Eszköz: név** lépésekként jelenik meg
  rövidített eredménnyel (körülbelül 400 karakter) vagy hibaüzenettel.
- Minden szöveget vagy hibát tartalmazó válasznak van **Válasz másolása** gombja,
  amely a nyers Markdownját a vágólapra másolja.
- Ablakonként egyszerre egy válasz fut. A hibák riasztásként jelennek meg a
  válaszban, és a munkamenet átiratában mentődnek.

## Mit változtathat meg az ügynök

A csevegés és a külső MCP-kliensek egy eszközkészletet használnak:

- A `query_persons`, `get_person`, `get_stats` személyeket és családokat olvas.
- A `add_person` és a `update_person` személyt ad hozzá, vagy nemet és neveket
  szerkeszt.
- A `add_relative` gyermeket, házastársat, szülőt vagy testvért hoz létre
  vagy kapcsol össze.
- A `get_family` és a `update_family` családot olvas, partnereket vagy
  gyermekeket távolít el, illetve módosítja a gyermek kapcsolattípusát.
- A `add_fact`, `update_fact` és `delete_fact` tényeket és eseményeket ad hozzá,
  szerkeszt és töröl egy személyen vagy családon.

Az eszközök csak személyeket, neveket, családokat, tényeket és a tényekhez kapcsolt helyeket fednek le. Nem
tudnak forrásokat, jegyzeteket, hivatkozásokat, médiát, címeket,
levéltárakat vagy feladatokat szerkeszteni. Az ügynök nem látja automatikusan az
Ön nyitott lapját vagy a fókuszált személyt; az eszközeivel keresi ki az
adatokat. Az eszközargumentumok futtatás előtt ellenőrzésre kerülnek, de nincs
megerősítő vagy engedélykérő kérdés — a módosítások azonnal megtörténnek.

## Visszavonás és előzmények

Az alkalmazásba épített csevegés Dóru AI, Ollama, LM Studio vagy egyéni
OpenAI-kompatibilis szolgáltatóval végzett módosításai az ablak saját
előzményeiben futnak, és a **Visszavonás** paranccsal visszavonhatók. Az
**ACP-ügynökön** keresztüli módosítások külön segédfolyamatban futnak, és nem
vonhatók vissza az ablakból; lásd
[MCP-kiszolgáló és külső ügynökök](mcp.md). A visszavonási előzmények a
memóriában vannak, és elvesznek a projekt bezárásakor vagy az alkalmazás
újraindításakor. A csevegés átirata az egyetlen nyilvántartás arról, mit tett az
ügynök — külön napló nincs.

## Példakérdések

- *„Keresd meg mindazokat, akik 1850 előtt születtek.”*
- *„Adj hozzá egy Alekszej nevű gyermeket Ivan Petrovhoz, aki 1923 körül született.”*
- *„Távolítsd el az Anya becenevet Anna Kovalevától.”*
- *„Jelöld Pjotr Petrovot örökbefogadott gyermekként Ivan Petrov családjában.”*
