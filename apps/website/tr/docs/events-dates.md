---
source-hash: fafc70f33317
---

# Olaylar, bilgiler ve tarihler

Kişi ve aile düzenleyicileri bilgilerini **Olaylar** (gerçekleşen şeyler: Doğum,
Ölüm, Evlilik, …) ve **Bilgiler** (öznitelikler: Meslek, İkamet, Eğitim, …)
olarak ayırır. Aynı ayrım tam bilgi sekmesinde de geçerlidir.

## Olaylar ve bilgiler

| Kayıt  | Olaylar                                                                                                                                                                                                                                             | Bilgiler                                                                                                                                                                             |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kişi    | Evlat edinme, Vaftiz, Bar/Bat Mitsva, Doğum, Kutsama, Defin, Nüfus sayımı, Çocuk vaftizi, Yetişkin vaftizi, Konfirmasyon, Kremasyon, Ölüm, Ülkeden göç, İlk komünyon, Mezuniyet, Ülkeye göç, Vatandaşlığa geçiş, Ruhban takdisi, Veraset ilamı, Emeklilik, Vasiyet | Kast, Fiziksel tanım, Eğitim, Uyruk, Çocuk sayısı, Evlilik sayısı, Meslek, Mülk, Din, İkamet, Sosyal güvenlik numarası, Unvan |
| Aile    | Evliliğin iptali, Nüfus sayımı, Boşanma, Boşanma başvurusu, Nişanlanma, Evlilik ilanı, Evlilik sözleşmesi, Evlilik izni, Evlilik, Evlilik anlaşması                                                                                               | Çocuk sayısı, İkamet                                                                                                                                                                 |

**Olay ekle** ve **Bilgi ekle** menüleri yalnızca o kayıt için izin verilen
türleri gösterir. Bir tür seçmek satırı hemen oluşturur ve tarih ile açıklama
(olaylar) veya değer (bilgiler) için satır içi bir hızlı düzenleyici açar.
Satırda ek rozetleri, **Sekmede aç** ve bir kaldırma düğmesi vardır. Yer, adres,
neden, kurum, din, evlat edinme ayrıntıları ve ekleri tam bilgi sekmesinde
ayarlarsınız.

## Tam bilgi sekmesi

- Tür bir etiket olarak gösterilir ve oluşturulduktan sonra değiştirilemez.
- **Gerçekleşmedi** bir olay iddiasını olumsuzlar (örneğin `NO DEAT`). Olay
  türleri için sunulur.
- **Değer** açıklamayı veya öznitelik değerini tutar.
- **İlgili aile** bir Evlat edinme, Doğum veya Çocuk vaftizi olayını bir aileye
  bağlar. Evlat edinme olayında ayrıca **Evlat edinen** (Baba, Anne, Her ikisi)
  ve **Evlat edinme ifadesi** bulunur.
- **Tarih** aşağıda açıklanan tarih düzenleyicisini kullanır.
- **Yer** bağlı yeri gösterir ve onu açabilir, bağlantısını kaldırabilir, adla
  yeni bir yer oluşturabilir veya mevcut bir yeri bağlayabilir.
- **Neden**, **Kurum** ve **Din** serbest metin ayrıntılarıdır.
- **Adres** bilginin özel adresidir (bkz.
  [Yerler, adresler ve iletişim bilgileri](places.md)).
- **Notlar**, **Kaynak atıfları**, **Medya**, **İletişim** ve **Görevler**
  bilginin ek bölümleridir.
- **Sil** bilgiyi kaldırır.

## Tarihler

Her tarih tek bir düzenleyici kullanır: bir metin alanı, bir **Tarih türü**
seçicisi ve bir takvim denetimi. Tür seçicisi Kesin, Yaklaşık, Önce, Sonra,
Arasında, Başlangıç–bitiş, Tahmini ve Hesaplanmış sunar. Arasında ve
Başlangıç–bitiş başlangıç ve bitiş alanlarını gösterir. Takvim denetimi Miladi,
Jülyen, Fransız cumhuriyetçi ve İbrani takvimlerinin yanı sıra bir GEDCOM
dosyasından içe aktarılan özel takvimleri sunar; bir tarih, bir aralığın iki
sınırı dahil tüm değeri için tek bir takvime sahiptir.

- Metin alanı yapılandırılmış sayısal tarihleri kabul eder: bir yıl, yıl ve ay,
  işletim sisteminin bölgesel gün/ay/yıl sırası veya ISO tarihleri. Miladi
  takvim dışındaki tarihler takvimin ay kodlarını kullanır. Bunun dışındaki her
  şey **Geçersiz tarih** ipucuyla reddedilir ve önceki değer korunur.
- Miladi tarihler için bir takvim açılır penceresi vardır; ay ve yıl gezinmesi,
  **Bugün** ve **Temizle** içerir. Miladi olmayan bir tarihin metin alanı, metni
  düzenlenerek temizlenir.
- Serbest metin ifadeler, günün saatleri, çift yıllar ve MÖ tarihler
  saklanmaz.
- Değeri ve seçili türü olmayan bir tarih kaydedilmez; tüm parçaları temizlemek
  tarihi kaldırır.

## Adres

Bir bilginin en fazla bir özel adresi vardır: çok satırlı bir **Adres** alanı
ile Şehir, Eyalet / bölge, Posta kodu ve Ülke. Tüm adres alanlarını temizleyip
kaydetmek adresi kaldırır. Ayrı bir adres listesi veya sekmesi yoktur; bir
kişinin adresi bir ikamet bilgisidir.
