---
source-hash: 06873577631b
---

# Témák

A felület CSS egyéni tulajdonságokkal van stilizálva, amelyek alkalmazás szintjén
érvényesülnek — egy téma soha nem projektenként. Válasszon témát a **Beállítások →
Téma** helyen, vagy állítsa be a `"theme"` értékét a `settings.json`-ban (lásd
[Konfigurációs fájlok](configuration.md)). A sötét vagy világos mód egyetlen
illetékese az operációs rendszer megjelenése: egy témafájl mindkét palettát
tartalmazza, és a Dóru azonnal vált, amikor az operációs rendszer vált.

## Beépített témák

Minden beépített témának van sötét és világos palettája:

| Téma azonosítója | Megjelenített név |
| --- | --- |
| `doru` | Dóru (alapértelmezett) |
| `one-dark` | One Dark |
| `github` | GitHub |
| `solarized` | Solarized |
| `gruvbox` | Gruvbox |
| `catppuccin` | Catppuccin |
| `ayu` | Ayu |
| `rose-pine` | Rosé Pine |
| `everforest` | Everforest |

Az alapértelmezett Dóru-paletta az alkalmazás ikonját követi: mély erdei zöld meleg
papírtónusokkal. A sötét paletta a közel fekete, zöldes tónusú vászonról világosabb
keretre és előbukkanó panelekre rétegezi a felületeket; a világos paletta meleg
papírt és krémszínt használ.

## Felhasználói témák

Helyezzen egy `<id>.json` fájlt az alkalmazás adatkönyvtárán belüli `themes`
mappába (ugyanoda, ahol a `settings.json` él; használja a **Témák mappájának
megnyitása** lehetőséget a Beállításokban a megnyitásához). Ezután válassza ki a
**Beállítások → Téma** helyen, vagy írja be a `"theme": "<id>"` értéket a
`settings.json`-ba. Egy felhasználói téma, amelynek azonosítója megegyezik egy
beépítettével, felülírja azt.

A témafájlokat az alkalmazás figyeli: fájl hozzáadása, szerkesztése vagy eltávolítása
az alkalmazás újraindítása nélkül érvényesül, és a Beállítások témalistája
frissül. Egy hibás vagy a sémának nem megfelelő fájl kimarad és elrejtőzik a
listából, figyelmeztetés kerül a naplóba.

A témafájl egyszerű JSON (kommentek nélkül):

```json
{
  "$schema": "https://doru.family/theme.json",
  "name": "My theme",
  "dark": {
    "bg-canvas": "#0f1311",
    "bg-chrome": "#161a17",
    "fg": "#c7cdc8",
    "accent": "#63a37f",
    "ring": "0 0 0 0.5px rgba(255, 255, 255, 0.14)"
  },
  "light": {
    "bg-canvas": "#fdfcf9",
    "bg-chrome": "#f2efe7",
    "fg": "#1f2621",
    "accent": "#3f7355",
    "ring": "0 0 0 0.5px rgba(0, 0, 0, 0.12)"
  }
}
```

A fájlnév (`.json` nélkül) a téma azonosítója; a `name` a megjelenített név, amely
az azonosítóra esik vissza. A `dark` és a `light` objektumok palettakulcsot
képeznek le bármilyen CSS értékre; minden kulcs `--doru-<key>` egyéni tulajdonsággá
válik. A kihagyott kulcsok megtartják alapértéküket. Adja hozzá a `$schema` sort,
hogy automatikus kiegészítést és ellenőrzést kapjon a JSON Schemát értő
szerkesztőkben. A beépített témák csak olvashatók, és az alkalmazás erőforrásaiban
élnek.

## Palettaváltozók

| Változó | Jelentés |
| --- | --- |
| `bg-canvas` | szerkesztő háttér és lapsáv |
| `bg-chrome` | tevékenységsáv, oldalsávok, lebegő panel felülete |
| `bg-chrome-active` | aktív lap és aktív keretfelületek |
| `bg-raised` | kártyák, chipek, a csevegésbevitel |
| `bg-popover` | menük és választók |
| `bg-input` | gombok, beviteli mezők, választómezők |
| `fg` | fő szöveg |
| `fg-muted` | halványított szöveg |
| `fg-faint` | nagyon halvány szöveg |
| `border` | hajszálvonalak |
| `border-strong` | erősebb szegélyek |
| `accent` | kiemelő szín (erdei/zsályazöld) |
| `accent-hover` | rámutatott kiemelés |
| `accent-active` | lenyomott kiemelés |
| `on-accent` | szöveg a kiemelő háttéren |
| `accent-alpha` | áttetsző kiemelés (chipek, csevegőbuborékok) |
| `overlay-hover` | rámutatás átfedése |
| `overlay-pressed` | lenyomás átfedése |
| `success` | a siker állapot színe |
| `warning` | a figyelmeztetés állapot színe |
| `danger` | a veszély állapot színe |
| `info` | az információ állapot színe |
| `ring` | 0.5px emelési gyűrű (box-shadow érték) |

Ugyanez a kulcsnévre adás felülírhat más, beépített alapértelmezéssel rendelkező
`--doru-*` tokent is: a geometriát (`radius-sm` / `radius-md` / `radius-lg` = 4 / 6 /
8 px, `control-height` = 28 px, `panel-gutter` = 4 px, `panel-radius` = 8 px), a
térköz tokeneket, a `focus` értéket (alapértelmezés: `accent`), valamint a
pedigrévonalak árnyalatait: `line-paternal` és `line-maternal`.
