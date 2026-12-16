---
source-hash: b3c8ed481af5
---

# Média

Egy médiarekord egyetlen képfájl (vagy külső képhivatkozás), annak címe és
történeti dátuma, valamint azok a rekordok, amelyekhez kapcsolódik. A **Média**
nézet a teljes könyvtárat listázza; kattintson egy médiarekordra a lapja
megnyitásához.

## Média hozzáadása

A **Média hozzáadása** menüt nyit két választással:

- **Számítógépről…** többválasztós fájlválasztót nyit JPEG és AVIF képekhez. A
  JPEG képek AVIF formátumra konvertálódnak; az AVIF fájlok változatlanok maradnak.
  Minden fájl a `.doru` fájl melletti `media/` alatt tárolódik. A fájlok a
  tartalmuk alapján neveződnek el, így ugyanaz a kép kétszeri hozzáadása egyetlen
  fájlt használ. A nem támogatott fájlok kimaradnak, az alkalmazás pedig elutasítja
  a 100 MB-nál nagyobb fájlokat, a 100 megapixelnél nagyobb képeket és az animált
  AVIF fájlokat.
- **Hivatkozásról** közvetlen `http(s)` hivatkozást kér egy JPEG vagy AVIF képhez.
  A Dóru letölti a képet, és helyi AVIF másolatként tárolja; a forráshivatkozás nem
  marad meg a rekordon. Ha a hivatkozás letöltése sikertelen, vagy nem támogatott
  kép, hiba jelenik meg, és semmi sem kerül hozzáadásra.

A média közvetlenül egy rekord **Média** szakaszából is hozzáadható annak **Média
hozzáadása** vezérlőjével.

## Médiarekordok

A médialap az előnézetet, a **Cím** és a **Dátum** mezőket, valamint a
**Kapcsolódó** választót mutatja. Egy médiarekord egy vagy több személyhez,
családhoz, eseményhez, forráshoz, helyhez vagy feladathoz kapcsolható. A
**Jegyzetek**, a **Forráshivatkozások** és a **Feladatok** rekordokat csatolnak
magához a médiához. A médiának nincs elérhetőségek szakasza.

A **Média törlése** megerősítést kér, és eltávolítja a rekordot, valamint — ha más
rekord nem hivatkozik rá — a helyi fájlmásolatát. A fájlmásolat törlése nem
vonható vissza, még akkor sem, ha a visszavonás visszaállítja az adatbázis-rekordot.
Egy helyi fájl nélküli külső médiahivatkozás (például egy importált GEDCOM-fájlból
származó sikertelen távoli letöltés) helyettesítő képet mutat.

## Fő fotó és hivatkozások

Egy rekord **Média** szakaszában a csempék a kapcsolt képeket mutatják:

- A **Beállítás fő fotónak** csillag kiválasztja a rekord fő fotóját, amely ezután
  a kártyán vagy a fejlécben jelenik meg. Az első látható kapcsolt helyi kép
  használódik, ha nincs beállítva elsődleges kapcsolat.
- A **Média megnyitása** megnyitja a média lapot.
- A **Leválasztás erről a rekordról** csak ezt a kapcsolatot távolítja el, beleértve
  az utolsót is; a médiarekord a könyvtárban marad.
- A **Média törlése** eltávolítja a médiarekordot és a nem hivatkozott
  fájlmásolatát.
- A **Meglévő média csatolása** egy meglévő médiarekordot kapcsol ehhez a
  rekordhoz.

Egy célrekord törlése csak a kapcsolatait távolítja el, így a média kapcsolatok
nélkül is megmaradhat, és továbbra is listázódik a Média nézetben. Egy importált
GEDCOM-fájlban egy több fájlt tartalmazó `OBJE` rekord fájlonként egy médiakártyává
válik; az alternatív `TRAN` formátumok nem importálódnak.
