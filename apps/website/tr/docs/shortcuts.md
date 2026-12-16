---
source-hash: 2940599328bc
---

# Klavye kısayolları

Dóru, olağan düzenleyici kurallarını izler: macOS'te kısayollar ⌘, Linux ve
Windows'ta Ctrl kullanır; Shift ve Alt/Option (⌥) her yerde aynıdır. Kısayol
bileşimleri (⌘/Ctrl/Alt ile) metin alanları ve sohbet girişi dahil her yerden
çalışır; düz yazma asla bir kısayolu tetiklemez.

## Projeler

| Eylem                         | macOS  | Linux / Windows |
| ----------------------------- | ------ | --------------- |
| Yeni proje…                   | `⌘N`   | `Ctrl+N`        |
| Yeni pencere                  | `⌘⇧N`  | `Ctrl+Shift+N`  |
| Proje aç…                     | `⌘O`   | `Ctrl+O`        |
| Kaydet (adsız içe aktarımlar) | `⌘S`   | `Ctrl+S`        |
| Ayarları aç                   | `⌘,`   | `Ctrl+,`        |

## Gezinme

| Eylem                  | macOS  | Linux / Windows |
| ---------------------- | ------ | --------------- |
| Geri                   | `⌘[`   | `Alt+←`         |
| İleri                  | `⌘]`   | `Alt+→`         |
| Ajan Sohbetini aç/kapat | `⌘⌥B`  | `Ctrl+Alt+B`    |

Geri ve İleri pencerenin gezinme geçmişinde hareket eder: etkin sekme ve ağaç
sekmesinde odaklanan kişi.

## Sekmeler

| Eylem                | macOS                   | Linux / Windows               |
| -------------------- | ----------------------- | ----------------------------- |
| Sekmeyi kapat        | `⌘W`                    | `Ctrl+W`                      |
| Sonraki sekme        | `⌘⇧]` / `Ctrl+Tab`      | `Ctrl+Tab` / `⌘⇧]`            |
| Önceki sekme         | `⌘⇧[` / `Ctrl+Shift+Tab` | `Ctrl+Shift+Tab` / `⌘⇧[`     |
| 1–9. sekmeye geç     | `⌘1`…`⌘9`               | `Ctrl+1`…`Ctrl+9`             |

Sonraki ve önceki kısayollar her platformda çalışır: hem `Ctrl+Tab` çifti hem de
`⌘⇧]` / `⌘⇧[` çifti kabul edilir. Sekme değiştirme uçlarda başa döner. `⌘9`
(`Ctrl+9`) dokuzdan az sekme açık olsa bile son sekmeye atlar; son sekmeden öte
bir sayı da son sekmeye gider.

## Düzenleme

| Eylem   | macOS  | Linux / Windows |
| ------- | ------ | --------------- |
| Geri al | `⌘Z`   | `Ctrl+Z`        |
| Yinele  | `⌘⇧Z`  | `Ctrl+Shift+Z`  |

Pencerede yapılan her ağaç değişikliği — yerel veya OpenAI uyumlu bir sağlayıcıyla
uygulama içi sohbette yapılan düzenlemeler dahil — tek bir geri alınabilir
adımdır. Bir GEDCOM dosyasını içe aktarmak ve bir proje oluşturmak geri alınamaz;
başlıksız bir içe aktarmayı kaydetmek ise geçmişi sıfırlar. Bir ACP ajanı sohbeti
veya harici bir MCP istemcisi tarafından yapılan düzenlemeler ayrı bir yardımcı
işlemde çalışır ve pencerenin geri alma/yineleme işlemiyle geri yüklenmez. Geri
alma geçmişi bellekte tutulur ve proje kapatıldığında veya uygulama yeniden
başlatıldığında kaybolur.

## Tuval ve menüler

- Tuvalde `Enter` veya `Space` odaklanan bir kartı ya da aile çizgisini seçer ve
  `Escape` seçimi temizler. Taslak bir kartta `Enter` veya `Space` düzenlemeyi
  başlatır ve `Escape` onu iptal eder.
- Menüler ok tuşlarını, `Home`/`End`, `Enter`/`Space`, alt menü açmak için
  `ArrowRight` ve kapatmak için `ArrowLeft`/`Escape` destekler.
- Takvim açılır pencereleri `Escape` ile kapanır; takvim sistemi menüsü ok
  gezinmesini destekler.
- Sekme sürüklemeleri `Escape` ile iptal edilir.

## Yazarken

- **Sohbet**: `Enter` mesajı gönderir; `Shift+Enter` yeni satır ekler.
- **Notlar**: bir not eklemek için **Not ekle** düğmesine basın; notlar
  kutusunda `Enter` onu göndermez.

## Standart menü öğeleri

macOS'te yerel **Dosya**, **Düzenle**, **Görünüm**, **Uygulama** ve **Pencere**
menüleri düzenleme, pencere ve uygulama eylemleri (kopyala, kes, yapıştır,
tümünü seç, yakınlaştır, tam ekran, yeniden yükle, geliştirici araçları, küçült,
pencereyi kapat, çık) için platformun standart öğelerini ve hızlandırıcılarını
sağlar. Linux ve Windows'ta aynı komutlar penceredeki **Menü** düğmesinde
görünür; kopyala, kes, yapıştır ve tümünü seç olağan metin düzenleme
kısayollarıyla da çalışır, pencereler ise işletim sisteminin pencere
denetimleriyle kapanır.

Boş düzenleyici sayfası (tüm sekmeler kapalıyken gösterilir) hatırlatıcı olarak
dönen beş kısayol örneği gösterir; başka bir kümeyi görmek için bir sekmeyi açıp
kapatın.
