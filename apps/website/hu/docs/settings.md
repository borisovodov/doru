---
source-hash: 8b74e0c82d63
---

# Beállítások

Nyissa meg a **Beállításokat** a tevékenységsáv alján lévő fogaskerék ikonnal vagy
a `⌘,` (`Ctrl+,` Linuxon és Windowson) billentyűkombinációval. Egy lapként nyílik
meg, négy szakasszal egyetlen görgethető oldalon.

## AI-szolgáltató

Válassza ki az aktív **Szolgáltatót**, és állítsa be. Az elérhető szolgáltatók:
Dóru AI, Ollama, LM Studio, Egyéni (OpenAI-kompatibilis) és ACP-ügynök. A szakasz a
kiválasztott szolgáltatóval változik — például a Dóru AI a modell letöltési
vezérlőit mutatja, a helyi szolgáltatók a végpontot, a kulcsot, a modelllistát, a
következtetést és a kapcsolattesztet, az ACP pedig a parancsot és az
argumentumokat. Az egyes szolgáltatók beállítási folyamatához lásd
[MI-szolgáltatók és modellek](ai-providers.md).

## Téma

A **Téma** legördülő menü a beépített és a felhasználói témákat listázza. Egy téma
kiválasztása azonnal alkalmazza, és kiírja a `settings.json`-ba; az operációs
rendszer megjelenése dönt a sötét és a világos paletta között. A **Témák
mappájának megnyitása** megnyitja a mappát, ahol a felhasználói témáfájljai élnek.
Lásd [Témák](themes.md).

## Diagnosztika

A **Naplófájl megnyitása** megnyitja a `doru.log` fájlt az alkalmazás
adatkönyvtárából (létrehozza, ha még semmit nem naplóztak). A napló 5 MB-nál
`doru.old.log` fájlra váltódik. A naplószintekről és környezeti változókról lásd
[Konfigurációs fájlok](configuration.md).

## Névjegy

Az alkalmazás verzióját és a **Harmadik féltől származó megjegyzések** gombot
mutatja, amely egy lapot nyit a csomagolt nyílt forráskódú csomagok licencével.

## Egyéb beállítások

Nincs alkalmazáson belüli beállítás a nyelvhez (a felület az operációs rendszert
követi), a sötét/világos megjelenéshez (az operációs rendszer megjelenése dönt) vagy
a frissítésekhez (a frissítések a csomagkezelőtől érkeznek). A Beállításokban
végzett módosítások a `settings.json`-ba íródnak; a fájl kézzel is szerkeszthető, és
az alkalmazás élőben felismeri a változásokat. A teljes referenciáért lásd
[Konfigurációs fájlok](configuration.md).
