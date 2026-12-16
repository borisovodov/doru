---
source-hash: b3c8ed481af5
---

# Medya

Bir medya kaydı bir görüntü dosyası (veya harici bir görüntü bağlantısı),
başlığı ve tarihsel tarihi ile bağlı olduğu kayıtlardan oluşur. **Medya**
görünümü tüm kitaplığı listeler; sekmesini açmak için bir medya kaydına
tıklayın.

## Medya ekleme

**Medya ekle** iki seçenekli bir menü açar:

- **Bilgisayardan…** JPEG ve AVIF görüntüleri için çoklu seçimli bir dosya
  seçici açar. JPEG görüntüler AVIF'e dönüştürülür; AVIF dosyaları olduğu gibi
  korunur. Her dosya `.doru` dosyasının yanındaki `media/` altında saklanır.
  Dosyalar içeriklerine göre adlandırılır, böylece aynı görüntüyü iki kez eklemek
  tek dosyayı paylaşır. Desteklenmeyen dosyalar atlanır ve uygulama 100 MB'ı aşan
  dosyaları, 100 megapikseli aşan görüntüleri ve animasyonlu AVIF dosyalarını
  reddeder.
- **Bağlantıdan** bir JPEG veya AVIF görüntüsüne doğrudan `http(s)` bağlantısı
  ister. Dóru görüntüyü indirir ve yerel bir AVIF kopyası olarak saklar; kaynak
  bağlantı kayıtta tutulmaz. Bağlantı indirmeyi başaramazsa veya desteklenen bir
  görüntü değilse bir hata gösterilir ve hiçbir şey eklenmez.

Medya, bir kaydın **Medya** bölümünden **Medya ekle** denetimiyle doğrudan da
eklenebilir.

## Medya kayıtları

Medya sekmesi önizlemeyi, **Başlık** ve **Tarih** alanlarını ve **İlgili**
seçicisini gösterir. Bir medya kaydı bir veya daha fazla kişiye, aileye, olaya,
kaynağa, yere veya göreve bağlanabilir. **Notlar**, **Kaynak atıfları** ve
**Görevler** kayıtları medyanın kendisine ekler. Medyanın iletişim bölümü
yoktur.

**Medyayı sil** onay ister ve kaydı ve başka hiçbir kayıt ona başvurmuyorsa
yerel dosya kopyasını kaldırır. Geri alma veritabanı kaydını geri getirse bile
dosya kopyasını silmek geri alınamaz. Yerel dosyası olmayan harici bir medya
referansı (örneğin içe aktarılmış bir GEDCOM dosyasından başarısız uzak indirme)
yer tutucu bir görsel gösterir.

## Ana fotoğraf ve bağlantılar

Bir kaydın **Medya** bölümünde kutucuklar bağlı görüntüleri gösterir:

- Yıldız **Ana fotoğraf olarak ayarla** kaydın ana fotoğrafını seçer; bu fotoğraf
  ardından kartta veya başlıkta gösterilir. Birincil bağlantı ayarlanmadığında
  ilk görünür bağlı yerel görüntü kullanılır.
- **Medyayı aç** medya sekmesini açar.
- **Bu kayıttan ayır** yalnızca bu bağlantıyı kaldırır, son bağlantı dahil; medya
  kaydı kitaplıkta kalır.
- **Medyayı sil** medya kaydını ve başvurulmayan dosya kopyasını kaldırır.
- **Mevcut medyayı bağla** mevcut bir medya kaydını bu kayda bağlar.

Bir hedef kaydı silmek yalnızca bağlantılarını kaldırır, böylece medya
bağlantısız kalabilir ve yine de Medya görünümünde listelenir. İçe aktarılmış
bir GEDCOM dosyasında birden çok dosyalı bir `OBJE` kaydı, her dosya için bir
medya kartı olur; alternatif `TRAN` biçimleri içe aktarılmaz.
