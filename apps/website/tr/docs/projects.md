---
source-hash: 6e3a6d3766eb
---

# Projeler, pencereler ve bağlantılar

## Proje dosyası

Bir proje tek bir `.doru` dosyasıdır: bir SQLite veritabanı. Fotoğraflar ve
taramalar yanındaki bir `media/` klasöründeki sıradan dosyalardır, gerektiğinde
oluşturulur. Dosyanın adı projenin adıdır; dosyayı taşımak veya yeniden
adlandırmak projeyi taşır veya yeniden adlandırır. Proje dosyası başına bir ağaç
vardır.

**Yeni proje oluştur…** bir konum ve ad ister (varsayılan `Aile ağacı.doru`) ve orada yeni ve boş bir proje oluşturur. Mevcut dosyalar hiçbir zaman değiştirilmez: seçilen ad zaten kullanılıyorsa Dóru başka bir ad ister ve mevcut dosyaya dokunmaz. **Proje aç…** mevcut bir `.doru` dosyasını açar. Bir pencerede zaten açık olan bir projeyi açmak ikinci bir kopya açmak yerine o pencereye odaklanır. Bir proje oluşturmak ve kaydetmek, sabit bağlantıları destekleyen bir dosya sistemi gerektirir; örneğin yerel bir NTFS, APFS veya ext4 sürücüsü. Aksi halde Dóru başka bir klasör seçmenizi ister.

Başlangıç sayfası en fazla on son projeyi, en yeniden eskiye listeler. Bir
girdiyi **Son kullanılanlardan kaldır** düğmesiyle kaldırın.

## Kaydetme

Kaydedilmiş bir proje için Kaydet düğmesi yoktur, çünkü her değişiklik siz
çalışırken kaydedilir:

- Kayıtları ve ekleri eklemek, düzenlemek ve silmek hemen uygulanır.
- Mevcut düzenleyiciler bir alan odak kaybettiğinde kaydedilir. Sekmeden
  ayrılmak veya pencereyi kapatmak önce bekleyen değişiklikleri boşaltır; bir
  kayıt başarısız olursa sekme veya pencere açık kalır ve yeniden
  deneyebilirsiniz.
- Yeni kişiler, kaynaklar, yerler, depolar ve görevler **Oluştur** düğmesine
  basana kadar yazılmaz. Gerekli bir değeri eksik olan yeni bir kayıt hatayla
  gösterilir ve düzeltmeden kapatırsanız atılır.
- Birçok eylem **Geri al** ile geri alınabilir; bkz.
  [Klavye kısayolları](shortcuts.md).

**Kaydet** (`⌘S`, `Ctrl+S` veya başlık çubuğu düğmesi) yalnızca bir GEDCOM dosyası açılarak başlatılan bir proje için kullanılır. Bu proje, kaydedene kadar başlıkta `•` işaretiyle geçici bir konumda yaşar: Kaydet iletişim kutusu yeni bir `.doru` konumu ister, projeyi ve medyasını oraya taşır ve bundan sonra proje diğerleri gibi otomatik kaydedilir. Mevcut dosyalar değiştirilmez; konum zaten doluysa başka bir ad seçin.

## Pencereler

Her proje kendi penceresinde açılır. **Yeni pencere** (`⌘⇧N`,
`Ctrl+Shift+N`) mevcut projeyi kapatmadan başka bir başlangıç sayfası açar.
macOS'te son proje penceresini kapatmak uygulamayı çalışır durumda bırakır;
Dóru'yu yeniden açmak başlangıç sayfasını gösterir.

Açık proje pencereleri bir sonraki başlatmada geri yüklenir. Liste yalnızca
projelerin pencerelerini açar — sekme düzeni geri yüklenmez. macOS'te Dóru son
proje dosyalarına erişimi güvenlik kapsamlı yer imleri aracılığıyla yeniden
oluşturur, böylece son projeler sandbox'lı derlemelerde bile güvenilir şekilde
yeniden açılır.

## Dosyalar ve bağlantılar

- **Dosya ilişkilendirmeleri.** Dosya yöneticisinden bir `.doru` dosyası açmak
  Dóru'yu başlatır (veya çalışan pencereye odaklanır) ve projeyi açar. `.ged` ve
  `.gdz` dosyaları aynı şekilde açılır ve bir içe aktarma başlatır (aşağıya
  bakın). Scoop ile kurulan Windows'ta dosya ilişkilendirmeleri isteğe bağlıdır:
  bunları kaydetmek için Scoop uygulama klasöründen `install-associations.reg`
  dosyasını bir kez içe aktarın.
- **`doru://` bağlantıları.** Uygulama `doru://` URL şemasını kaydeder, böylece
  bir `doru://open?path=…` bağlantısı uygulama henüz çalışmıyor olsa bile
  projeyi açar — veya bir `.ged`/`.gdz` dosyasını içe aktarır.

`doru://` bağlantıları için:

- Yol bir **mutlak yol** ve **URL ile kodlanmış** olmalıdır (boşluklar için
  `%20` vb.), ör. `doru://open?path=%2FUsers%2Fyou%2FFamily.doru`.
- Uygulama çalışmıyorsa bağlantı onu başlatır ve projeyi hemen açar. Uygulama
  zaten çalışıyorsa proje çalışan örnekte açılır — asla ikinci bir örnek
  başlatılmaz ve zaten açık olan proje penceresine odaklanılır.
- Bağlantılar yalnızca uygulamanın doğrudan açtığı dosya türleri için çalışır:
  `.doru` projeleri ve `.ged`/`.gdz` GEDCOM dosyaları.

macOS'te `open "doru://open?path=…"` bağlantıyı terminalden veya diğer
uygulamalardan gönderir; Linux'ta `xdg-open` aynısını yapar.

## GEDCOM dosyalarını açma

Dóru, GEDCOM 5.x ve 7.0 dosyalarını (`.ged`) ve GEDZIP arşivlerini (`.gdz`)
dosya yöneticisinden açtığınızda, komut satırında ilettiğinizde veya bir
`doru://` bağlantısıyla açtığınızda içe aktarır. İçe aktarma, içe aktarılan
dosyanın adıyla yeni ve henüz kaydedilmemiş bir proje oluşturur; penceresi `•`
işaretini ve **Kaydet** düğmesini gösterir. Yukarıda açıklandığı gibi `.doru`
olarak kaydedin.

İçe aktarma, Dóru'nun kendi modeline bir eşlemedir, bit bit bir kopya değildir:
Dóru'nun modellemediği alanlar ve satıcı verileri atlanır. Bir GEDZIP
arşivindeki medya, `.ged` dosyasının yanındaki yerel dosyalar (aynı klasörde) ve
düz `http(s)` URL'leri, JPEG veya AVIF görüntü olduklarında projenin `media/`
klasörüne kopyalanır veya indirilir. Desteklenmeyen dosyalar günlüğe yazılır ve
atlanır; başarısız bir uzak indirme yer tutucu görselle harici bir medya
referansı olarak kalır.
