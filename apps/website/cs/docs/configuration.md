---
source-hash: 58829220a2c5
---

# Konfigurační soubory

## Datový adresář

Dóru ukládá své globální soubory do datového adresáře aplikace:

| Platforma               | Cesta                                                         |
| ----------------------- | ------------------------------------------------------------- |
| macOS                   | `~/Library/Application Support/Doru`                          |
| Linux                   | `~/.config/Doru`                                              |
| Windows                 | `%APPDATA%\Doru`                                              |
| Linux (Flatpak)         | `~/.var/app/org.doru.doru/config/Doru`                        |

Nastavte `DORU_USER_DATA` pro použití jiného datového adresáře. Hodí se pro izolované profily a testy.

Adresář obsahuje `settings.json`, `secrets.json`, `themes/`, `models/`, `sessions/`, `recent.json`, `session.json` a protokoly. Viz [Data, soukromí a zálohy](data-backups.md) pro obsah jednotlivých položek a to, co kopírovat.

## settings.json

`settings.json` se vytvoří při prvním spuštění pouze s odkazem `$schema`. Výchozí hodnoty žijí v aplikaci; soubor zaznamenává jen explicitní změny, takže nové výchozí hodnoty přicházejí s aktualizacemi aplikace. Změny provedené v Nastavení se zapisují sem a ruční úpravy se načítají za běhu, dokud aplikace běží.

Soubor je JSONC — komentáře a koncové čárky jsou povoleny — a publikované schéma na `https://doru.family/settings.json` poskytuje automatické doplňování v editorech podporujících JSON Schema. Soubor se validuje striktně: pokud ho nelze analyzovat nebo obsahuje neznámý klíč, nahradí se prázdnou šablonou a do protokolu se zapíše varování.

| Pole                           | Typ      | Význam                                                                                           |
| ------------------------------ | -------- | ------------------------------------------------------------------------------------------------ |
| `$schema`                      | string   | Odkaz na publikované schéma.                                                                       |
| `theme`                        | string   | ID motivu (název souboru bez `.json`). Výchozí `doru`.                                             |
| `ai.provider`                  | string   | ID aktivního poskytovatele: `doru`, `ollama`, `lmstudio`, `custom` nebo `acp`. Výchozí `doru`; neznámá ID se vrátí k `doru`. |
| `ai.providers.<id>.baseUrl`    | string   | Základní URL API daného poskytovatele. Vynechte pro výchozí hodnotu předvolby; ignoruje se pro `acp`.            |
| `ai.providers.<id>.model`      | string   | Název modelu daného poskytovatele. Vynechte pro výchozí hodnotu předvolby; ignoruje se pro `acp`.              |
| `ai.providers.<id>.reasoning`  | string   | Úroveň uvažování: `none`, `minimal`, `low`, `medium`, `high`, `xhigh` nebo `max`. Vynechte pro výchozí hodnotu poskytovatele; ignoruje se pro `acp`. |
| `ai.providers.<id>.command`    | string   | Pouze pro `acp`: binární soubor agenta ke spuštění.                                                |
| `ai.providers.<id>.args`       | string[] | Pouze pro `acp`: argumenty pro příkaz agenta.                                                     |

Každý poskytovatel si ponechává vlastní položku pod `ai.providers`; použije se pouze položka aktivního poskytovatele a ostatní se obnoví při přepnutí zpět. Nepište prázdné řetězce pro `baseUrl` nebo `model` — vynechejte klíč pro návrat k výchozí hodnotě předvolby; explicitní prázdná hodnota se zachová a ponechá poskytovatele nenastaveného.

Příklad:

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

Klíče API se ukládají odděleně do `secrets.json` v datovém adresáři s režimem `0600`:

```json
{ "apiKeys": { "custom": "sk-…" } }
```

Soubor je prostý JSON a není šifrovaný ani uložený v keychain OS. Klíče jsou klíčované podle ID poskytovatele, nikdy se nezapisují do `settings.json` a aplikace je po uložení již nikdy nezobrazí. Smazání posledního klíče soubor odstraní.

## Protokoly a prostředí

Aplikace připisuje diagnostiku do `doru.log` v datovém adresáři. Soubor se otáčí při 5 MB; předchozí soubor zůstává jako `doru.old.log`. Výchozí podrobnost je `warn` (vývojové buildy logují na `debug`); přepište ji nastavením `DORU_LOG_LEVEL=trace|debug|info|warn|error`. Varování z validace schématu pro nastavení a motivy se zaznamenávají sem. **Otevřít soubor protokolu** v Nastavení vytvoří soubor na vyžádání, pokud se ještě nic nezaznamenalo.

Při výchozí úrovni obsahují chyby externích nástrojů (například ACP agenta, který se nespustí nebo neodpoví) v protokolu omezené konce diagnostického výstupu. `DORU_LOG_LEVEL=debug` navíc zaznamenává celý řádek po řádku proud stderr ACP agentů. Server MCP běží jako samostatný proces Node: klienti, kteří ho spouštějí, čtou jeho diagnostiku ze standardního chybového výstupu, zatímco pomocník spuštěný z chatu přes ACP agenta také připisuje svá varování a chyby do `doru.log` (přes `DORU_LOG_FILE`). Protokol může obsahovat cesty k souborům a výstup nástrojů; před sdílením ho zkontrolujte.
