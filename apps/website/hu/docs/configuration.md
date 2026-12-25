---
source-hash: 58829220a2c5
---

# Konfigurációs fájlok

## Adatkönyvtár

A Dóru a globális fájljait az alkalmazás adatkönyvtárában tárolja:

| Platform | Útvonal |
| --- | --- |
| macOS | `~/Library/Application Support/Doru` |
| Linux | `~/.config/Doru` |
| Windows | `%APPDATA%\Doru` |
| Linux (Flatpak) | `~/.var/app/org.doru.doru/config/Doru` |

Állítsa be a `DORU_USER_DATA` környezeti változót más adatkönyvtár használatához. Izolált profilokhoz és tesztekhez hasznos.

A könyvtár a következőket tartalmazza: `settings.json`, `secrets.json`, `themes/`,
`models/`, `sessions/`, `recent.json`, `session.json` és a naplók. Lásd
[Adatok, adatvédelem és biztonsági mentések](data-backups.md) a tartalmukról és
arról, mit érdemes másolni.

## settings.json

A `settings.json` az első indításkor jön létre, csak egy `$schema` hivatkozással.
Az alapértelmezések az alkalmazásban élnek; a fájl csak a kifejezett felülírásokat
rögzíti, így az új alapértelmezések az alkalmazásfrissítésekkel érkeznek. A
Beállításokban végzett módosítások ide íródnak, a kézzel végzett szerkesztéseket
pedig az alkalmazás futása közben azonnal felismeri.

A fájl JSONC — a megjegyzések és a záró vesszők engedélyezettek —, és a
`https://doru.family/settings.json` címen közzétett séma automatikus kiegészítést
biztosít a JSON Schemát támogató szerkesztőkben. A fájl szigorúan ellenőrzött: ha
nem olvasható be vagy ismeretlen kulcsot tartalmaz, az üres sablonnal
helyettesítődik, és figyelmeztetés kerül a naplóba.

| Mező | Típus | Jelentés |
| --- | --- | --- |
| `$schema` | string | Hivatkozás a közzétett sémára. |
| `theme` | string | Téma azonosítója (a fájlnév `.json` nélkül). Alapértelmezés: `doru`. |
| `ai.provider` | string | Az aktív szolgáltató azonosítója: `doru`, `ollama`, `lmstudio`, `custom` vagy `acp`. Alapértelmezés: `doru`; az ismeretlen azonosítók visszaesnek a `doru`-ra. |
| `ai.providers.<id>.baseUrl` | string | A szolgáltató API alap URL-je. Hagyja ki az előbeállítás alapértelmezéséhez; az `acp` esetén figyelmen kívül marad. |
| `ai.providers.<id>.model` | string | A szolgáltató modellneve. Hagyja ki az előbeállítás alapértelmezéséhez; az `acp` esetén figyelmen kívül marad. |
| `ai.providers.<id>.reasoning` | string | Következtetési szint: `none`, `minimal`, `low`, `medium`, `high`, `xhigh` vagy `max`. Hagyja ki a szolgáltató alapértelmezéséhez; az `acp` esetén figyelmen kívül marad. |
| `ai.providers.<id>.command` | string | Csak `acp` esetén: az elindítandó ügynök bináris fájlja. |
| `ai.providers.<id>.args` | string[] | Csak `acp` esetén: az ügynökparancs argumentumai. |

Minden szolgáltató saját bejegyzést tart az `ai.providers` alatt; csak az aktív
szolgáltató bejegyzése használódik, a többi pedig visszaáll a visszaváltáskor.
Ne írjon üres karakterláncot a `baseUrl` vagy a `model` mezőbe — hagyja ki a
kulcsot, hogy az előbeállítás alapértelmezésére essen vissza; a kifejezetten
üres érték megőrződik, és a szolgáltatót beállítatlanul hagyja.

Példa:

```jsonc
{
  "$schema": "https://doru.family/settings.json",
  "theme": "doru",
  "ai": {
    "provider": "doru",
    "providers": {
      "ollama": { "model": "llama3.2" },
      "custom": { "baseUrl": "https://example.com/v1", "model": "my-model", "reasoning": "medium" },
      "acp": { "command": "my-acp-agent", "args": ["--stdio"] }
    }
  }
}
```

## secrets.json

Az API-kulcsok külön, a `secrets.json` fájlban tárolódnak az adatkönyvtárban
`0600` móddal:

```json
{ "apiKeys": { "custom": "sk-…" } }
```

A fájl egyszerű JSON, nem titkosított, és nem az operációs rendszer
kulcstárolójában van. A kulcsok szolgáltató-azonosítóval kulcsoltak, soha nem
íródnak a `settings.json`-ba, és mentés után az alkalmazás soha nem mutatja meg
őket újra. Az utolsó kulcs törlése törli a fájlt.

## Naplók és környezet

Az alkalmazás diagnosztikai bejegyzéseket fűz a `doru.log` fájlhoz az
adatkönyvtárban. A fájl 5 MB-nál váltódik; az előző fájl `doru.old.log` néven
marad meg. Az alapértelmezett részletesség `warn` (a fejlesztői buildek `debug`
szinten naplóznak); felülírásához állítsa be a
`DORU_LOG_LEVEL=trace|debug|info|warn|error` értéket. A beállítások és témák
sémaérvényesítési figyelmeztetései ide kerülnek. A Beállítások **Naplófájl
megnyitása** gombja igény szerint létrehozza a fájlt, ha még semmit nem
naplóztak.

Az alapértelmezett szinten a külső eszközök hibái (például egy ACP-ügynök, amely nem indul el vagy nem válaszol) a naplóban a diagnosztikai kimenetük korlátozott végződését tartalmazzák. A `DORU_LOG_LEVEL=debug` emellett az ACP-ügynökök teljes stderr-folyamát soronként rögzíti. Az MCP-kiszolgáló külön Node-folyamatként fut: az őt indító kliensek a standard hibakimenetről olvassák a diagnosztikáját, míg a csevegésből ACP-ügynökön keresztül indított segédprogram a figyelmeztetéseit és hibáit is a `doru.log` fájlhoz fűzi (a `DORU_LOG_FILE` használatával). A napló fájlútvonalakat és eszközkimenetet tartalmazhat; megosztás előtt nézze át.
