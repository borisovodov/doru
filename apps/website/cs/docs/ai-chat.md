---
source-hash: 936ca61bd37b
---

# Chat s AI

Chat s AI v aplikaci, **Chat s agentem**, umožňuje asistentovi číst a upravovat váš strom prostřednictvím vestavěných nástrojů. Funguje s jakýmkoli nastaveným poskytovatelem AI; viz [Poskytovatelé AI a modely](ai-providers.md).

## Otevření panelu chatu

Panel **Chat s agentem** se nachází na pravé straně okna. Přepínejte ho tlačítkem v záhlaví okna, **Zobrazení → Přepnout chat s agentem AI** nebo pomocí `⌘⌥B` (`Ctrl+Alt+B` na Linuxu a Windows). Tažením levého oddělovače měníte jeho šířku. Panel je na úrovni okna: při přepínání karet zůstává stejný. Ve výchozím nastavení je otevřený a jeho otevřený stav se mezi spuštěními nepamatuje.

Pokud ještě není nastaven žádný poskytovatel AI a je vybrán Dóru AI, panel nabízí **Stáhnout Dóru AI** pro místní model a pod ním **Otevřít nastavení**. Během stahování se na jeho místě zobrazují průběh a zrušení; po zrušení se obě možnosti vrátí. Po nainstalování modelu se otevře chat. Pokud je vybrán jiný, dosud nenastavený poskytovatel, panel zobrazuje pouze **Otevřít nastavení**.

## Chatové relace

Záhlaví panelu spravuje konverzace uložené pro každý projekt:

- Výběr **Relace chatu** uvádí uložené relace; **Nový chat** vytvoří novou a **Smazat chat** okamžitě odstraní aktivní relaci bez potvrzení. Tyto ovládací prvky jsou zakázané, dokud běží odpověď.
- Nová relace se jmenuje **Chat bez názvu**. Po první zprávě dostane název první zprávy uživatele, zkrácený na nejvýše 60 znaků. Akce pro přejmenování neexistuje.
- Relace se ukládají do složky s daty aplikace, nikoli do souboru `.doru`; viz [Konfigurační soubory](configuration.md). Import GEDCOM, který ještě nebyl uložen, používá dočasný klíč projektu, takže jeho relace zůstanou oddělené i po jeho uložení.

## Zprávy a odpovědi

- Napište do pole zprávy a stiskněte `Enter` pro odeslání; `Shift+Enter` vloží nový řádek.
- Během streamování odpovědi se tlačítko **Odeslat** změní na **Zastavit** a objeví se indikátor přemýšlení. **Zastavit** zruší běh, odstraní rozpracovanou výměnu a vrátí váš text do vstupního pole k úpravě. Zrušená výměna se neuloží. Změny nástrojů, které již proběhly, zůstanou provedené: s Dóru AI, Ollamou, LM Studiem nebo vlastním poskytovatelem kompatibilním s OpenAI je lze vrátit zpět v okně, zatímco změny agenta ACP nelze z okna vrátit zpět.
- Odpovědi se vykreslují jako Markdown (nadpisy, seznamy, tabulky, seznamy úkolů, bloky kódu). Surové HTML se nevykresluje a obrázky se nenačítají. Odkazy se otevírají ve vašem prohlížeči a povoleny jsou pouze odkazy `http:`/`https:`.
- Aktivita nástrojů se zobrazuje pod odpovědí jako kroky **Nástroj: název** se zkráceným výsledkem (asi 400 znaků) nebo chybovou zprávou.
- Každá odpověď s textem nebo chybou má tlačítko **Kopírovat odpověď**, které zkopíruje její surový Markdown do schránky.
- V jednom okně běží vždy jedna odpověď. Chyby se v odpovědi zobrazí jako upozornění a uloží se do přepisu relace.

## Co může agent změnit

Chat a externí klienti MCP sdílejí jednu sadu nástrojů:

- `query_persons`, `get_person`, `get_stats` čtou osoby a rodiny.
- `add_person` a `update_person` přidají osobu nebo upraví pohlaví a jména.
- `add_relative` vytvoří nebo propojí dítě, manžela/manželku, rodiče nebo sourozence.
- `get_family` a `update_family` čtou rodinu a odebírají partnery nebo děti nebo mění typy vztahů dětí.
- `add_fact`, `update_fact` a `delete_fact` přidávají, upravují a mažou fakta a události osoby nebo rodiny.

Nástroje pokrývají pouze osoby, jména, rodiny, fakta a místa připojená k faktům. Nemohou upravovat prameny, poznámky, citace, média, adresy, archivy ani úkoly. Agent automaticky nevidí vaši otevřenou kartu ani osobu ve fokusu; informace si vyhledá svými nástroji. Argumenty nástrojů se před spuštěním zkontrolují, ale neexistují výzvy k potvrzení ani oprávnění — úpravy se provedou okamžitě.

## Zpět a historie

Úpravy provedené chatem v aplikaci s Dóru AI, Ollamou, LM Studiem nebo vlastním poskytovatelem kompatibilním s OpenAI běží ve vlastní historii okna a lze je vrátit pomocí **Zpět**. Úpravy provedené pomocí **agenta ACP** běží v samostatném pomocném procesu a nelze je z okna vrátit zpět; viz [Server MCP a externí agenti](mcp.md). Historie zpět je v paměti a ztratí se při zavření projektu nebo restartování aplikace. Přepis chatu je jediným záznamem o tom, co agent udělal — neexistuje samostatný auditní protokol.

## Příklady promptů

- *„Najdi všechny narozené před rokem 1850.“*
- *„Přidej Ivanu Petrovovi dítě jménem Alexej, narozené kolem roku 1923.“*
- *„Odstraň nadbytečné jméno Anya od Anny Kovalevové.“*
- *„Označ Petra Petrova jako adoptované dítě v rodině Ivana Petrova.“*
