# İçerik kılavuzu

Oyunların soruları `public/content/` altındaki JSON dosyalarındadır. Soru eklemek için kod bilmek gerekmez: dosyaya bir satır ekler, denetimi çalıştırır, PR açarsın.

| Oyun | Dosya | Şu an |
| --- | --- | --- |
| Pasaparola | `public/content/pasaparola.json` | 211 soru |
| Tahmin Pokeri | `public/content/tahmin-pokeri.json` | 114 soru |

## Adım adım

1. Dosyayı aç, `"questions": [ … ]` listesinin içine yeni satırını ekle. Satırlar virgülle ayrılır; **son satırdan sonra virgül olmaz**.
2. Denetimi çalıştır:

   ```bash
   npm run content:check
   ```

   Sorun varsa çıktı hangi soru olduğunu ve neyin yanlış olduğunu söyler. Sorun yoksa hepsi yeşildir.
3. İstersen `npm run dev` ile oyunu açıp sorunu masada gör.
4. PR aç. Aynı denetim PR'da otomatik çalışır.

Kod ortamı kurmak istemiyorsan GitHub'da dosyayı tarayıcıdan düzenleyip PR açabilirsin; denetim yine çalışır. Ya da **Issues → New issue → Soru önerisi** formunu doldur.

## Pasaparola

```json
{
  "letter": "K",
  "mode": "starts",
  "category": "tech",
  "question": "LinkedIn'de doğan, dağıtık mesaj kuyruğu ve akış platformu",
  "answers": ["Kafka", "Apache Kafka"]
}
```

| Alan | Anlamı |
| --- | --- |
| `letter` | Tek bir **büyük** harf. Türk alfabesinin 29 harfi; teknik terimler için Q, W, X de geçerli. `I` ve `İ` ayrı harflerdir. |
| `mode` | `"starts"`: cevap bu harfle başlar. `"contains"`: harf cevabın içinde geçer. |
| `category` | `"tech"` (yazılım ve teknoloji) ya da `"general"` (genel kültür). Masa sahibi oyunu tek kategoriyle açabilir. |
| `question` | Ekranda görünen ipucu. Cevabın kendisini içermemeli. |
| `answers` | Kabul edilen cevaplar. **İlki** asıl cevaptır: harf kuralına uymak zorundadır ve cevap açıklanırken o gösterilir. Diğerleri eş anlamlılar ve yaygın yazımlardır; harf kuralına uymaları gerekmez. |

Cevaplar karşılaştırılırken büyük/küçük harf, Türkçe karakter (`ı/i`, `ş/s`, `ğ/g`, `ü/u`, `ö/o`, `ç/c`), boşluk ve noktalama farkı sayılmaz. Yani `"İstanbul"` yazman yeter; `istanbul`, `ISTANBUL`, `Istanbul` ayrıca yazılmaz. Tek harflik yazım hatası oyuncuya "çok yakın" olarak bildirilir, ceza kesilmez.

İyi bir Pasaparola sorusu:

- **20 saniyede okunur ve cevaplanır.** Bir, en çok iki cümle.
- **Tek bir doğru cevabı vardır.** İpucu başka bir kelimeye de uyuyorsa onu `answers` listesine ekle ya da ipucunu daralt.
- **Yazması kolaydır.** Cevap bir ya da iki kelime olsun. "Garbage collector" gibi uzun cevaplarda kısa yazımı da ekle (`"GC"`).
- **İki dili de düşün.** Teknik terimlerde hem Türkçesini hem İngilizcesini kabul et: `["Önbellek", "Cache"]` (ilk sıradaki, harfle uyuşan olmalı).
- **Herkese uygundur.** Ekip içi şaka güzeldir; kimseyi hedef alan soru yazma.

Her kategoride en az 15 farklı harf bulunmalı ki varsayılan 15 soruluk oyun hep farklı harflerle kurulabilsin (denetim buna bakar). Az sorusu olan harfler: Ğ (yalnızca `contains` ile), J, Ö.

## Tahmin Pokeri

```json
{
  "question": "Türkiye'nin en uzun nehri olan Kızılırmak'ın uzunluğu kaç km'dir?",
  "answer": 1355,
  "unit": "km",
  "source": "Wikipedia — Kızılırmak — https://tr.wikipedia.org/wiki/Kızılırmak",
  "category": "general"
}
```

| Alan | Anlamı |
| --- | --- |
| `question` | Cevabı tek bir sayı olan soru. Birimi soruda da söyle ("kaç km", "kaç milyon"). |
| `answer` | Gerçek değer, `unit` cinsinden. **Tırnaksız**, sıfırdan büyük. Ondalık için nokta: `27.8`. |
| `unit` | Sayının yanında görünen birim: `"km"`, `"yıl"`, `"milyon satır"`, `"%"`. |
| `source` | Sayının kaynağı. Sonunda bir bağlantı varsa oyunda tıklanabilir olur. |
| `category` | `"tech"` ya da `"general"`. |

Büyük sayıları birime taşı: `27800000` ve `"satır"` yerine `27.8` ve `"milyon satır"`. Oyuncu o birimde yazar, kimse sıfır saymak zorunda kalmaz.

Birim `"yıl"`, `"port no"` ya da `"durum kodu"` ise sayı tek başına ve binlik ayraçsız gösterilir (`1971`). Aynı davranışı isteyen yeni bir birim eklersen `src/games/tahmin-pokeri/screens.tsx` içindeki `PLAIN_UNITS` listesine yaz.

İyi bir Tahmin Pokeri sorusu:

- **Kimse tam bilmez, herkes bir fikir yürütür.** "Bir satranç tahtasında kaç kare var?" kötü sorudur (herkes bilir, herkes birinci olur). "ENIAC kaç ton ağırlığındaydı?" iyidir.
- **Tartışmasız bir cevabı vardır.** Zamanla değişen değerlerde tarihi soruya yaz: "2020 başında…", "2016 verilerine göre…".
- **Kaynağı vardır.** Reveal'da biri "o yanlış" dediğinde bağlantı işe yarar.
- **Pozitiftir.** Yakınlık log ölçekte ölçülür (2 yerine 4 demek ile 2 milyon yerine 4 milyon demek aynı uzaklıktır); sıfır ve negatif cevap sorulamaz.
- **Sayı soruda geçmez.** Denetim, dört ve daha çok haneli cevapların soru metninde yazıp yazmadığına bakar.

## Denetim neye bakar

`npm run content:check` şunları dener (`src/content/*.test.ts`):

- Her sorunun alanları tam ve doğru tipte mi
- Pasaparola'da ilk cevap harf kuralına uyuyor mu, aynı cevap iki kez yazılmış mı, soru metni cevabı içeriyor mu
- Aynı soru ya da aynı harf ve cevap ikilisi tekrar ediyor mu
- Alt sınırlar: Pasaparola en az 120, Tahmin Pokeri en az 60 soru; iki kategori de dengeli mi

Dosya bozuksa (eksik virgül, kapanmamış tırnak) oyun başlamaz ve masa sahibi "içerik yüklenemedi" uyarısı görür; denetim bunu yayına çıkmadan yakalar.

## Yeni oyunların içeriği

Sıradaki oyunların dosyaları geldikçe bu sayfaya eklenecek: Yalancı (`fibbage.json`), Ekipten Kim? (masada toplanır, dosya yok), Meme Quiplash (şablon görselleri), Vampir Köylü (rol metinleri), Çiz & Bil (`ciz-bil.json`, zorluk seviyeli kelimeler).
