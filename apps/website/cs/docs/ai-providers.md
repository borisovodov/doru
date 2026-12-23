---
source-hash: 49dce4f19334
---

# Poskytovatelé AI a modely

Poskytovatel AI se konfiguruje v **Nastavení → Poskytovatel AI** (ikona ozubeného kola na panelu aktivit nebo `⌘,` / `Ctrl+,`). Dóru podporuje pět poskytovatelů: **Dóru AI**, **Ollama**, **LM Studio**, **Vlastní (kompatibilní s OpenAI)** a **Agent ACP**. Každý poskytovatel si ponechává vlastní uloženou konfiguraci (model, základní URL, uvažování, klíč nebo příkaz ACP), takže přepnutí poskytovatele obnoví předchozí nastavení. Pokud aktivní poskytovatel ještě není nastaven, zobrazí se nápověda.

## Dóru AI

**Dóru AI** je výchozí poskytovatel při čisté instalaci. Běží zcela na vašem počítači, bez účtu a bez připojení k internetu poté, co je model stažen.

- Model je Qwen3.5-9B (Q4_K_M GGUF, asi 6 GB, Apache-2.0 — viz [karta modelu](https://huggingface.co/Qwen/Qwen3.5-9B)). Ukládá se do složky s daty aplikace pod `models/`.
- Dóru AI vyžaduje alespoň 16 GB RAM. Na počítači pod tímto limitem je tlačítko **Stáhnout** zakázané a nápověda vysvětluje proč.
- Stiskněte **Stáhnout** pro stažení modelu. Stahování zobrazuje průběh a lze ho zrušit; po opětovném spuštění naváže tam, kde skončilo. Hotový soubor se ověří proti pevně stanovené velikosti a hashi SHA-256.
- Když je model nainstalován, sekce nabízí **Odebrat model**; když je k dispozici aktualizovaný model, nabízí **Aktualizovat**.
- Dóru spouští dodávaný místní engine naslouchající pouze na `127.0.0.1` a pevně vypíná režim přemýšlení modelu. Model se znovu načte při prvním použití.

## Ollama a LM Studio

Tito poskytovatelé komunikují s místním serverem, který spouštíte sami. Klíč API není potřeba.

| Poskytovatel | Výchozí základní URL           |
| ------------ | -------------------------------- |
| Ollama       | `http://localhost:11434/v1`      |
| LM Studio    | `http://localhost:1234/v1`       |

Nejprve spusťte server a poté zvolte poskytovatele. Seznam modelů se načte od poskytovatele; stiskněte **Načíst modely od poskytovatele**, pokud se ještě nenačetl. Z rozbalovací nabídky zvolte **Model**. Pokud uložený model již není v načteném seznamu, nahradí se prvním dostupným modelem; neúspěšné načtení uložený model ponechá.

## Vlastní (kompatibilní s OpenAI)

Pro jakýkoli endpoint kompatibilní s OpenAI:

1. Zadejte jeho **Základní URL**.
2. Volitelně vložte **Klíč API** a stiskněte **Uložit klíč**. Uložený klíč se zobrazí jako **Uloženo na tomto počítači**; **Smazat klíč** ho odstraní.
3. Stiskněte **Načíst modely od poskytovatele** a zvolte **Model**.
4. Po zvolení modelu nastavte **Uvažování**, pokud ho model podporuje, a pomocí **Otestovat připojení** zkontrolujte endpoint.

## Agent ACP

**Agent ACP** komunikuje přes Agent Client Protocol. Zvolte poskytovatele, zadejte **Příkaz agenta** a volitelně **Argumenty** (oddělené mezerami; dělí se na mezerách, takže pokud argument sám obsahuje mezery, upravte přímo `settings.json`). Pro ACP neexistuje model, základní URL, klíč API, uvažování ani test připojení.

Dóru spustí agenta s pracovním adresářem ve složce projektu a předá mu strom prostřednictvím vlastního serveru MCP. Žádosti agenta o oprávnění se povolují automaticky. **Zastavit** ukončí proces agenta. Chyby jako chybějící příkaz, vypršení handshake nebo uzavřené připojení se zobrazí v chatu; zkontrolujte příkaz a argumenty v Nastavení. Úpravy ACP běží v samostatném pomocném procesu a nelze je z okna desktopu vrátit zpět.

## Modely, uvažování a klíče

- **Uvažování** se zobrazí po zvolení modelu. Možnosti jsou Výchozí, Žádné, Minimální, Nízké, Střední, Vysoké, Velmi vysoké a Maximální; použijí se pouze úrovně, které model podporuje, a nepodporovaná uložená úroveň se vrátí k výchozímu nastavení poskytovatele. ACP nemá ovládání uvažování.
- **Otestovat připojení** odešle malý požadavek poskytovateli a zobrazí **Připojeno** nebo chybu.
- Klíče API se nikdy neobjevují v `settings.json`. Ukládají se do `secrets.json` ve složce s daty aplikace s režimem `0600` jako prostý JSON (nešifrovaný, nikoli v keychain OS), podle ID poskytovatele. Smazání posledního klíče soubor odstraní. Klíč se po uložení již nikdy nezobrazí.
- Podkladový formát souboru a všechna pole jsou dokumentovány v [Konfiguračních souborech](configuration.md).
