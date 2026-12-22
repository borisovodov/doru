---
source-hash: 49dce4f19334
---

# YZ sağlayıcıları ve modelleri

YZ sağlayıcısı **Ayarlar → Yapay zekâ sağlayıcısı** bölümünde yapılandırılır
(etkinlik çubuğundaki dişli simgesi veya `⌘,` / `Ctrl+,`). Dóru beş sağlayıcıyı
destekler: **Dóru AI**, **Ollama**, **LM Studio**, **Özel (OpenAI uyumlu)** ve
**ACP ajanı**. Her sağlayıcı kendi kayıtlı yapılandırmasını (model, temel URL,
akıl yürütme, anahtar veya ACP komutu) korur, böylece sağlayıcı değiştirmek
önceki kurulumu geri yükler. Etkin sağlayıcı henüz yapılandırılmadıysa bir ipucu
görünür.

## Dóru AI

**Dóru AI** yeni bir kurulumda varsayılan sağlayıcıdır. Model indirildikten
sonra hesap ve internet bağlantısı olmadan tamamen bilgisayarınızda çalışır.

- Model Qwen3.5-9B'dir (Q4_K_M GGUF, yaklaşık 6 GB, Apache-2.0 — bkz.
  [model kartı](https://huggingface.co/Qwen/Qwen3.5-9B)). Uygulamanın veri
  dizininde `models/` altında saklanır.
- Dóru AI en az 16 GB RAM gerektirir. Bunun altındaki bir makinede **İndir**
  düğmesi devre dışıdır ve bir ipucu nedenini açıklar.
- Modeli getirmek için bir kez **İndir** düğmesine basın. İndirme ilerlemeyi
  gösterir ve iptal edilebilir; yeniden başlattığınızda kaldığı yerden devam
  eder. Tamamlanan dosya, sabitlenmiş boyutu ve SHA-256 karmasıyla doğrulanır.
- Model kurulduğunda bölüm **Modeli kaldır** seçeneğini sunar; güncellenmiş bir
  model mevcut olduğunda **Güncelle** seçeneğini sunar.
- Dóru, yalnızca `127.0.0.1` adresini dinleyen paketlenmiş yerel bir motor
  çalıştırır ve modelin düşünme modunu kapalı tutar. Model ilk kullanımda
  yeniden yüklenir.

## Ollama ve LM Studio

Bu sağlayıcılar kendi çalıştırdığınız yerel bir sunucuyla konuşur. API anahtarı
gerekmez.

| Sağlayıcı | Varsayılan temel URL        |
| --------- | --------------------------- |
| Ollama    | `http://localhost:11434/v1` |
| LM Studio | `http://localhost:1234/v1`  |

Önce sunucuyu açın, ardından sağlayıcıyı seçin. Model listesi sağlayıcıdan
getirilir; henüz yüklenmediyse **Sağlayıcıdan modelleri getir** düğmesine
basın. Açılır listeden bir **Model** seçin. Kayıtlı bir model getirilen listede
artık yoksa ilk kullanılabilir modelle değiştirilir; başarısız bir getirme
kayıtlı modeli korur.

## Özel (OpenAI uyumlu)

Herhangi bir OpenAI uyumlu uç nokta için:

1. **Temel URL** adresini girin.
2. İsteğe bağlı olarak bir **API anahtarı** yapıştırın ve **Anahtarı kaydet**
   düğmesine basın. Kayıtlı bir anahtar **Bu bilgisayara kaydedildi** olarak
   gösterilir; **Anahtarı sil** onu kaldırır.
3. **Sağlayıcıdan modelleri getir** düğmesine basın ve bir **Model** seçin.
4. Bir model seçildiğinde, model destekliyorsa **Akıl yürütme** ayarını yapın ve
   uç noktayı denetlemek için **Bağlantıyı test et** seçeneğini kullanın.

## ACP ajanı

Bir **ACP ajanı** Agent Client Protocol konuşur. Sağlayıcıyı seçin, **Ajan
komutu** ve isteğe bağlı olarak **Bağımsız değişkenler** (boşlukla ayrılmış;
boşluklarda bölünür, bu nedenle bir bağımsız değişken kendisi boşluk içeriyorsa
doğrudan `settings.json` dosyasını düzenleyin) girin. ACP için model, temel URL,
API anahtarı, akıl yürütme veya bağlantı testi yoktur.

Dóru ajanı çalışma dizini olarak proje klasörüyle başlatır ve ağacı kendi MCP
sunucusu aracılığıyla ona geçirir. Ajanın izin isteklerine otomatik olarak izin
verilir. **Durdur** ajan işlemini sonlandırır. Eksik komut, el sıkışma zaman
aşımı veya kapanmış bağlantı gibi hatalar sohbette gösterilir; komutu ve
bağımsız değişkenleri Ayarlar'da kontrol edin. ACP düzenlemeleri ayrı bir
yardımcı işlemde çalışır ve masaüstü penceresinden geri alınamaz.

## Modeller, akıl yürütme ve anahtarlar

- **Akıl yürütme** bir model seçildikten sonra görünür. Seçenekler Varsayılan,
  Yok, En az, Düşük, Orta, Yüksek, Çok yüksek ve En yüksek'tir; yalnızca
  modelin desteklediği düzeyler uygulanır ve desteklenmeyen kayıtlı bir düzey
  sağlayıcı varsayılanına döner. ACP'de akıl yürütme denetimi yoktur.
- **Bağlantıyı test et** sağlayıcıya küçük bir istek gönderir ve **Bağlandı** ya
  da hatayı gösterir.
- API anahtarları `settings.json` içinde asla görünmez. Uygulamanın veri
  dizinindeki `secrets.json` dosyasında `0600` moduyla düz JSON olarak
  (şifrelenmez, işletim sistemi anahtar zincirinde tutulmaz), sağlayıcı
  kimliğine göre anahtarlanarak saklanır. Son anahtarı silmek dosyayı kaldırır.
  Anahtar kaydedildikten sonra bir daha asla gösterilmez.
- Temel dosya biçimi ve tüm alanlar [Yapılandırma dosyaları](configuration.md)
  sayfasında belgelenmiştir.
