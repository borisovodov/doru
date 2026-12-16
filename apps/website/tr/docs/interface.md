---
source-hash: edfd6a52d6b0
---

# Uygulama penceresi

Bir Dóru penceresi bir çalışma tezgâhıdır: tek bir proje, sol etkinlik çubuğu ve
kenar çubuğu, sekmeli bir düzenleyici alanı ve sağda Ajan Sohbeti paneli.

## Başlık çubuğu ve menüler

- Başlık çubuğu proje adını gösterir (`.doru` dosya adı uzantısız). Henüz
  kaydedilmemiş içe aktarılmış bir proje, içe aktarılan dosya adını `•`
  işaretiyle gösterir.
- **Geri** ve **İleri** pencerenin gezinme geçmişinde hareket eder.
- **Kaydet** yalnızca henüz kaydedilmemiş içe aktarılmış bir proje için
  görünür.
- **Ajan Sohbetini Aç/Kapat** sohbet panelini gösterir veya gizler.
- macOS'te uygulamanın yerel bir menü çubuğu vardır. Linux ve Windows'ta aynı
  **Dosya**, **Düzenle** ve **Görünüm** komutları başlık çubuğundaki bir
  **Menü** düğmesinin arkasındadır.

## Etkinlik çubuğu ve kenar çubuğu

Sol ray görünümleri barındırır. Bir görünüme tıklamak onu açar; rayın yanındaki
kenar çubuğu o görünümün kayıtlarını listeler.

- **Aile ağacı** — ağaç tuvali. Düzenleyici alanını doldurur, bu nedenle etkinken
  kenar çubuğu gizlidir.
- **Kişiler** — tüm kişiler; bir kişi düzenleyici sekmesi açar.
- **Aileler** — tüm aileler; bir aile düzenleyici sekmesi açar.
- **Yerler** — tüm yerler; bir yer düzenleyici sekmesi açar.
- **Görevler** — tüm görevler; bir görev düzenleyici sekmesi açar.
- **Kaynaklar** — **Kaynaklar** ve **Depolar** arasında geçiş yapar; bir kaynak
  veya depo düzenleyici sekmesi açar.
- **Medya** — medya kitaplığı; bir medya düzenleyici sekmesi açar.
- **Ayarlar** — alttaki dişli Ayarlar sekmesini açar.

Kenar çubuğu ve Ajan Sohbeti paneli, paneller arasındaki ayırıcıyı sürükleyerek
yeniden boyutlandırılabilir.

## Sekmeler

Kenar çubuğu görünümü olmayan her şey düzenleyici alanında sekme olarak açılır:
kişi, aile, bilgi, kaynak, yer, depo, görev ve medya düzenleyicileri ile **Aile
ağacı**, **Ayarlar** ve **Üçüncü taraf bildirimleri**. Sekmeler arasında geçiş
yaptığınızda canlı kalırlar. Bir sekmeyi kapatma düğmesiyle, orta tıklamayla veya
`⌘W` / `Ctrl+W` ile kapatın; sekmeleri sıralamak için sürükleyin. Sekme
değiştirme pencerenin gezinme geçmişine kaydedilir, böylece **Geri** ve **İleri**
önceden ziyaret edilen sekmelere döner.

Tüm sekmeler kapalıyken düzenleyici alanı dönen bir klavye kısayolu örneği
gösterir. Karşılama sayfası (Yeni proje oluştur, Proje aç ve son projeler
listesi) projesi olmayan bir pencerede gösterilir.

## Gezinme geçmişi

Ziyaret ettiğiniz her konum — etkin sekme ve ağaç sekmesi için odaklanılan kişi —
tek bir pencere düzeyindeki geçmişe kaydedilir. Başlık çubuğunun Geri ve İleri
düğmeleri, kısayolları ve yeniden odaklanmak için bir ağaç kartına çift
tıklamak aynı geçmişi kullanır. Sekme değiştirmek ve bir kişiye odaklanmak girdi
ekler; bir sekmeyi kapatmak geri dönerken onu atlar.

## Dil ve tarihler

Arayüz dili işletim sistemini izler; uygulama içi bir dil ayarı yoktur. Dóru 17
dille gelir. Sayısal tarih sırası ve ayırıcı için bölgesel tercihler de işletim
sisteminin yerel ayarından gelir, arayüz dili İngilizce olduğunda bile.

## Ayarlar

**Ayarlar** sekmesinin dört bölümü vardır: **Yapay zekâ sağlayıcısı**,
**Tema**, **Tanılama** ve **Hakkında**. Bkz. [Ayarlar](settings.md).
