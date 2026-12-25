---
source-hash: 936ca61bd37b
---

# YZ sohbeti

Uygulama içi YZ sohbeti, **Ajan Sohbeti**, bir asistanın yerleşik araçlar
aracılığıyla ağacınızı okumasını ve düzenlemesini sağlar. Yapılandırılmış
herhangi bir YZ sağlayıcısıyla çalışır; bkz.
[YZ sağlayıcıları ve modelleri](ai-providers.md).

## Sohbet panelini açma

**Ajan Sohbeti** paneli pencerenin sağ tarafındadır. Başlık çubuğu düğmesiyle,
**Görünüm → Ajan Sohbetini Aç/Kapat** ile veya `⌘⌥B`
(`Linux ve Windows'ta Ctrl+Alt+B`) ile açıp kapatın. Boyutlandırmak için sol
ayırıcısını sürükleyin. Panel pencere düzeyindedir: sekmeler arasında geçiş
yaptığınızda aynı kalır. Varsayılan olarak açıktır ve açık durumu başlatmalar
arasında hatırlanmaz.

Henüz bir YZ sağlayıcısı yapılandırılmadıysa ve Dóru AI seçiliyse panel, yerel model için **Dóru AI indir** ve altında **Ayarları aç** seçeneklerini sunar. İndirme sırasında bunun yerine ilerleme ve iptal gösterilir; iptal edilince iki seçenek de geri gelir. Model kurulduktan sonra sohbet açılır. Yapılandırılmamış başka bir sağlayıcı seçiliyse panel yalnızca **Ayarları aç** seçeneğini gösterir.

## Sohbet oturumları

Panel başlığı, proje başına kaydedilen konuşmaları yönetir:

- **Sohbet oturumu** seçicisi kaydedilmiş oturumları listeler; **Yeni sohbet**
  yeni bir oturum oluşturur ve **Sohbeti sil** etkin oturumu onay sormadan
  hemen siler. Bu denetimler yanıt üretilirken devre dışıdır.
- Yeni bir oturumun adı **Adsız sohbet** olur. İlk mesajdan sonra oturum, ilk
  kullanıcı mesajıyla adlandırılır ve en fazla 60 karaktere kısaltılır.
  Yeniden adlandırma işlemi yoktur.
- Oturumlar `.doru` dosyasının içinde değil, uygulamanın veri dizininde
  saklanır; bkz. [Yapılandırma dosyaları](configuration.md). Henüz
  kaydedilmemiş bir GEDCOM içe aktarımı geçici bir proje anahtarı kullandığından
  oturumları kaydettikten sonra da ayrı kalır.

## Mesajlar ve yanıtlar

- Mesaj kutusuna yazıp göndermek için `Enter` tuşuna basın; `Shift+Enter` yeni
  satır ekler.
- Bir yanıt akarken **Gönder** düğmesi **Durdur** olur ve bir düşünme
  göstergesi belirir. **Durdur** çalışmayı iptal eder, sürmekte olan
  alışverişi kaldırır ve metninizi düzenlemeniz için giriş kutusuna geri koyar.
  İptal edilen alışveriş kaydedilmez. Önceden çalışmış araç değişiklikleri
  uygulanmış olarak kalır: Dóru AI, Ollama, LM Studio veya özel bir OpenAI uyumlu
  sağlayıcıyla bunlar pencerede geri alınabilir, ancak ACP ajanı değişiklikleri
  pencereden geri alınamaz.
- Yanıtlar Markdown olarak işlenir (başlıklar, listeler, tablolar, görev
  listeleri, kod blokları). Ham HTML işlenmez ve görüntüler yüklenmez.
  Bağlantılar tarayıcınızda açılır ve yalnızca `http:`/`https:` bağlantılarına
  izin verilir.
- Araç etkinliği yanıtın altında **Araç: ad** adımları olarak kısaltılmış bir
  sonuçla (yaklaşık 400 karakter) veya bir hata mesajıyla görünür.
- Metin veya hata içeren her yanıtta, ham Markdown'ını panoya kopyalayan bir
  **Yanıtı kopyala** düğmesi vardır.
- Pencere başına aynı anda tek bir yanıt çalışır. Hatalar yanıtta bir uyarı
  olarak gösterilir ve oturum dökümüne kaydedilir.

## Ajanın değiştirebilecekleri

Sohbet ve harici MCP istemcileri tek bir araç kümesini paylaşır:

- `query_persons`, `get_person`, `get_stats` kişileri ve aileleri okur.
- `add_person` ve `update_person` bir kişi ekler veya cinsiyeti ve adları
  düzenler.
- `add_relative` bir çocuk, eş, ebeveyn veya kardeş oluşturur ya da
  bağlar.
- `get_family` ve `update_family` bir aileyi okur, eş veya çocukları kaldırır
  ya da çocuk ilişki türlerini değiştirir.
- `add_fact`, `update_fact` ve `delete_fact` bir kişi veya ailedeki olayları
  ve bilgileri ekler, düzenler ve siler.

Araçlar yalnızca kişileri, adları, aileleri, bilgileri ve bilgilere bağlı yerleri kapsar. Kaynakları,
notları, atıfları, medyayı, adresleri, depoları veya görevleri
düzenleyemezler. Ajan açık sekmenizi veya odaklanılan kişiyi otomatik olarak
görmez; her şeyi araçlarıyla arar. Araç bağımsız değişkenleri çalıştırılmadan
önce denetlenir, ancak onay veya izin istemleri yoktur — düzenlemeler hemen
yapılır.

## Geri alma ve geçmiş

Dóru AI, Ollama, LM Studio veya özel bir OpenAI uyumlu sağlayıcı ile uygulama
içi sohbette yapılan düzenlemeler pencerenin kendi geçmişinde çalışır ve
**Geri al** ile geri alınabilir. Bir **ACP ajanı** aracılığıyla yapılan
düzenlemeler ayrı bir yardımcı işlemde çalışır ve pencereden geri alınamaz;
bkz. [MCP sunucusu ve harici ajanlar](mcp.md). Geri alma geçmişi bellekte
tutulur ve proje kapatıldığında veya uygulama yeniden başlatıldığında
kaybolur. Sohbet dökümü ajanın ne yaptığına dair tek kayıttır — ayrı bir
denetim günlüğü yoktur.

## Örnek istemler

- *"1850'den önce doğan herkesi bul."*
- *"Ivan Petrov'a 1923 civarında doğan Alexey adında bir çocuk ekle."*
- *"Anna Kovaleva'dan fazladan Anya adını kaldır."*
- *"Pyotr Petrov'u Ivan Petrov'un ailesinde evlat edinilmiş çocuk olarak işaretle."*
