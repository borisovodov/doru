---
source-hash: ff90133e8c74
---

# MCP sunucusu ve harici ajanlar

Claude Desktop, OpenCode, Cursor ve kodlama ajanları gibi herhangi bir MCP istemcisi ağacınızı okuyup düzenleyebilir. Dóru küçük bir başsız (headless) MCP sunucusunu sıradan bir Node girişi olarak sunar; istemciniz bunu kurulu Dóru çalıştırılabilir dosyasıyla Node modunda başlatır, böylece ayrı bir Node.js kurulumu, pencere veya Chromium süreci gerekmez.

## Sunucuyu başlatma

İstemciye kurulu çalıştırılabilir dosyayı, paketteki `mcp.js` girişini ve projenin mutlak yolunu gösterin ve çalıştırılabilir dosyanın masaüstü uygulamasını başlatmak yerine Node olarak çalışması için `ELECTRON_RUN_AS_NODE=1` ayarlayın:

| Platform | Çalıştırılabilir dosya | MCP girişi |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru`                              | `/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js`        |
| Linux (AppImage)    | `~/Applications/Doru.AppImage`                                            | `~/.config/Doru/mcp/mcp.js`                                                 |
| Linux (Flatpak)     | `flatpak`                                                                 | `~/.var/app/org.doru.doru/config/Doru/mcp/mcp.js`                           |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe`                          | `%USERPROFILE%\scoop\apps\doru\current\resources\app.asar\out\main\mcp.js`  |

Proje yolu, orada yeni boş bir proje oluşturmak istemiyorsanız zaten var olmalıdır. Tam yollar kullanın çünkü `doru` her zaman `PATH` içinde olmayabilir. AppImage ve Flatpak'ta kurulumdan veya güncellemeden sonra Dóru'yu bir kez açın: masaüstü başlatması güncel bağımsız MCP girişini tablodaki kullanıcı veri dizinine kopyalar.

Sunucu **başsızdır ve durum tutmaz**: pencere, dock simgesi, tarayıcı profili veya sohbet oturumu yoktur. `.doru` dosyasını doğrudan açar, stdio üzerinden JSON-RPC konuşur ve istemci bağlantıyı kestiğinde çıkar. Çalışan bir GUI profiliyle asla çakışmaz. Standart çıktı protokolü taşır; günlükler standart hataya gider. Bir istemci sunucuyu başlatamıyorsa hatayı görmek için komutu bir terminalde çalıştırın:

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Doru.app/Contents/MacOS/Doru" \
  "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js" \
  "/Users/you/FamilyHistory/family.doru"
```

## İstemci yapılandırması

Klasik `mcpServers` biçimini kullanan istemciler (Claude Desktop, Cursor, …) için tablodaki çalıştırılabilir dosyayı ve girişi kullanın:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": [
        "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js",
        "/Users/you/FamilyHistory/family.doru"
      ],
      "env": { "ELECTRON_RUN_AS_NODE": "1" }
    }
  }
}
```

OpenCode için sunucuyu `mcp.servers` altına ekleyin ve değişkeni `environment` ile geçirin:

```json
{
  "mcp": {
    "servers": {
      "doru": {
        "type": "local",
        "command": [
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\doru.exe",
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\resources\\app.asar\\out\\main\\mcp.js",
          "D:\\FamilyHistory\\family.doru"
        ],
        "environment": { "ELECTRON_RUN_AS_NODE": "1" },
        "protocol": "legacy"
      }
    }
  }
}
```

Linux ve Windows'ta yukarıdaki tablodan uygun çalıştırılabilir dosyayı ve girişi kullanın. Linux Flatpak'ta `flatpak run --env=ELECTRON_RUN_AS_NODE=1 org.doru.doru <entry> <project>` komutunu çalıştırın. Yalnızca stdio taşıması desteklenir; sunucu kaynak veya istem (prompt) sunmaz.

## Araçlar

Sunucu, uygulama içi sohbetle aynı araçları sunar:

| Araç                | Ne yapar                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------ |
| `query_persons`        | Kişileri ad, cinsiyet, bilgi ve tarihlere göre sayfalayarak arar; kısa özetler döndürür                      |
| `get_person`          | Adlar, bilgiler ve ailelerle birlikte bir kişiyi okur                                                         |
| `get_stats`        | Kişi ve aile sayılarını döndürür                                                                              |
| `add_person`        | Adlar ve cinsiyetle tek başına bir kişi ekler                                                                 |
| `update_person`     | Cinsiyeti değiştirir, adları düzenler veya ekler ya da adları siler                                          |
| `add_relative` | Bir çocuk, eş, ebeveyn veya kardeş oluşturur ya da bağlar; birden fazla olduğunda bir aile seçin              |
| `get_family`        | Eşler, çocuklar, ilişkiler ve bilgilerle birlikte bir aileyi okur                                             |
| `update_family`     | Eşleri veya çocukları kaldırır ya da bir çocuğun ilişki türünü değiştirir                                     |
| `add_fact`          | Bir kişiye veya aileye yaşam olayı ya da öznitelik ekler; serbest tarih metnini kabul eder                    |
| `update_fact`       | Mevcut bir bilgiyi düzenler; atlanan alanlar değerlerini korur                                                |
| `delete_fact`       | Bir bilgiyi kişisinden veya ailesinden siler                                                                  |

Araç adları arayüz dilinden bağımsız olarak İngilizce kalır. Araç bağımsız
değişkenleri çalıştırılmadan önce doğrulanır; birçok araç önceki bir
`query_persons`, `get_person` veya `get_family` sonucundan tam kimlikler ister. Kapsam
kişiler, adlar, aileler, bilgiler ve bilgilere bağlı yerlerle sınırlıdır: notlar, kaynaklar, atıflar,
medya, adresler, depolar ve görevler MCP araçlarıyla düzenlenemez.

## Eşzamanlılık, canlı yeniden yükleme ve geri alma

Herhangi sayıda istemci aynı dosyayı aynı anda, açık bir Dóru penceresinin
yanında işaret edebilir. SQLite yazıcıları sıraya koyar; bir yazma, başka bir
yazıcı meşgulken kısa süre bekler (en fazla 5 saniye) ve dosya daha uzun süre
meşgul kalırsa başarısız olur. Açık bir Dóru penceresi proje dosyasını izler ve
harici bir istemci ona yazdığında ağacı yeniden yükler.

Her yardımcı işlemin kendi bellekteki geri alma geçmişi vardır, bu nedenle
harici MCP istemcileri veya ACP ajanları aracılığıyla yapılan düzenlemeler
masaüstü penceresinin geri alma/yineleme işlemiyle **geri yüklenmez**; canlı
yeniden yükleme ile açık pencerede görünürler. Sohbet dökümü harici istemciler
tarafından güncellenmez.

## ACP ajanları

**Ayarlar → Yapay Zeka Sağlayıcısı** altında yapılandırılan bir ACP ajanı aynı mekanizmayı kullanır: Dóru bu Node MCP girişini `ELECTRON_RUN_AS_NODE=1` ile başlatır ve ajana verir, böylece ajan MCP üzerinden tüm araç setine erişir. ACP yapılandırması için [Yapay Zeka Sağlayıcıları ve Modeller](ai-providers.md) sayfasına bakın.
