# İçerik kılavuzu

Oyunların soruları ve görselleri `public/content/` altındadır. Soru eklemek için kod bilmek gerekmez: dosyaya bir satır ekler, denetimi çalıştırır, PR açarsın.

| Oyun | Dosya | Şu an |
| --- | --- | --- |
| Pasaparola | `public/content/pasaparola.json` | 545 soru (238'i orta ya da zor) |
| Tahmin Pokeri | `public/content/tahmin-pokeri.json` | 279 soru (226'sı orta ya da zor) |
| Yalancı | `public/content/fibbage.json` | 103 soru (31'i `turkiye`) |
| İsim Şehir | `public/content/isim-sehir.json` | 5 sütunda yaklaşık 2.100 kelime |
| Meme Quiplash | `public/content/memes/` (görseller ve `index.json`) | 14 görsel |
| Ekipten Kim? | Dosya yok; bilgileri oyuncular masada yazar | |

## Adım adım

1. Dosyayı aç, `"questions": [ … ]` listesinin (memlerde `"memes": [ … ]`) içine yeni satırını ekle. Satırlar virgülle ayrılır; **son satırdan sonra virgül olmaz**.
2. Denetimi çalıştır:

   ```bash
   npm run content:check
   ```

   Sorun varsa çıktı hangi soru olduğunu ve neyin yanlış olduğunu söyler. Sorun yoksa hepsi yeşildir.
3. İstersen `npm run dev` ile oyunu açıp sorunu masada gör.
4. PR aç. Aynı denetim PR'da otomatik çalışır.

Kod ortamı kurmak istemiyorsan GitHub'da dosyayı tarayıcıdan düzenleyip PR açabilirsin; denetim yine çalışır. Ya da **Issues → New issue → Soru önerisi** formunu doldur.

## Kategoriler ve zorluk (Pasaparola, Tahmin Pokeri)

| Kimlik | Oyunda görünen |
| --- | --- |
| `tech` | Yazılım ve teknoloji |
| `general` | Genel kültür (yemek, dünya, gündelik hayat) |
| `turkiye` | Türkiye (şehirler, tarih, yerler) |
| `bilim` | Bilim ve doğa (uzay, canlılar, elementler) |
| `spor` | Spor |
| `sanat` | Sanat, sinema, edebiyat, müzik |

Zorluk sorunun kendisine göredir: `1` ekipte çoğu kişinin bileceği, `3` ancak birkaç kişinin bileceği soru. Masa sahibi kategori ve zorluk seçer; seçime uyan soru azsa oyun en yakın sorularla tamamlar. Aynı cihazda yakın zamanda sorulan sorular (son 400) önce sona bırakılır, yani aynı ekip art arda oynarken tekrar az görür.

## Toplu ekleme (CSV, Google E-Tablolar)

Çok soru toplamak için bir e-tablo aç, ilk satıra başlıkları yaz, ekipten herkes satır eklesin. Sonra **Dosya → İndir → CSV** ile indir ve:

```bash
npm run content:import -- pasaparola sorular.csv
npm run content:import -- tahmin-pokeri sorular.csv
npm run content:check
```

| Oyun | Sütunlar |
| --- | --- |
| Pasaparola | `harf`, `kural` (`başlar` ya da `içerir`, boşsa `başlar`), `kategori`, `zorluk`, `ipucu`, `cevaplar` (birden çok yazım `\|` ile: `Kafka\|Apache Kafka`) |
| Tahmin Pokeri | `soru`, `cevap` (`1.355` ya da `27,8` yazılabilir), `birim`, `kaynak`, `kategori`, `zorluk` |

`kategori` kimlik ya da Türkçe ad olabilir (`spor`, `Bilim ve doğa`); `zorluk` `1/2/3` ya da `kolay/orta/zor`. Virgül de noktalı virgül de ayraç olarak çalışır. Metni aynı olan sorular atlanır. Komut dosyaya ekler, asıl denetimi `content:check` yapar; hata çıkan satırı düzeltip tekrar dene.

## Pasaparola

```json
{
  "letter": "K",
  "mode": "starts",
  "category": "tech",
  "difficulty": 2,
  "question": "LinkedIn'de doğan, dağıtık mesaj kuyruğu ve akış platformu",
  "answers": ["Kafka", "Apache Kafka"]
}
```

| Alan | Anlamı |
| --- | --- |
| `letter` | Tek bir **büyük** harf. Türk alfabesinin 29 harfi; teknik terimler için Q, W, X de geçerli. `I` ve `İ` ayrı harflerdir. |
| `mode` | `"starts"`: cevap bu harfle başlar. `"contains"`: harf cevabın içinde geçer. Oyun bir harfi, o harfle başlayan soru varken hep `starts` ile sorar; `contains` yalnızca hiçbir kelimenin başlamadığı harfler (Ğ) içindir. Yeni soruyu `starts` yaz. |
| `category` | Kategori kimliği; tablo aşağıda. Masa sahibi oyunu tek kategoriyle açabilir. |
| `difficulty` | `1` kolay, `2` orta, `3` zor. Masa sahibi zorluk seçebilir. |
| `question` | Ekranda görünen ipucu. Cevabın kendisini içermemeli. |
| `answers` | Kabul edilen cevaplar. **İlki** asıl cevaptır: harf kuralına uymak zorundadır ve cevap açıklanırken o gösterilir. Diğerleri eş anlamlılar ve yaygın yazımlardır; harf kuralına uymaları gerekmez. |

Cevaplar karşılaştırılırken büyük/küçük harf, Türkçe karakter (`ı/i`, `ş/s`, `ğ/g`, `ü/u`, `ö/o`, `ç/c`), boşluk ve noktalama farkı sayılmaz. Yani `"İstanbul"` yazman yeter; `istanbul`, `ISTANBUL`, `Istanbul` ayrıca yazılmaz. Tek harflik yazım hatası oyuncuya "çok yakın" olarak bildirilir, ceza kesilmez.

İyi bir Pasaparola sorusu:

- **20 saniyede okunur ve cevaplanır.** Bir, en çok iki cümle.
- **Tek bir doğru cevabı vardır.** İpucu başka bir kelimeye de uyuyorsa onu `answers` listesine ekle ya da ipucunu daralt.
- **Yazması kolaydır.** Cevap bir ya da iki kelime olsun. "Garbage collector" gibi uzun cevaplarda kısa yazımı da ekle (`"GC"`).
- **İki dili de düşün.** Teknik terimlerde hem Türkçesini hem İngilizcesini kabul et: `["Önbellek", "Cache"]` (ilk sıradaki, harfle uyuşan olmalı).
- **Herkese uygundur.** Ekip içi şaka güzeldir; kimseyi hedef alan soru yazma.

Varsayılan tur bütün alfabedir: A'dan Z'ye 29 harf, her harften bir soru. Bu yüzden her harften **en az beş `tech` ve beş başka kategoride** soru, ayrıca **en az dört orta ya da zor** soru bulunmalı: Ğ'de `contains`, diğer harflerde `starts` (denetim buna bakar). Seçilen kategoride ya da zorlukta sorusu olmayan bir harf, en yakın başka sorudan doldurulur; o yüzden küçük bir kategori de bütün alfabeyi oynatır. Bir harfin sorusu azsa o harf sık sık aynı soruyla gelir; soru eklerken harfleri dengeli tut. Kelime bulması en zor harfler Ğ, I, J, Ö ve Ü'dür.

## İsim Şehir

Dosya bir soru listesi değil, **sistemin oylamasız kabul ettiği kelimelerdir**. Beş liste vardır: `isim`, `sehir` (il, ilçe, ülke ve dünya şehirleri), `hayvan`, `bitki` ve `unlu`.

```json
{ "categories": { "isim": ["Ahmet", "Ayşe"], "sehir": ["Adana"], "hayvan": ["Arı"], "bitki": ["Ayva"], "unlu": ["Ajda Pekkan"] } }
```

- Oyuncunun cevabı listede varsa (büyük/küçük harf, Türkçe karakter ve beş harften uzun kelimelerde tek harflik yazım hatası fark etmez) puan alır. Listede yoksa masaya oylamaya düşer: oyuncular "Geçer" ya da "Geçmez" der, eşitlikte en az bir "Geçer" varsa kabul edilir.
- Bir kelime yalnızca listedeki **ilk harfi** turun harfiyse sayılır: C turunda "Corum" "Çorum" sayılmaz. `I` ve `İ` ayrı harflerdir; iki türlü yazılan kelimeyi ("Ihlamur" ve "İhlamur") iki kez yazabilirsin.
- Oyun sonunda "Masanın öğrettiği kelimeler" kutusu masanın kabul ettiği kelimeleri gösterir; masa sahibi "Listeye eklemek için kopyala" ile JSON olarak alıp bu dosyaya ekleyebilir. Böylece liste her oyunla büyür.
- Denetim (`npm run content:check`): boş ya da çok uzun kelime, aynı sütunda iki kez yazılmış kelime ve oynanan her harf için en az iki kelimesi olmayan sütun hata verir. Ğ ve J ile tur oynanmaz.

## Tahmin Pokeri

```json
{
  "question": "Türkiye'nin en uzun nehri olan Kızılırmak'ın uzunluğu kaç km'dir?",
  "answer": 1355,
  "unit": "km",
  "source": "Wikipedia — Kızılırmak — https://tr.wikipedia.org/wiki/Kızılırmak",
  "category": "turkiye",
  "difficulty": 3
}
```

| Alan | Anlamı |
| --- | --- |
| `question` | Cevabı tek bir sayı olan soru. Birimi soruda da söyle ("kaç km", "kaç milyon"). |
| `answer` | Gerçek değer, `unit` cinsinden. **Tırnaksız**, sıfırdan büyük. Ondalık için nokta: `27.8`. |
| `unit` | Sayının yanında görünen birim: `"km"`, `"yıl"`, `"milyon satır"`, `"%"`. |
| `source` | Sayının kaynağı. Sonunda bir bağlantı varsa oyunda tıklanabilir olur. |
| `category` | Kategori kimliği; tablo aşağıda. |
| `difficulty` | `1` kolay (çoğu kişi yakın tahmin eder), `2` orta, `3` zor (tahminler çok dağılır). "Karışık" zorlukta oyun kolaydan zora doğru ilerler. |

Büyük sayıları birime taşı: `27800000` ve `"satır"` yerine `27.8` ve `"milyon satır"`. Oyuncu o birimde yazar, kimse sıfır saymak zorunda kalmaz.

Birim `"yıl"`, `"port no"` ya da `"durum kodu"` ise sayı tek başına ve binlik ayraçsız gösterilir (`1971`). Aynı davranışı isteyen yeni bir birim eklersen `src/games/tahmin-pokeri/screens.tsx` içindeki `PLAIN_UNITS` listesine yaz.

İyi bir Tahmin Pokeri sorusu:

- **Kimse tam bilmez, herkes bir fikir yürütür.** "Bir satranç tahtasında kaç kare var?" kötü sorudur (herkes bilir, herkes birinci olur). "ENIAC kaç ton ağırlığındaydı?" iyidir.
- **Tartışmasız bir cevabı vardır.** Zamanla değişen değerlerde tarihi soruya yaz: "2020 başında…", "2016 verilerine göre…".
- **Kaynağı vardır.** Reveal'da biri "o yanlış" dediğinde bağlantı işe yarar.
- **Pozitiftir.** Yakınlık log ölçekte ölçülür (2 yerine 4 demek ile 2 milyon yerine 4 milyon demek aynı uzaklıktır); sıfır ve negatif cevap sorulamaz.
- **Sayı soruda geçmez.** Denetim, dört ve daha çok haneli cevapların soru metninde yazıp yazmadığına bakar.

**`turkiye` kategorisi** Türkiye'den rakamlardır: nüfus ve ulaşım istatistikleri, köprüler ve tüneller, spor rekorları, Türk teknoloji şirketleri, dizi ve film gişeleri. Güncel bir veri soruyorsan yılı soruya yaz ("2025 sonunda…") ve haberi ya da resmî kurumu kaynak göster; rakam seneye değişecek. Güncel siyaset, seçim sonuçları ve masada tartışma çıkaracak konular bu oyunun yeri değil.

## Yalancı

```json
{
  "prompt": "Python dilinin adının kaynağı bir yılan değil, Guido van Rossum'un hayranı olduğu bir ___ idi.",
  "answer": "komedi grubu",
  "alternatives": ["rock grubu", "futbol takımı", "çizgi roman", "masa oyunu"],
  "category": "tech"
}
```

| Alan | Anlamı |
| --- | --- |
| `prompt` | Boşluklu cümle. Boşluk **üç alt çizgidir** (`___`) ve tam bir tane olmalıdır. En az 20 karakter. |
| `answer` | Boşluğa gelen gerçek. En fazla 40 karakter; oyuncular da yalanlarını bu sınırla yazar. |
| `alternatives` | 3 ile 6 arası hazır yalan. Masada az yalan çıkarsa (az kişi, yazmayan oyuncu, aynı yalanı yazanlar) liste bunlarla dörde tamamlanır. Hazır yalana oy veren kimseye puan kazandırmaz. |
| `category` | `"tech"`, `"general"` ya da `"turkiye"`. |

Oyunda bütün seçenekler büyük harfle gösterilir; `answer` ve `alternatives` alanlarını normal yaz.

İyi bir Yalancı sorusu:

- **Gerçek, yalana benzer.** En iyi sorularda doğru cevap listenin en az inandırıcı görüneni olur ("ilk web kamerası bir kahve makinesini gözetliyordu").
- **Boşluk tek bir kısa şeydir:** bir nesne, bir hayvan, bir meslek, bir sayı. Uzun bir cümle parçası hem yazması zor hem de yalanların arasında sırıtır.
- **Hazır yalanlar gerçekle aynı türdendir.** Cevap bir hayvansa yalanlar da hayvan olsun, aynı uzunlukta ve aynı yazım biçiminde. Yoksa gerçek kendini ele verir.
- **Cevap cümlede geçmez** ve hazır yalanların hiçbiri gerçeğe bir harf uzaklıkta değildir (oyun onu "bu çok doğru" diye reddederdi). Denetim ikisine de bakar.
- **Doğruluğundan eminsin.** Şehir efsanesi olan "bilgileri" ekleme; gerçek açıldığında biri itiraz ederse oyunun tadı kaçar.

**`turkiye` kategorisi** Türkiye'den az bilinen gerçeklerdir: marka adlarının kökeni, semt adları, televizyon ve spor tarihi, Türkçeden başka dillere geçen sözcükler. Aynı sınır burada da geçerli: siyaset ve kimseyi kıracak konular yok. Bu soruların kaynakları [SOURCES_YALANCI_TURKIYE.md](SOURCES_YALANCI_TURKIYE.md) dosyasında.

## Meme Quiplash

Görseller `public/content/memes/` klasöründedir; `index.json` hangilerinin oyunda olduğunu söyler:

```json
{ "file": "kedi-klavye.svg", "alt": "Laptop klavyesinde uyuyan kedi ve arkasında kollarını açmış şaşkın sahibi" }
```

| Alan | Anlamı |
| --- | --- |
| `file` | Klasördeki dosyanın adı. Küçük harf, rakam ve tire; uzantı `svg`, `webp`, `png`, `jpg` ya da `jpeg`. |
| `alt` | Görselde ne olduğunu anlatan bir cümle (10 ile 120 karakter). Ekran okuyucu kullanan oyuncu altyazısını buna göre yazar. |

Yeni görsel eklemek: dosyayı klasöre koy, `index.json` listesine satırını ekle, `npm run content:check` çalıştır. Denetim, klasördeki her dosyanın listede olduğuna ve listedeki her dosyanın klasörde bulunduğuna bakar.

İyi bir meme görseli:

- **Yatay ve yaklaşık 4:3** (şimdikiler 800×600). Oyun görseli 800 piksel genişliğe getirir; çok dar ya da çok uzun görseller kenarlarından kırpılır.
- **Üstünde ve altında boşluk var.** Yazılar görselin üst ve alt şeridine, beyaz ve siyah çerçeveli olarak basılır; olay ortada geçsin.
- **Üstünde yazı yok.** Yazıyı oyuncular yazacak.
- **Bir durum anlatır, espriyi yapmaz.** "Kırmızı butona uzanan parmak ve gözlerini kapatan iki kişi" iyi bir şablondur: on farklı altyazı kaldırır.
- **Küçük.** SVG ya da 150 KB altı WebP/JPG. SVG'ler dışarıdan font, görsel ya da stil çağırmamalı ve `<text>` içermemeli (tuvale çizilirken görünmezler); denetim buna bakar.
- **Kullanma hakkın var.** Şimdiki 14 görsel bu repo için çizildi. İnternetten bulunan bir meme şablonunu, film karesini ya da stok fotoğrafı ekleme; kendi çizimini, kendi fotoğrafını ya da açıkça serbest lisanslı bir görseli ekle.

Masada oyuncuların kendi görselini yüklemesi ayrı bir şeydir (lobide "Oyuncular da görsel yüklesin"): o görseller repoya girmez, sadece o oyunda kullanılır.

## Denetim neye bakar

`npm run content:check` şunları dener (`src/content/*.test.ts`):

- Her sorunun alanları tam ve doğru tipte mi
- Pasaparola'da ilk cevap harf kuralına uyuyor mu, aynı cevap iki kez yazılmış mı, soru metni cevabı içeriyor mu
- Aynı soru ya da aynı harf ve cevap ikilisi tekrar ediyor mu
- Yalancı'da tek boşluk var mı, cevap cümlede geçiyor mu, hazır yalanlar birbirinden ve gerçekten farklı mı
- Meme görsellerinde liste ile klasör birbirini tutuyor mu, SVG'ler tuvale çizilebilir mi
- Alt sınırlar: Pasaparola en az 500 (her harften en az 5 `tech`, 5 başka kategori, 4 orta ya da zor; her kategoride en az 30), Tahmin Pokeri en az 250 (her kategoride 20, her zorlukta 40), Yalancı en az 100 soru, en az 10 meme görseli; her kategoride yeterince soru var mı (Tahmin Pokeri ve Yalancı'da kategori başına en az 20)

Dosya bozuksa (eksik virgül, kapanmamış tırnak) oyun başlamaz ve masa sahibi "içerik yüklenemedi" uyarısı görür; denetim bunu yayına çıkmadan yakalar.

## Yeni oyunların içeriği

Sıradaki oyunların dosyaları geldikçe bu sayfaya eklenecek: Vampir Köylü (rol metinleri), Çiz & Bil (`ciz-bil.json`, zorluk seviyeli kelimeler).
