---
source-hash: de86eb2425cb
---

# Data, soukromí a zálohy

## Co zůstává na vašem počítači

Vaše data jsou obyčejný soubor — a zůstávají vaše. Dóru nemá účty, žádný cloudový backend, žádnou telemetrii, žádné analytiky ani žádné kontroly aktualizací. Nic se nikam nenahrává, pokud *vy* nenastavíte vzdáleného poskytovatele AI nebo neotevřete obsah ze sítě:

- **Poskytovatel AI.** Zprávy a záznamy ze stromu, které si asistent načte prostřednictvím svých nástrojů, se odesílají poskytovateli, kterého nastavíte. Místní poskytovatelé (Dóru AI, Ollama, LM Studio) běží na vašem počítači; Dóru AI si model jednou stáhne z Hugging Face po stisknutí **Stáhnout** a poté funguje zcela offline.
- **Vzdálená média.** Přidání médií **Z odkazu** nebo otevření souboru GEDCOM s URL médií `http(s)` tyto obrázky stáhne ze sítě. Neúspěšná stažení zůstanou jako externí odkazy se zástupným obrázkem.
- **Agenti ACP.** Agent ACP je externí program, který nastavíte; jeho vlastní síťová aktivita je mimo kontrolu Dóru.
- **Soubory projektů.** Soubor `.doru` je prostá databáze SQLite a není šifrovaný. Klíče API se ukládají do `secrets.json` ve složce s daty aplikace s režimem `0600`, jako prostý JSON, nikoli v šifrované keychain. Projekt a datový adresář proto přiměřeně chraňte.

## Kde data žijí

Projekt se skládá ze souboru `.doru` a volitelné složky `media/` vedle něj. Složka s daty aplikace obsahuje globální soubory (tabulka cest je v [Konfiguračních souborech](configuration.md)):

- `settings.json` — explicitní přepisy nastavení.
- `secrets.json` — klíče API pro poskytovatele AI (režim `0600`).
- `themes/` — vaše soubory motivů.
- `models/` — stažený model Dóru AI.
- `sessions/` — chatové relace, pro každý projekt jedna složka pojmenovaná hashem obsahující `index.json` a jeden přepis `.jsonl` na relaci.
- `recent.json` — nedávné projekty (a macOS security-scoped bookmarks).
- `session.json` — otevřená okna projektů obnovená při spuštění.
- `doru.log` a `doru.old.log` — protokoly.

Importovaný projekt GEDCOM žije v dočasné složce, dokud ho poprvé neuložíte; před tímto uložením ho nelze zálohovat jako soubor `.doru`. Přejmenovaný nebo přesunutý projekt získá novou cestu, takže jeho staré chatové relace s ním již nejsou spojeny a měli byste je zálohovat zvlášť, pokud je potřebujete.

## Zálohování a obnovení

Chcete-li projekt zálohovat, zastavte všechny procesy, které do něj mohou zapisovat — zavřete ho v Dóru a zastavte všechny klienty MCP nebo agenty ACP, kteří ho používají — a potom zkopírujte soubor `.doru` a složku `media/` vedle něj. To je vše. Obnovení znamená zkopírovat soubor `.doru` a složku `media/` zpět, zatímco je projekt zavřený a neběží žádní další zapisující.

Protože projekt je databáze SQLite s rollback žurnálem, havárie může vedle něj zanechat žurnál. Otevřete projekt jednou v Dóru, aby SQLite mohl obnovit případný zbývající žurnál, a potom ho před kopírováním nebo obnovením zavřete. Pokud projekt nelze otevřít, odsuňte poškozený soubor `.doru` a případný zbývající žurnál stranou, než obnovíte zálohu.

Před verzí 1.0 se schéma projektu mění bez migrací: soubor `.doru` zapsaný jiným buildem se odmítne, místo aby se upgradoval. Zálohy udržujte svázané s buildem, který je vytvořil; totéž platí pro import GEDCOM, který mapuje data do aktuálního modelu a může vypustit pole, která model nereprezentuje.

## Synchronizace mezi počítači

Dóru nemá vestavěný synchronizační mechanismus — projekty jsou obyčejné soubory a jejich synchronizace je na vás: iCloud Drive, Dropbox, rclone, rsync, USB flash disk, cokoli preferujete.

Jedno upozornění: soubor `.doru` je databáze SQLite a synchronizace **otevřeného** projektu v reálném čase pomocí nástroje pro synchronizaci souborů může zkopírovat soubor v napůl zapsaném stavu a poškodit ho. Bezpečný postup je: před synchronizací projekt (nebo aplikaci) zavřete a zastavte všechny ostatní zapisující procesy. Řádně zavřený projekt, do kterého nezapisuje nikdo jiný, lze bezpečně zkopírovat. Po havárii otevřete projekt jednou v Dóru, aby SQLite mohl vrátit zpět případný zbývající žurnál, a potom ho před kopírováním zavřete. Pokud projekt nelze otevřít, odsuňte poškozený soubor `.doru` a případný zbývající žurnál stranou, než obnovíte zálohu.

Soubor `.doru` je binární a mění se při každém zápisu, takže historie ve správě verzí bude obsahovat binární, nikoli čitelné rozdíly; commitujte ho, dokud je projekt zavřený, a pamatujte, že změny schématu mezi buildy mohou starší soubor učinit nečitelným.
