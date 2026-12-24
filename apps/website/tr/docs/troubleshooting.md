---
source-hash: b0a5b0c0cfbd
---

# Sorun giderme

## Projeler ve dosyalar

- **Daha eski bir derlemeden gelen bir `.doru` projesi açılmayı reddediyor** —
  1.0'dan önce proje şeması geçişler olmadan değişir, bu nedenle başka bir
  derleme tarafından yazılan dosyalar anlaşılmaz. Projeyi onu oluşturan
  derlemede açın veya geçerli derlemeyle alınmış bir yedeği geri yükleyin. Neden
  hata iletişim kutusunda gösterilir ve günlüğe yazılır.
- **Bir proje çökmeden sonra açılamıyor** — hasarlı `.doru` dosyasını ve kalan
  günlüğü (`*.doru-journal`) başka bir yere taşıyın ve bir yedeği geri yükleyin.
  Projeyi Dóru'da bir kez açmak, SQLite'ın zararsız bir kalan günlüğü geri
  almasını sağlar. Bkz. [Veriler, gizlilik ve yedekler](data-backups.md).
- **Son proje kayboldu** — dosyası artık okunamayan bir son girdi sessizce
  kaldırılır; dosya seçicisinden açma başarısız olduğunda hata iletişim kutusu
  gösterilir. Dosyanın hâlâ var olduğunu ve okunabilir olduğunu kontrol edin.
- **Bir GEDCOM dosyası açılmıyor** — onu dosya yöneticisinden veya bir
  `doru://open?path=…` bağlantısıyla açın. Yalnızca `.doru`, `.ged` ve `.gdz`
  dosyaları doğrudan açılır; diğer uzantılar yok sayılır.

## YZ sağlayıcıları ve sohbet

- **"YZ sağlayıcısı yapılandırılmamış. Yapılandırmak için Ayarlar'ı açın."** —
  Ayarlar'ı açın (etkinlik çubuğundaki dişli simgesi) ve bir sağlayıcı seçin.
  Dóru AI için **İndir** düğmesine basın; Ollama veya LM Studio için yerel
  sunucuyu başlatın, modelleri getirin ve bir model seçin; özel bir uç nokta için
  temel URL'yi (ve gerekirse anahtarı) girin; ACP için ajan komutunu girin.
- **Dóru AI indirilemiyor** — bağlantıyı ve boş disk alanını kontrol edin (model
  yaklaşık 6 GB). İndirme kaldığı yerden devam eder. 16 GB'tan az RAM'e sahip bir
  bilgisayarda İndir düğmesi devre dışıdır. Tamamlanan dosya bütünlük denetiminden
  geçemezse indirmeyi yeniden deneyin; bozuk bir kopyayı silmek için **Modeli
  kaldır** kullanın.
- **"Dóru AI henüz indirilmedi"** — modeli Ayarlar'dan indirin veya başka bir
  sağlayıcı seçin.
- **Ollama veya LM Studio bağlantısı başarısız oluyor** — ön ayarı seçin ve
  yerel sunucunun varsayılan adresinde çalıştığını kontrol edin (Ollama için
  `http://localhost:11434/v1`, LM Studio için `http://localhost:1234/v1`).
  **Sağlayıcıdan modelleri getir** düğmesine basın; API anahtarı gerekmez.
- **Sağlayıcı API anahtarını, modeli veya adresi reddediyor** — Ayarlar'daki
  anahtarı, model adını ve temel URL'yi kontrol edin; yapılandırmayı denetlemek
  için **Bağlantıyı test et** kullanın.
- **Bir ACP ajanı başlamıyor veya yanıt vermiyor** — Ayarlar'daki **Ajan
  komutunu** ve **Bağımsız değişkenleri** kontrol edin. Komut çalıştırılabilir
  olmalıdır ve el sıkışma bir dakika içinde tamamlanmalıdır. Hatalar sohbette
  gösterilir ve günlüğe yazılır.
- **Ajan istemediğim bir şeyi değiştirdi** — uygulama içi sohbet sağlayıcıları
  için `⌘Z` / `Ctrl+Z` ile geri alın. ACP ajanı ve harici MCP istemcisi
  düzenlemeleri pencereden geri alınamaz; bkz.
  [MCP sunucusu ve harici ajanlar](mcp.md).

## Ayarlar ve temalar

- **`settings.json` sıfırlandı** — bir sözdizimi hatası veya bilinmeyen bir
  anahtar Dóru'nun dosyayı boş şablonla değiştirmesine ve bir uyarıyı günlüğe
  yazmasına neden olur. Ayarlarınızı yeniden oluşturun; doğrulama için
  `https://doru.family/settings.json` adresindeki şemayı kullanın. Bkz.
  [Yapılandırma dosyaları](configuration.md).
- **Temam kayboldu veya uygulanmıyor** — dosyanın düz JSON olduğunu (yorum yok),
  tema şemasıyla eşleştiğini ve `.json` uzantısına sahip olduğunu kontrol edin.
  Geçersiz tema dosyaları atlanır ve günlüğe yazılır; günlüğü Ayarlar'daki
  **Günlük dosyasını aç** ile kontrol edin. Bkz. [Temalar](themes.md).

## Medya

- **Fotoğraf eklemek işe yaramıyor** — Dóru bilgisayarınızdan yalnızca JPEG ve
  AVIF görüntülerini, 100 MB ve 100 megapiksele kadar kabul eder; animasyonlu
  AVIF dosyaları reddedilir. Desteklenmeyen dosyalar günlüğe yazılır ve atlanır.
- **Bağlantıdan medya eklemek başarısız oluyor** — bir JPEG veya AVIF
  görüntüsüne doğrudan `http(s)` bağlantısı kullanın. Başarısız indirmeler ve
  desteklenmeyen içerik bir hatayla reddedilir.
- **Proje klasöründe bir fotoğraf eksik** — medya dosyaları `.doru` dosyasının
  yanındaki `media/` klasöründe yaşar. Onları bir yedekten geri yükleyin;
  dosyası gitmiş bir medya kaydı yer tutucu gösterir.
- **Geri alma silinen bir fotoğraf dosyasını geri getirmedi** — geri alma
  veritabanı kaydını geri getirir, ancak silinen yerel dosya kopyası geri
  getirilmez. Onu bir yedekten geri yükleyin.

## Günlükler ve sorun bildirme

Günlüğü **Ayarlar → Tanılama → Günlük dosyasını aç** ile açın. Günlük, uygulama veri dizinindeki `doru.log` dosyasında yaşar, 5 MB'ta `doru.old.log` olarak döner ve varsayılan olarak `warn` ayrıntı düzeyini kullanır; daha fazla ayrıntı için `DORU_LOG_LEVEL=trace|debug|info|warn|error` ayarlayın.

Harici bir araç başarısız olduğunda (örneğin başlamayan veya yanıt vermeyen bir ACP aracısı), günlük varsayılan düzeyde bile tanılama çıktısının sınırlı bir kuyruğunu içerir; `DORU_LOG_LEVEL=debug` tam stderr akışını kaydeder. MCP sunucusu tanılaması harici istemciler için standart hataya gider ve sohbetten başlatılan yardımcı uyarıları ve hataları `doru.log` dosyasına da ekler. Günlükler dosya yolları ve araç çıktıları içerebilir; bu yüzden paylaşmadan önce inceleyin.

Sorun sürerse, yeniden üretme adımları, **Ayarlar → Hakkında** bölümündeki
uygulama sürümü ve ilgili günlük satırlarıyla birlikte
[github.com/borisovodov/doru/issues](https://github.com/borisovodov/doru/issues)
adresinde bildirin.
