---
source-hash: fe1d3431f56d
---

# YZ ve ajanlar

## Uygulama içi sohbet

Sohbet paneli pencerenin alt kısmındadır. Bir soru yazın; ajan yerleşik araçlarla ağacı okuyabilir ve düzenleyebilir: `tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`, `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`, `fact_delete`.

Konuşmalar **sohbet oturumları** olarak kaydedilir: sohbet panelinin başlığı oturumlarınızı listeler; aralarında geçiş yapabilir, yeni sohbet başlatabilir veya onları silebilirsiniz. Oturumlar proje başına uygulamanın veri dizininde (`.doru` dosyasının içinde değil) saklanır, başlık ilk mesajınızdan gelir ve her şey uygulama yeniden başlatmalarında korunur. Her yanıtta, ham markdown'ını sistem panosuna koyan bir kopyalama düğmesi vardır.

Sağlayıcı, `settings.json` dosyasının `ai` bölümünde yapılandırılır (bkz. [Ayarlar](settings.md)):

- **Sağlayıcı ön ayarları**: Ollama, LM Studio, özel bir OpenAI uyumlu uç nokta veya bir ACP ajanı. Bulut ön ayarları, entegrasyonları yeniden oluşturuldukça tek tek geri döner. Kimliği `"provider"` içinde ayarlayın; her ön ayar varsayılan bir temel URL sağlar, model ise Ayarlar sihirbazında seçilir — yerel uç noktalar için sağlayıcıdan getirilir, bulut ön ayarları için birlikte gelen katalogdan seçilir. Her sağlayıcı kendi yapılandırmasını (model, temel URL, akıl yürütme, anahtar) `"providers"` altında tutar — sağlayıcı değiştirmek her birinin kayıtlı kurulumunu geri yükler.
- **API anahtarları**, uygulamanın veri dizinindeki `secrets.json` (0600 modu) dosyasında, sağlayıcı kimliğine göre anahtarlanarak saklanır. Anahtar hiçbir zaman ayar dosyasında görünmez.

## Dóru AI (çevrimdışı asistan)

Varsayılan sağlayıcı **Dóru AI**'dır: tamamen bilgisayarınızda çalışan yerel bir asistan. YZ ayarlarında bir kez indirin (tek dosya, yaklaşık 3 GB); bundan sonra sohbet hesap ve internet bağlantısı olmadan çalışır. Yeni kurulumlarda varsayılan olarak seçilidir ve en az 8 GB RAM gerektirir.

İndirilen model Qwen3.5-4B'dir (Q4_K_M kuantize GGUF, Apache-2.0 lisansı — bkz. [model kartı](https://huggingface.co/Qwen/Qwen3.5-4B)). Ağırlıklar uygulama bildiriminde SHA-256 ile sabitlenir ve her indirmeden sonra doğrulanır.

## ACP ajanları

Agent Client Protocol konuşan bir ajanla (Zed tarzı ajanlar) görüşmek için `"ai": { "provider": "acp", "providers": { "acp": { "command": "…", "args": [] } } }` ayarlayın. Dóru projeyi ajana bir MCP sunucusu olarak geçirir, böylece ajan ağacı tıpkı yerleşik sohbet gibi sorgulayabilir ve düzenleyebilir.

## MCP sunucusu olarak Dóru

Herhangi bir MCP istemcisi — Claude Desktop, Cursor, kodlama ajanları — ağacınızla çalışabilir. Dóru'yu `.doru` dosyasını işaret ederek sunucu modunda çalıştırın:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Claude Desktop yapılandırma örneği (`Claude → Settings → Developer → Edit Config`):

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/doru",
      "args": ["--mcp-server", "/Users/you/FamilyHistory/family.doru"]
    }
  }
}
```

Linux AppImage: AppImage dosyasının yolu. Windows: `"command": "C:\\Program Files\\Doru\\doru.exe"`. Araç adları, arayüz dilinden bağımsız olarak İngilizce kalır.

Sunucu **başsız ve durumsuzdur**: pencere yok, dock simgesi yok, sohbet oturumu yok — ağaç dosyasını doğrudan okur ve düzenler, istemci bağlantıyı kestiğinde çıkar. Herhangi sayıda istemci aynı dosyayı aynı anda işaret edebilir (Claude Desktop, Cursor, birkaç kodlama ajanı); eşzamanlı yazmalar güvenle kuyruğa alınır. Bir istemci sunucuyu başlatamıyorsa komutu bir terminalde çalıştırın — yardımcı, sorunları stderr'e günlükler ve geçici profili çıkışta atılır.

## Araç başvurusu

Uygulama içi sohbet, ACP ajanları ve MCP sunucusu ortak `doruTools` tanımlarından aynı 11 aracı kaydeder; şemalar her çağrıdan önce doğrulanır ve arayüzdekiyle aynı alan kuralları uygulanır.

### Ortak kurallar

- Araç adları, parametre adları, kimlikler ve olgu etiketleri arayüz dilinden bağımsız olarak İngilizce kalır.
- Önceki araçların döndürdüğü kesin kimlikleri kullanın; kimlik beklenen yerde asla ad vermeyin.
- Değişiklikler geri alınabilir atomik adımlardır; araç hatası çağrıyı reddeder ve ağacı değiştirmez.
- Olumlu olgu türleri sahibine uygun olmalıdır; yalnızca olaylar olumsuzlanabilir. Ailelerin en fazla iki ortağı olur ve ebeveyn döngüleri reddedilir.
- Yeni bir kişi için en az bir boş olmayan ad gerekir; mevcut bir kişi de en az bir boş olmayan adı korumalıdır.

### Tarih girişi

Tarihler `1890`, `MAR 1890`, `12 MAR 1890`, `1890-03-12`, `12.03.1890`, `ABT 1923`, `BEF 1850`, `AFT 1850`, `BET 1890 AND 1900`, `FROM 1890 TO 1900` ve `TO 1900` gibi yapılandırılmış biçimleri kabul eder; isteğe bağlı olarak `[julian]`, `[hebrew]` veya `[french_republican]` önekini alabilir. İngilizce ve Rusça ay adları ile niteleyiciler kabul edilir. Tarihler kaydetmeden önce doğrulanır: yıl 1–9999, takvime uygun ay ve o aya uygun gün.

### Araçlar

#### `tree_query`

Kişileri ad, cinsiyet, olgular ve tarihlerle arar. Sayfalama ile kısa özetler döndürür; olgu filtreleri eşleşen olguları da içerir.

```text
Arguments:
  query?       string            Free-text name search.
  sex?         "M" | "F" | "X" | "U"
  factType?    string            Person fact tag (BIRT, DEAT, OCCU, RESI, ...).
  factValue?   string            Words in a fact value (case-insensitive).
  dateBefore?  date text         Facts dated before this date.
  dateAfter?   date text         Facts dated after this date.
  limit?       integer 1..100    Page size (default 20).
  offset?      integer >= 0      Results to skip (default 0).
Returns: { items, offset, limit, hasMore }; every item has id, name, sex, birthYear?, deathYear?; with fact filters also matchedFacts.
Example: {"query":"Petrov","factType":"BIRT","dateAfter":"1850","limit":20,"offset":0}
```

#### `tree_get`

Bir kişiyi adları, olguları ve aileleriyle; ailelerde yakınların adları, bağlantı kimlikleri ve ilişkilerle okur.

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

Ağaçtaki kişi ve aile sayılarını döndürür.

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

Aile bağlantısı olmayan bağımsız bir kişi ekler. Kimliği sunucu üretir ve döndürür.

```text
Arguments:
  names        array, min 1   Name objects; at least one name must have content.
  sex          "M" | "F" | "X" | "U"   Required.
Name fields: id (ignored here), type? (birth | maiden | married | immigrant | aka | professional | religious),
  namePrefix?, givenName?, middleName?, patronymic?, surnamePrefix?, surname?, nameSuffix?, nickname?.
Returns: { ok, id, person }.
Example: {"names":[{"givenName":"Alexey","surname":"Petrov"}],"sex":"M"}
```

#### `person_update`

Cinsiyeti değiştirir, adları düzenler veya ekler ya da kimlikle adları kaldırır. Boş dizeler isteğe bağlı ad alanlarını temizler.

```text
Arguments:
  personId       string             Id of the person to edit.
  sex?           "M" | "F" | "X" | "U"
  names?         array, min 1       Entries with id edit that name; entries without id add names. Omitted fields keep values; "" clears an optional field.
  removeNameIds? array, min 1       Existing name ids to delete.
Rules: at least one change; ids must belong to the person; an id cannot be edited and removed in one call; the person must keep at least one non-empty name.
Returns: { ok, id, person }.
Example: {"personId":"<person-id>","names":[{"id":"<name-id>","nickname":"Anya"}],"removeNameIds":["<name-id>"]}
```

#### `tree_add_relative`

Yeni bir yakın oluşturur veya mevcut kişiyi çocuk, eş, ebeveyn ya da kardeş olarak bağlar. Relation, yakının anchorId karşısındaki rolüdür.

```text
Arguments:
  relation     "child" | "spouse" | "parent" | "sibling"   Role of the relative toward anchorId: parent = relative is anchor's parent; child = relative is anchor's child; spouse = anchor's spouse; sibling = anchor's sibling.
  anchorId     string             Existing anchor person id.
  person?      { names, sex }     New relative (name fields as in person_add); omit when linking relativeId.
  relativeId?  string             Existing person; omit when creating person.
  familyId?    string             Existing family id to use; omit for a safe default.
Rules: exactly one of person/relativeId; anchorId must exist; self-link, duplicate spouse pair and duplicate membership are rejected; partner limit is 2; parent cycles are rejected.
Returns: { ok, personId | relativeId, familyId?, person }.
Example: {"relation":"child","anchorId":"<person-id>","person":{"names":[{"givenName":"Alexey","surname":"Petrov"}],"sex":"M"}}
```

#### `family_get`

Bir aileyi adlı ortaklar ve çocuklarla, üyelik bağlantı kimlikleri, çocuk-ebeveyn ilişkileri ve aile olgularıyla okur.

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

Ortakları veya çocukları kesin üyelik bağlantı kimlikleriyle kaldırır ya da çocuk-ebeveyn ilişkilerini çocuk ve ebeveyn kimlikleriyle ayarlar/temizler.

```text
Arguments:
  familyId         string
  removePartners?  array, min 1   { personId, linkId }   Exact values from family_get.
  removeChildren?  array, min 1   { childId, linkId }    Exact values from family_get.
  childRelations?  array, min 1   { childId, parentId, relation: "birth" | "adopted" | "foster" | "step" | null }
Rules: at least one list; stale linkId is rejected; cannot edit and remove the same member; parentId must be a partner in a parent slot; null clears a relation; a family cannot lose all partners and children.
Returns: { ok, family } (same shape as family_get).
Example: {"familyId":"<family-id>","removeChildren":[{"childId":"<person-id>","linkId":"<link-id>"}],"childRelations":[{"childId":"<person-id>","parentId":"<person-id>","relation":"adopted"}]}
```

#### `fact_add`

Bir kişiye veya aileye yaşam olayı ya da nitelik ekler. Kişinin ADOP, BIRT ve CHR olayları bir olay ailesine başvurabilir; ADOP ayrıca adoptedByPersonIds ve adoptionPhrase kabul eder.

```text
Arguments:
  ownerType              "person" | "family"
  ownerId                string          Existing person or family id.
  type                   string          GEDCOM fact tag valid for the owner (BIRT, DEAT, MARR, OCCU, RESI, ...); non-empty.
  date?                  date text
  value?                 string
  negation?              boolean         Only event types can be negated.
  agency?                string
  religiousAffiliation?  string
  cause?                 string
  eventFamilyId?         string          Person ADOP, BIRT or CHR only; existing family id.
  adoptedByPersonIds?    array, 1..2 ids   Person ADOP with eventFamilyId only; current partner person ids from family_get.
  adoptionPhrase?        string          Person ADOP with eventFamilyId only.
Returns: { ok, fact } with id, type, value?, negation?, date?, agency?, religiousAffiliation?, cause?, eventFamilyId?, adoptedBy?, adoptionPhrase?.
Example: {"ownerType":"person","ownerId":"<person-id>","type":"ADOP","eventFamilyId":"<family-id>","adoptedByPersonIds":["<person-id>"]}
```

#### `fact_update`

Mevcut bir olguyu düzenler. Atlanan alanlar değerlerini korur; null veya boş dize isteğe bağlı alanı temizler.

```text
Arguments:
  factId                 string
  type?                  string             Replacement GEDCOM fact tag.
  date?                  date text | null   null clears.
  value?                 string | null      null or "" clears.
  negation?              boolean            false clears.
  agency?                string | null      null or "" clears.
  religiousAffiliation?  string | null      null or "" clears.
  cause?                 string | null      null or "" clears.
  eventFamilyId?         string | null      Person ADOP, BIRT or CHR; null or "" clears.
  adoptedByPersonIds?    array, 1..2 ids | null   Person ADOP with eventFamilyId; null clears; current partner ids from family_get.
  adoptionPhrase?        string | null      Person ADOP with eventFamilyId; null or "" clears.
Rules: omitted fields keep their values; clearing eventFamilyId, changing it without adoptedByPersonIds, or changing the type away from ADOP/BIRT/CHR clears incompatible adoption fields.
Returns: { ok, fact }.
Example: {"factId":"<fact-id>","date":"12 MAR 1890","agency":"Parish archive"}
```

#### `fact_delete`

Bir olguyu kesin kimliğiyle siler.

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### Araçların yapmadıkları

- Araçlar kişi veya aile silmez.
- Kaynaklar, atıflar, depolar, notlar, medya, görevler, kişiler, adresler ve yerler için araç işlemleri yoktur.
- Olgular araçlarla `placeId` veya `addressId` ayarlayamaz; yerler ve adresler arayüzde düzenlenir veya GEDCOM’dan içe aktarılır.
- Geri al/yinele, GEDCOM içe/dışa aktarma ve uygulama ayarları araç değildir. Uygulama içi sohbet düzenlemeleri pencere geçmişinden hâlâ geri alınabilir.
- Sorgular kişi özetleri ve olgu filtrelerini kapsar; ata/torun dolaşımı veya kaynak arama aracı yoktur.

## Örnek istemler

- *“1850'den önce doğan herkesi bul.”*
- *“Ivan Petrov'a 1923 civarında doğan Alexey adında bir çocuk ekle.”*
- *“Anna Kovaleva'dan fazladan Anya takma adını kaldır.”*
- *“Ivan Petrov'un ailesinde Pyotr Petrov'u evlat edinilmiş çocuk olarak işaretle.”*
