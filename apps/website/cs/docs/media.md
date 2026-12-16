---
source-hash: b3c8ed481af5
---

# Média

Mediální záznam je jeden soubor s obrázkem (nebo externí odkaz na obrázek), jeho název a historické datum a záznamy, ke kterým je propojen. Pohled **Média** uvádí celou knihovnu; kliknutím na mediální záznam otevřete jeho kartu.

## Přidávání médií

**Přidat média** otevře nabídku se dvěma volbami:

- **Z počítače…** otevře výběr souborů s vícenásobným výběrem pro obrázky JPEG a AVIF. Obrázky JPEG se převedou na AVIF; soubory AVIF zůstanou beze změny. Každý soubor se uloží do `media/` vedle souboru `.doru`. Soubory se pojmenovávají podle obsahu, takže přidání stejného obrázku dvakrát sdílí jeden soubor. Nepodporované soubory se přeskočí a aplikace odmítne soubory nad 100 MB, obrázky nad 100 megapixelů a animované soubory AVIF.
- **Z odkazu** vyžádá přímý odkaz `http(s)` na obrázek JPEG nebo AVIF. Dóru obrázek stáhne a uloží ho jako místní kopii AVIF; zdrojový odkaz se u záznamu neuchovává. Pokud stažení přes odkaz selže nebo nejde o podporovaný obrázek, zobrazí se chyba a nic se nepřidá.

Média lze přidat také přímo ze sekce **Média** záznamu pomocí ovládacího prvku **Přidat média**.

## Mediální záznamy

Karta média zobrazuje náhled, pole **Název** a **Datum** a výběr **Související s**. Mediální záznam lze propojit s jednou nebo více osobami, rodinami, událostmi, prameny, místy nebo úkoly. **Poznámky**, **Citace pramenů** a **Úkoly** připojují záznamy k samotnému médiu. Média nemají sekci kontaktů.

**Smazat médium** vyžádá potvrzení a odstraní záznam a, pokud na něj neodkazuje žádný jiný záznam, místní kopii jeho souboru. Smazání kopie souboru nelze vrátit zpět, i když vrácení zpět obnoví záznam v databázi. Externí mediální odkaz bez místního souboru (například neúspěšné vzdálené stažení z importovaného souboru GEDCOM) zobrazuje zástupný obrázek.

## Hlavní fotografie a odkazy

V sekci **Média** záznamu dlaždice zobrazují propojené obrázky:

- Hvězda **Nastavit jako hlavní fotografii** zvolí hlavní fotografii záznamu, která se pak zobrazuje na kartě nebo v záhlaví. Když není nastaveno primární propojení, použije se první viditelný propojený místní obrázek.
- **Otevřít médium** otevře kartu média.
- **Odpojit od tohoto záznamu** odebere pouze toto propojení, včetně posledního; mediální záznam zůstane v knihovně.
- **Smazat médium** odstraní mediální záznam a kopii jeho souboru, na kterou neexistuje jiný odkaz.
- **Připojit existující médium** propojí existující mediální záznam s tímto záznamem.

Smazání cílového záznamu odebere pouze jeho propojení, takže médium může zůstat bez propojení a stále se zobrazuje v pohledu Média. V importovaném souboru GEDCOM se záznam `OBJE` s několika soubory změní na jednu kartu média pro každý soubor; alternativní formáty `TRAN` se neimportují.
