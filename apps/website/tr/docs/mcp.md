---
source-hash: 6de3c8772b39
---

# MCP sunucusu ve harici ajanlar

Herhangi bir MCP istemcisi — Claude Desktop, Cursor, kodlama ajanları —
ağacınızı okuyabilir ve düzenleyebilir. Aynı Electron ikilisi stdio üzerinden
başsız bir MCP sunucusu olarak çalışır.

## Sunucuyu başlatma

Dóru'yu `--mcp-server` ve ardından projenin mutlak yoluyla çalıştırın:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Yolun zaten var olması gerekir; o yolda yeni ve boş bir proje oluşturmak
istemiyorsanız. Kurulu ikilinin tam yolunu kullanın, çünkü `doru` mutlaka `PATH`
değişkeninizde değildir:

| Platform         | Komut                                                                        |
| ---------------- | ---------------------------------------------------------------------------- |
| macOS            | `/Applications/Doru.app/Contents/MacOS/Doru --mcp-server /path/family.doru` |
| Linux (AppImage) | `~/Applications/Doru.AppImage --mcp-server /path/family.doru`               |
| Linux (Flatpak)  | `flatpak run org.doru.doru --mcp-server /path/family.doru`                   |
| Windows (Scoop)  | `%USERPROFILE%\scoop\apps\doru\current\doru.exe --mcp-server C:\path\family.doru` |

Sunucu **başsız ve durumsuzdur**: pencere yok, dock simgesi yok, sohbet oturumu
yok. `.doru` dosyasını doğrudan açar, stdio üzerinden JSON-RPC konuşur ve
istemci bağlantıyı kestiğinde çıkar. Temiz çıkışta kaldırılan geçici bir
kullanıcı veri profili kullanır (`DORU_USER_DATA` ayarlanmadıkça), böylece
çalışan bir GUI profiliyle asla çakışmaz. Standart çıkış protokolü taşır;
günlükler standart hataya gider. Bir istemci sunucuyu başlatamıyorsa hatayı
görmek için komutu bir terminalde çalıştırın.

## İstemci yapılandırması

MCP istemcinizi ikiliye ve proje yoluna yönlendirin:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": ["--mcp-server", "/Users/you/FamilyHistory/family.doru"]
    }
  }
}
```

Linux ve Windows'ta `"command"` için yukarıdaki tablodaki uygun komutu kullanın.
Yalnızca stdio taşıma yöntemi desteklenir; sunucu hiçbir kaynak veya istem
sunmaz.

## Araçlar

Sunucu, uygulama içi sohbetle aynı araçları sunar:

| Araç                | Ne yapar                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------ |
| `tree_query`        | Kişileri ad, cinsiyet, bilgi ve tarihlere göre sayfalayarak arar; kısa özetler döndürür                      |
| `tree_get`          | Adlar, bilgiler ve ailelerle birlikte bir kişiyi okur                                                         |
| `tree_stats`        | Kişi ve aile sayılarını döndürür                                                                              |
| `person_add`        | Adlar ve cinsiyetle tek başına bir kişi ekler                                                                 |
| `person_update`     | Cinsiyeti değiştirir, adları düzenler veya ekler ya da adları siler                                          |
| `tree_add_relative` | Bir çocuk, eş, ebeveyn veya kardeş oluşturur ya da bağlar; birden fazla olduğunda bir aile seçin              |
| `family_get`        | Eşler, çocuklar, ilişkiler ve bilgilerle birlikte bir aileyi okur                                             |
| `family_update`     | Eşleri veya çocukları kaldırır ya da bir çocuğun ilişki türünü değiştirir                                     |
| `fact_add`          | Bir kişiye veya aileye yaşam olayı ya da öznitelik ekler; serbest tarih metnini kabul eder                    |
| `fact_update`       | Mevcut bir bilgiyi düzenler; atlanan alanlar değerlerini korur                                                |
| `fact_delete`       | Bir bilgiyi kişisinden veya ailesinden siler                                                                  |

Araç adları arayüz dilinden bağımsız olarak İngilizce kalır. Araç bağımsız
değişkenleri çalıştırılmadan önce doğrulanır; birçok araç önceki bir
`tree_query`, `tree_get` veya `family_get` sonucundan tam kimlikler ister. Kapsam
kişiler, adlar, aileler ve bilgilerle sınırlıdır: notlar, kaynaklar, atıflar,
medya, yerler, adresler, depolar ve görevler MCP araçlarıyla düzenlenemez.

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

**Ayarlar → Yapay zekâ sağlayıcısı** bölümünde yapılandırılan bir ACP ajanı aynı
mekanizmayı kullanır: Dóru bu `--mcp-server` yardımcısını başlatır ve ajana
geçirir, böylece ajan MCP üzerinden tüm araç kümesini alır. ACP yapılandırması
için bkz. [YZ sağlayıcıları ve modelleri](ai-providers.md).
