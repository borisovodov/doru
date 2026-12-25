---
source-hash: 58829220a2c5
---

# Yapılandırma dosyaları

## Veri dizini

Dóru genel dosyalarını uygulamanın veri dizininde saklar:

| Platform        | Yol                                   |
| --------------- | ------------------------------------- |
| macOS           | `~/Library/Application Support/Doru`  |
| Linux           | `~/.config/Doru`                      |
| Windows         | `%APPDATA%\Doru`                      |
| Linux (Flatpak) | `~/.var/app/org.doru.doru/config/Doru` |

Farklı bir veri dizini kullanmak için `DORU_USER_DATA` değişkenini ayarlayın. İzole profiller ve testler için kullanışlıdır.

Dizin; `settings.json`, `secrets.json`, `themes/`, `models/`, `sessions/`,
`recent.json`, `session.json` ve günlük dosyalarını barındırır. Her birinin ne
içerdiği ve nelerin kopyalanacağı için bkz. [Veriler, gizlilik ve yedekler](data-backups.md).

## settings.json

`settings.json` ilk başlatmada yalnızca bir `$schema` referansıyla oluşturulur.
Varsayılanlar uygulamada yaşar; dosya yalnızca açık geçersiz kılmaları
kaydeder, böylece yeni varsayılanlar uygulama güncellemeleriyle gelir.
Ayarlar'da yapılan değişiklikler buraya yazılır ve elle yapılan düzenlemeler
uygulama çalışırken canlı olarak alınır.

Dosya JSONC'dir — yorumlara ve sondaki virgüllere izin verilir — ve
`https://doru.family/settings.json` adresinde yayımlanan şema, JSON Schema
destekleyen düzenleyicilerde otomatik tamamlama sağlar. Dosya kesin olarak
doğrulanır: ayrıştırılamazsa veya bilinmeyen bir anahtar içeriyorsa boş
şablonla değiştirilir ve günlüğe bir uyarı yazılır.

| Alan                          | Tür      | Anlamı                                                                                                                          |
| ----------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `$schema`                     | string   | Yayımlanan şemaya referans.                                                                                                     |
| `theme`                       | string   | Tema kimliği (`.json` uzantısı olmadan dosya adı). Varsayılan `doru`.                                                           |
| `ai.provider`                 | string   | Etkin sağlayıcı kimliği: `doru`, `ollama`, `lmstudio`, `custom` veya `acp`. Varsayılan `doru`; bilinmeyen kimlikler `doru` değerine döner. |
| `ai.providers.<id>.baseUrl`   | string   | Bu sağlayıcı için API temel URL'si. Ön ayar varsayılanını kullanmak için atlayın; `acp` için yok sayılır.                       |
| `ai.providers.<id>.model`     | string   | Bu sağlayıcı için model adı. Ön ayar varsayılanını kullanmak için atlayın; `acp` için yok sayılır.                              |
| `ai.providers.<id>.reasoning` | string   | Akıl yürütme düzeyi: `none`, `minimal`, `low`, `medium`, `high`, `xhigh` veya `max`. Sağlayıcı varsayılanı için atlayın; `acp` için yok sayılır. |
| `ai.providers.<id>.command`   | string   | Yalnızca `acp` için: başlatılacak ajan ikilisi.                                                                                 |
| `ai.providers.<id>.args`      | string[] | Yalnızca `acp` için: ajan komutunun bağımsız değişkenleri.                                                                      |

Her sağlayıcı `ai.providers` altında kendi girdisini korur; yalnızca etkin
sağlayıcının girdisi kullanılır ve geri döndüğünüzde diğerleri geri yüklenir.
`baseUrl` veya `model` için boş dize yazmayın — ön ayar varsayılanına dönmek
için anahtarı atlayın; açıkça boş bir değer korunur ve sağlayıcıyı
yapılandırılmamış bırakır.

Örnek:

```jsonc
{
  "$schema": "https://doru.family/settings.json",
  "theme": "doru",
  "ai": {
    "provider": "doru",
    "providers": {
      "ollama": { "model": "llama3.2" },
      "custom": { "baseUrl": "https://example.com/v1", "model": "my-model", "reasoning": "medium" },
      "acp": { "command": "my-acp-agent", "args": ["--stdio"] }
    }
  }
}
```

## secrets.json

API anahtarları veri dizininde `secrets.json` dosyasında `0600` moduyla ayrı
olarak saklanır:

```json
{ "apiKeys": { "custom": "sk-…" } }
```

Dosya düz JSON'dur ve şifrelenmemiştir ya da işletim sistemi anahtar
zincirinde saklanmaz. Anahtarlar sağlayıcı kimliğine göre anahtarlanır,
`settings.json` içine asla yazılmaz ve kaydedildikten sonra uygulama tarafından
bir daha asla gösterilmez. Son anahtarı silmek dosyayı siler.

## Günlükler ve ortam

Uygulama, veri dizinindeki `doru.log` dosyasına tanılama bilgileri ekler. Dosya
5 MB'ta döner; önceki dosya `doru.old.log` olarak saklanır. Varsayılan ayrıntı
düzeyi `warn`'dır (geliştirme derlemeleri `debug` düzeyinde günlükler); geçersiz
kılmak için `DORU_LOG_LEVEL=trace|debug|info|warn|error` ayarlayın. Ayar ve
temalar için şema doğrulama uyarıları buraya kaydedilir. Ayarlar'daki **Günlük
dosyasını aç** düğmesi, henüz hiçbir şey günlüğe yazılmadıysa dosyayı
gerektiğinde oluşturur.

Varsayılan düzeyde, harici araçların hataları (örneğin başlamayan veya yanıt vermeyen bir ACP aracısı) günlüğe sınırlı tanılama çıktısı kuyrukları ekler. `DORU_LOG_LEVEL=debug`, ACP aracılarının tam stderr akışını satır satır ayrıca kaydeder. MCP sunucusu ayrı bir Node süreci olarak çalışır: onu başlatan istemciler tanılamasını standart hatadan okur, sohbetten bir ACP aracısı aracılığıyla başlatılan yardımcı ise uyarı ve hatalarını `doru.log` dosyasına da ekler (`DORU_LOG_FILE` ile). Günlük dosya yolları ve araç çıktıları içerebilir; paylaşmadan önce inceleyin.
