---
source-hash: 8b74e0c82d63
---

# Nastavení

**Nastavení** otevřete ikonou ozubeného kola dole na panelu aktivit nebo pomocí `⌘,` (`Ctrl+,` na Linuxu a Windows). Otevře se jako karta se čtyřmi sekcemi na jedné rolovací stránce.

## Poskytovatel AI

Zvolte aktivního **Poskytovatele** a nakonfigurujte ho. Dostupné poskytovatelé jsou Dóru AI, Ollama, LM Studio, Vlastní (kompatibilní s OpenAI) a Agent ACP. Sekce se mění podle zvoleného poskytovatele — například Dóru AI zobrazuje ovládací prvky pro stažení modelu, místní poskytovatelé zobrazují endpoint, klíč, seznam modelů, uvažování a test připojení a ACP zobrazuje příkaz a argumenty. Viz [Poskytovatelé AI a modely](ai-providers.md) pro postup nastavení jednotlivých poskytovatelů.

## Motiv

Rozbalovací nabídka **Motiv** uvádí vestavěné a uživatelské motivy. Volba motiv okamžitě použije a zapíše do `settings.json`; vzhled operačního systému rozhoduje mezi tmavou a světlou paletou. **Otevřít složku motivů** otevře složku, kde žijí soubory uživatelských motivů. Viz [Motivy](themes.md).

## Diagnostika

**Otevřít soubor protokolu** otevře `doru.log` ze složky s daty aplikace (vytvoří ho, pokud se ještě nic nezaznamenalo). Protokol se otáčí při 5 MB na `doru.old.log`. Viz [Konfigurační soubory](configuration.md) pro úrovně protokolu a proměnné prostředí.

## O aplikaci

Zobrazuje verzi aplikace a tlačítko **Oznámení třetích stran**, které otevře kartu s licencemi dodávaných open-source balíčků.

## Další nastavení

V aplikaci není nastavení jazyka (rozhraní se řídí operačním systémem), tmavého/světlého vzhledu (rozhoduje vzhled OS) ani aktualizací (aktualizace přicházejí ze správce balíčků). Změny provedené v Nastavení se zapisují do `settings.json`; soubor lze upravovat i ručně a změny se načítají za běhu. Viz [Konfigurační soubory](configuration.md) pro úplnou referenci.
