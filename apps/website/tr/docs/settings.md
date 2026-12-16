---
source-hash: 8b74e0c82d63
---

# Ayarlar

**Ayarlar** bölümünü etkinlik çubuğunun altındaki dişli simgesiyle veya `⌘,`
(`Linux ve Windows'ta Ctrl+,`) ile açın. Tek bir kaydırmalı sayfada dört
bölümlü bir sekme olarak açılır.

## Yapay zekâ sağlayıcısı

Etkin **Sağlayıcı**'yı seçin ve yapılandırın. Kullanılabilir sağlayıcılar Dóru
AI, Ollama, LM Studio, Özel (OpenAI uyumlu) ve ACP ajanıdır. Bölüm seçilen
sağlayıcıyla değişir — örneğin Dóru AI model indirme denetimlerini gösterir,
yerel sağlayıcılar uç noktayı, anahtarı, model listesini, akıl yürütmeyi ve
bağlantı testini gösterir, ACP ise komutu ve bağımsız değişkenleri gösterir. Her
sağlayıcının kurulum akışı için bkz.
[YZ sağlayıcıları ve modelleri](ai-providers.md).

## Tema

**Tema** açılır listesi paketlenmiş ve kullanıcı temalarını listeler. Birini
seçmek onu hemen uygular ve `settings.json` içine yazar; koyu ve açık palet
arasında işletim sistemi görünümü karar verir. **Temalar klasörünü aç** kullanıcı
tema dosyalarının yaşadığı klasörü açar. Bkz. [Temalar](themes.md).

## Tanılama

**Günlük dosyasını aç** uygulama veri dizinindeki `doru.log` dosyasını açar
(henüz hiçbir şey günlüğe yazılmadıysa oluşturur). Günlük 5 MB'ta
`doru.old.log` olarak döner. Günlük düzeyleri ve ortam değişkenleri için bkz.
[Yapılandırma dosyaları](configuration.md).

## Hakkında

Uygulama sürümünü ve paketlenmiş açık kaynak paketlerin lisanslarını içeren bir
sekme açan bir **Üçüncü taraf bildirimleri** düğmesini gösterir.

## Diğer ayarlar

Dil (arayüz işletim sistemini izler), koyu/açık görünüm (işletim sistemi görünümü
karar verir) veya güncellemeler (güncellemeler paket yöneticinizden gelir) için
uygulama içi bir ayar yoktur. Ayarlar'da yapılan değişiklikler `settings.json`
içine yazılır; dosya elle de düzenlenebilir ve canlı olarak alınır. Tam başvuru
için bkz. [Yapılandırma dosyaları](configuration.md).
