---
source-hash: de86eb2425cb
---

# Veriler, gizlilik ve yedekler

## Makinenizde kalanlar

Verileriniz sıradan bir dosyadır — ve sizin kalır. Dóru'nun hesabı, bulut arka
ucu, telemetrisi, analitiği ve güncelleme denetimi yoktur. Siz uzak bir YZ
sağlayıcısı yapılandırmadıkça veya ağdan içerik açmadıkça hiçbir şey hiçbir yere
yüklenmez:

- **YZ sağlayıcısı.** Mesajlar ve asistanın araçları aracılığıyla getirdiği
  ağaç kayıtları yapılandırdığınız sağlayıcıya gönderilir. Yerel sağlayıcılar
  (Dóru AI, Ollama, LM Studio) bilgisayarınızda çalışır; Dóru AI modelini
  **İndir** düğmesine bastığınızda bir kez Hugging Face'ten indirir ve
  sonrasında tamamen çevrimdışı çalışır.
- **Uzak medya.** **Bağlantıdan** medya eklemek veya `http(s)` medya URL'leri
  içeren bir GEDCOM dosyasını açmak bu görüntüleri ağdan indirir. Başarısız
  indirmeler yer tutucu bir görselle harici referans olarak kalır.
- **ACP ajanları.** Bir ACP ajanı yapılandırdığınız harici bir programdır;
  kendi ağ etkinliği Dóru'nun denetimi dışındadır.
- **Proje dosyaları.** `.doru` dosyası düz bir SQLite veritabanıdır ve
  şifrelenmemiştir. API anahtarları uygulamanın veri dizinindeki `secrets.json`
  dosyasında `0600` moduyla, şifreli bir anahtar zinciri yerine düz JSON olarak
  saklanır. Projeyi ve veri dizinini buna göre koruyun.

## Verilerin yaşadığı yer

Bir proje `.doru` dosyasından ve yanındaki isteğe bağlı bir `media/`
klasöründen oluşur. Uygulama veri dizini genel dosyaları barındırır (yollar
tablosu [Yapılandırma dosyaları](configuration.md) sayfasındadır):

- `settings.json` — açık ayar geçersiz kılmaları.
- `secrets.json` — YZ sağlayıcıları için API anahtarları (`0600` modu).
- `themes/` — tema dosyalarınız.
- `models/` — indirilen Dóru AI modeli.
- `sessions/` — sohbet oturumları; proje başına karma adlı bir klasör, içinde
  `index.json` ve oturum başına bir `.jsonl` dökümü.
- `recent.json` — son projeler (ve macOS güvenlik kapsamlı yer imleri).
- `session.json` — başlatmada geri yüklenen açık proje pencereleri.
- `doru.log` ve `doru.old.log` — günlükler.

İçe aktarılan bir GEDCOM projesi ilk kez kaydedene kadar geçici bir klasörde
yaşar; bu kayıttan önce `.doru` dosyası olarak yedeklenemez. Yeniden
adlandırılan veya taşınan bir proje yeni bir yol alır, bu nedenle eski sohbet
oturumları artık onunla ilişkilendirilmez ve bunlara ihtiyacınız varsa ayrıca
yedeklenmelidir.

## Yedekleme ve geri yükleme

Bir projeyi yedeklemek için ona yazabilecek her işlemi durdurun — Dóru'da
projeyi kapatın ve onu kullanan MCP istemcilerini veya ACP ajanlarını durdurun —
ardından `.doru` dosyasını ve yanındaki `media/` klasörünü kopyalayın. Hepsi bu.
Geri yüklemek, proje kapalıyken ve başka hiçbir yazıcı çalışmıyorken `.doru`
dosyasını ve `media/` klasörünü geri kopyalamaktır.

Proje bir geri alma günlüğüne sahip SQLite veritabanı olduğundan, bir çökme
yanında bir günlük bırakabilir. SQLite'ın kalan günlüğü kurtarabilmesi için
projeyi Dóru'da bir kez açın, ardından kopyalamadan veya geri yüklemeden önce
kapatın. Proje açılamıyorsa, bir yedeği geri yüklemeden önce hasarlı `.doru`
dosyasını ve kalan günlüğü başka bir yere taşıyın.

1.0'dan önce proje şeması geçişler olmadan değişir: başka bir derleme tarafından
yazılan bir `.doru` dosyası yükseltilmek yerine reddedilir. Yedekleri onları
oluşturan derlemeye bağlı tutun; aynı durum, verileri geçerli modele eşleyen ve
modelin temsil etmediği alanları düşürebilen GEDCOM içe aktarımı için de
geçerlidir.

## Makineler arasında eşitleme

Dóru'nun yerleşik bir eşitleme motoru yoktur — projeler sıradan dosyalardır ve
bunları eşitlenmiş tutmak sizin işinizdir: iCloud Drive, Dropbox, rclone, rsync,
bir USB bellek, ne tercih ederseniz.

Bir uyarı: `.doru` dosyası bir SQLite veritabanıdır ve **açık** bir projeyi
dosya eşitleme aracıyla canlı eşitlemek, dosyayı yarım yazılmış bir durumda
kopyalayıp bozabilir. Güvenli uygulama: eşitlemeden önce projeyi (veya
uygulamayı) kapatın ve diğer tüm yazıcıları durdurun. Başka yazıcı olmadan
temiz kapatılmış bir proje güvenle kopyalanabilir. Bir çökmeden sonra, SQLite'ın
kalan günlüğü geri alabilmesi için projeyi Dóru'da bir kez açın, ardından
kopyalamadan önce kapatın. Proje açılamıyorsa, bir yedeği geri yüklemeden önce
hasarlı `.doru` dosyasını ve kalan günlüğü başka bir yere taşıyın.

`.doru` dosyası ikilidir ve her yazmada değişir, bu yüzden bir sürüm denetimi
geçmişi okunabilir farklar yerine ikili farklar içerir; proje kapalıyken
işleyin ve derlemeler arasındaki şema değişikliklerinin eski bir dosyayı
okunamaz hale getirebileceğini unutmayın.
