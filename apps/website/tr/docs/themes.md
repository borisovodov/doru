---
source-hash: 06873577631b
---

# Temalar

Arayüz, uygulama düzeyinde uygulanan CSS özel özellikleriyle biçimlendirilir —
bir tema asla proje başına değildir. Bir temayı **Ayarlar → Tema** bölümünde
seçin veya `settings.json` içinde `"theme"` ayarlayın (bkz.
[Yapılandırma dosyaları](configuration.md)). Koyu veya açık için tek yetkili
işletim sistemi görünümüdür: tek bir tema dosyası her iki paleti barındırır ve
işletim sistemi görünüm değiştirdiğinde Dóru anında geçiş yapar.

## Yerleşik temalar

Paketlenmiş her temanın bir koyu ve bir açık paleti vardır:

| Tema kimliği | Görünen ad       |
| ------------ | ---------------- |
| `doru`       | Dóru (varsayılan)|
| `one-dark`   | One Dark         |
| `github`     | GitHub           |
| `solarized`  | Solarized        |
| `gruvbox`    | Gruvbox          |
| `catppuccin` | Catppuccin       |
| `ayu`        | Ayu              |
| `rose-pine`  | Rosé Pine        |
| `everforest` | Everforest       |

Varsayılan Dóru paleti uygulama simgesini izler: sıcak kâğıt tonlarıyla derin
orman yeşili. Koyu palet, yüzeyleri neredeyse siyah yeşil tonlu bir tuvalden
daha açık çerçeveye ve açılır pencerelere katmanlar; açık palet sıcak kâğıt ve
krem kullanır.

## Kullanıcı temaları

Uygulama veri dizinindeki `themes` klasörüne (`settings.json` ile aynı yer;
açmak için Ayarlar'da **Temalar klasörünü aç** kullanın) bir `<id>.json` dosyası
koyun. Ardından **Ayarlar → Tema** bölümünde seçin veya `settings.json` içine
`"theme": "<id>"` yazın. Yerleşik bir temayla aynı kimliğe sahip bir kullanıcı
teması onu geçersiz kılar.

Tema dosyaları izlenir: bir dosyayı eklemek, düzenlemek veya kaldırmak uygulamayı
yeniden başlatmadan uygulanır ve Ayarlar'daki tema listesi yenilenir. Bozuk veya
şemayla eşleşmeyen bir dosya atlanır ve listeden gizlenir, günlüğe bir uyarı
yazılır.

Bir tema dosyası düz JSON'dur (yorum yok):

```json
{
  "$schema": "https://doru.family/theme.json",
  "name": "My theme",
  "dark": {
    "bg-canvas": "#0f1311",
    "bg-chrome": "#161a17",
    "fg": "#c7cdc8",
    "accent": "#63a37f",
    "ring": "0 0 0 0.5px rgba(255, 255, 255, 0.14)"
  },
  "light": {
    "bg-canvas": "#fdfcf9",
    "bg-chrome": "#f2efe7",
    "fg": "#1f2621",
    "accent": "#3f7355",
    "ring": "0 0 0 0.5px rgba(0, 0, 0, 0.12)"
  }
}
```

Dosya adı (`.json` olmadan) tema kimliğidir; `name` görünen addır ve yoksa
kimliğe döner. `dark` ve `light`, bir palet anahtarını herhangi bir CSS değerine
eşleyen nesnelerdir; her anahtar bir `--doru-<key>` özel özelliği olur. Atladığınız
anahtarlar temel değerlerini korur. JSON Schema anlayan düzenleyicilerde otomatik
tamamlama ve doğrulama almak için `$schema` satırını ekleyin. Paketlenmiş temalar
salt okunurdur ve uygulamanın kaynaklarında yaşar.

## Palet değişkenleri

| Değişken | Anlamı |
|---|---|
| `bg-canvas` | düzenleyici arka planı ve sekme şeridi |
| `bg-chrome` | etkinlik çubuğu, kenar çubukları, yüzen panel yüzeyi |
| `bg-chrome-active` | etkin sekme ve etkin çerçeve yüzeyleri |
| `bg-raised` | kartlar, çipler, sohbet girişi |
| `bg-popover` | menüler ve seçiciler |
| `bg-input` | düğmeler, giriş alanları, seçiciler |
| `fg` | ana metin |
| `fg-muted` | soluk metin |
| `fg-faint` | silik metin |
| `border` | ince çizgiler |
| `border-strong` | daha güçlü kenarlıklar |
| `accent` | vurgu rengi (orman/adaçayı yeşili) |
| `accent-hover` | üzerine gelinen vurgu |
| `accent-active` | basılı vurgu |
| `on-accent` | vurgu arka planı üzerindeki metin |
| `accent-alpha` | yarı saydam vurgu (çipler, sohbet balonları) |
| `overlay-hover` | üzerine gelme katmanı |
| `overlay-pressed` | basılı katman |
| `success` | başarı durumu rengi |
| `warning` | uyarı durumu rengi |
| `danger` | tehlike durumu rengi |
| `info` | bilgi durumu rengi |
| `ring` | 0.5px yükselti halkası (bir box-shadow değeri) |

Aynı anahtar adlandırması, yerleşik varsayılanlara sahip diğer `--doru-*`
belirteçlerini geçersiz kılabilir: geometri (`radius-sm` / `radius-md` /
`radius-lg` = 4 / 6 / 8 px, `control-height` = 28 px, `panel-gutter` = 4 px,
`panel-radius` = 8 px), boşluk belirteçleri, `focus` (varsayılan olarak
`accent`) ve soy hattı tonları `line-paternal` ve `line-maternal`.
