# Kıraathane

Ekibinle çay molasında oynanan, sunucusuz çok oyunculu parti oyunları. Bir kişi masa açar, diğerleri dört harfli kodla oturur; hesap yok, kurulum yok.

![Ana sayfa](docs/img/home.png)

- **Sunucusuz:** GitHub Pages'te duran statik bir site. Oyunun hakemi, masayı açan kişinin tarayıcısı.
- **Hesapsız:** Adını yaz, otur. Kimliğin tarayıcında durur.
- **Ücretsiz:** Cihazlar arası bağlantı için Supabase'in ücretsiz planı yeter (sadece Realtime; tablo yok).
- **Ekibe özel:** Sorular repodaki JSON dosyalarında. Kendi sorularını bir PR ile eklersin.

## İçindekiler

- [Oyunlar](#oyunlar)
- [Hızlı başlangıç](#hızlı-başlangıç)
- [Tek bilgisayarda çok oyunculu deneme](#tek-bilgisayarda-çok-oyunculu-deneme)
- [Supabase'i bağlamak](#supabasei-bağlamak)
- [GitHub Pages'te yayınlamak](#github-pageste-yayınlamak)
- [Soru eklemek](#soru-eklemek)
- [Yeni oyun eklemek](#yeni-oyun-eklemek)
- [Nasıl çalışıyor](#nasıl-çalışıyor)
- [Güven modeli](#güven-modeli)
- [Komutlar](#komutlar)
- [Yol haritası](#yol-haritası)

## Oyunlar

| Oyun | Durum | Kişi | Nasıl oynanır |
| --- | --- | --- | --- |
| **Pasaparola** | Hazır | 1–30 | A'dan Z'ye bütün alfabe, her harften bir soru: "K ile başlar: mesaj kuyruğu sistemi". Herkes aynı soruyu görür; hızlı yazan çok puan alır, yanlış cevap 50 puan götürür. Herkesin kendi harf halkası bildikçe yeşile, bilemedikçe kırmızıya döner. |
| **Tahmin Pokeri** | Hazır | 2–30 | Sayısal bir soru. Herkes bir sayı yazar ve 1x, 2x ya da 3x güven fişi basar. En yakın kazanır, en uzak blöf yaptıysa kaybeder. |
| **Yalancı** (Fibbage) | Hazır | 2–16 | Boşluklu bir ilginç bilgi. Herkes boşluğa inandırıcı bir yalan yazar, sonra gerçeği yalanların arasından seçer. Gerçeği bulan 1.000, kandırdığı her kişi için yalancı 500 puan alır. |
| **Ekipten Kim?** | Hazır | 3–20 | Herkes kendisi hakkında az bilinen bilgiler yazar. Bilgiler tek tek gelir, kime ait olduğu tahmin edilir. Bilen 500, bilgi sahibi her yanlış tahmin için 200 puan alır. |
| **Kim Söyledi?** | Hazır | 3–20 | Retro ısınması, Ekipten Kim?'in sprint hali. Herkes sprint boyunca en çok söylediği cümleyi yazar; cümleler tek tek konuşma balonunda gelir, kimin ağzından çıktığı tahmin edilir. |
| **Meme Quiplash** | Hazır | 3–16 | Her tur bir görsel. Herkes üstüne ve altına yazı yazar, en iyi meme oylanır. Kimse kendine oy veremez; turların birincileri sonunda PNG olarak indirilir. |
| **Sprint Caps'i** | Hazır | 3–16 | Retro ısınması, Meme Quiplash'in sprint hali. Herkes aynı görsele sprintte yaşadığı bir olayı tek satır altyazı olarak yazar, en iyisi oylanır. Kazanan altyazıya "Retroya!" damgası basılır; tek tuşla kopyalanıp retro panosunun açıklamasına yapıştırılır. |
| **İsim Şehir** | Hazır | 1–20 | Çocukluğun kâğıt oyunu. Torbadan bir harf çıkar, herkes İsim, Şehir, Hayvan, Bitki ve Ünlü yazar; beşini dolduran "DUR!" der, diğerlerine 5 saniye kalır. Listedeki kelimeleri sistem kabul eder, olmayanları masa oylar. Tek doğru cevap 20, kendine özgü 10, ortak cevap 5 puan. |
| **Vampir Köylü** | Hazır | 5–20 | Gizli roller. Gece vampirler fısıldaşıp kurban seçer, gündüz köy tartışıp birini asar. Roller masadaki kişi sayısına göre çoğalır: 5 kişide sade, kalabalıkta Avcı, Soytarı, Muhtar… |
| **Tavla** (Salon) | Hazır | 2 | Karşılıklı masada tavla. Telefonda tahta dikey durur, zarların adı söylenir, kendi evinde vur-kaç yoktur, mars iki sayı yazar. Zarı iki oyuncunun tarayıcısı birlikte belirler, kimse tutamaz. |
| **Satranç** (Salon) | Hazır | 2 | Karşılıklı masada satranç: rok, geçerken alma, terfi seçimi ve bütün beraberlikler var. İstersen kişi başı 5 ya da 10 dakikalık saatle oynanır. |
| **Pişti** (Salon) | Hazır | 2 | Karşılıklı masada pişti: tek el, 51 ya da 101. Tek kâğıdı yakalayan 10, vale piştisi 20 puan. Desteyi iki tarayıcı birlikte karıp kilitler, elini masa sahibi bile göremez. |
| **Batak** (Salon) | Hazır | 4 | İhaleli batak, herkes kendine. En az 5'ten ihale, kozu alan seçer; büyütme ve çakma zorunlu, oynanamayan kâğıt solar. 4, 8 ya da 12 el. |
| **Okey** (Salon) | Hazır | 4 | Düz okey ya da 101. Istakada taşlar sürüklenir, seri ve çift dizme düğmeleri vardır. 101'de açma sayısı kendiliğinden hesaplanır, işlek taş ve okey atmak ceza yazar. |
| **Tombala** (Salon) | Hazır | 2–20 | Yılbaşı tombalası. Kartlar çay puluyla alınır (tanesi 2 pul, en çok 3), torbadan taşı sistem çeker, sayıyı kartında sen bulup üstünü yırtık kâğıtla kapatırsın. Çinko, ikinci çinko ve tombala ortadaki pulu paylaşır. |
| **Dama** (Salon) | Hazır | 2 | Türk daması, karşılıklı masada. Taşlar düz ve yana gider, yemek zorunlu, en çok taş yiyen yol oynanır. İzleyenler olur, hazır laflar ve ikram vardır, istersen çayına oynanır. |
| Telefon | Yolda (M5) | | Yaz, çiz, tarif et: cümle neye dönüşecek? |
| Çiz & Bil | Yolda (M5) | | Biri çizer, diğerleri canlı tahmin eder. |

| Pasaparola | Tahmin Pokeri |
| --- | --- |
| ![Pasaparola: soru ekranı](docs/img/pasaparola.png) | ![Tahmin Pokeri: sayı doğrusu](docs/img/tahmin-pokeri.png) |

| Yalancı | Meme Quiplash (TV) |
| --- | --- |
| ![Yalancı: gerçeği yalanların arasından seç](docs/img/yalanci.png) | ![Meme Quiplash: oylama, TV ekranı](docs/img/meme-quiplash-tv.png) |

| Vampir Köylü (vampirin gecesi) | Vampir Köylü (TV) |
| --- | --- |
| ![Vampir Köylü: vampirler fısıldaşıp kurban seçiyor](docs/img/vampir-koylu.png) | ![Vampir Köylü: köy meydanı, TV ekranı](docs/img/vampir-koylu-tv.png) |

### Salon: karşılıklı oyunlar

Parti oyunlarından ayrı bir köşe. `#/salon` o an açık olan karşılıklı masaları gösterir; boş sandalyeye oturulur, dolu masa yan masadan izlenir. **Masa kur** ile oyun, hamle süresi, "çayına" (kaybeden kazanana 2 pulluk çay ısmarlar) ve masayı kimin göreceği seçilir. Bütün sandalyeler dolunca oyun kendiliğinden başlar, bitince herkes isterse rövanş oynanır. İzleyen en çok 10 kişidir. Masada serbest yazı yoktur: oynayan da izleyen de hazır laf baloncuklarıyla konuşur. Bağlantısı kopanın sandalyesi iki dakika tutulur; oyun sırasında kalkan o eli kaybeder. Masa, kuranın sekmesi açık kaldığı sürece yaşar. Oyunlar: tavla, satranç, dama, pişti, batak, okey ve tombala. Tombala masasında sandalye sayısı yoktur: en çok 20 kişi oturur, masa sahibi satışı kapatınca başlar, geç gelen sonraki eli bekler.

### Vampir Köylü'de roller

Roller oyuncunun kendi ekranına şifreli gelir; kimse başkasının rolünü, TV dahil hiçbir yerde göremez. "Otomatik" ayarda masa büyüdükçe yeni roller eklenir:

| Masa | Vampir | Eklenen rol | Ne yapar |
| --- | --- | --- | --- |
| 5–6 | 1 | Doktor, Gözcü, Köylüler | Doktor her gece birini korur (aynı kişiyi üst üste koruyamaz). Gözcü her gece birinin vampir olup olmadığını öğrenir; tek vampirli masada ilk gece uyur ve baktığı vampir bunu hisseder. |
| 7+ | 1 | Avcı | Ölürken son kurşunuyla birini yanında götürür. |
| 8+ | 2 | | Vampirler gece birbirinin seçimini görür ve **fısıltı** kanalından yazışır. |
| 9+ | 2 | Sarımsakçı | İlk ısırıktan sağ çıkar. |
| 10+ | 2 | Soytarı | Tek başına oynar: asılmayı başarırsa kazanır. |
| 11+ | 2 | Uşak | Köylü görünür, vampirleri tanır ve onlarla kazanır. |
| 12+ | 3 | | |
| 13+ | 3 | Muhtar | Oyu gizlice iki sayılır. |
| 17–20 | 4 | | |

Bir tur şöyle geçer: **gece** herkes kendi ekranında bir seçim yapar (rolü olmayanlar da şüphelendiği kişiyi seçer, böylece kimin ne yaptığı ekrana dokunmasından anlaşılmaz). **Sabah** anlatıcı kimin öldüğünü söyler. **Gündüz** tartışma sesli yapılır; herkes şüphelendiğini ekranda işaretler, işaretler TV'deki evlerin altında görünür. Sonra **gizli oylama** yapılır ve oylar tek tek açılır. Gece seçimini kilitleyen herkesin önüne o gecenin **uğraşı** gelir (koyun say, cezve nöbeti, ıstakayı diz, kendi falına bak, ikramları eşle); böylece bütün ekranlar meşgul görünür ve sabah herkesin "dün gece ne yapıyordun?" sorusuna bir cevabı olur. Vampirler **Perdeyi çek** ile fısıltıyı saklayıp aynı uğraşı gösterebilir, aya dokununca geri döner. Ölenler **ruhlar kıraathanesine** geçer: kendi aralarında yazışır, "hayalet gözü" sekmesinde bütün rolleri, gece seçimlerini ve vampirlerin fısıltısını izler. Lobideki "Roller" ayarını "Sade" yaparsan her masada klasik set oynanır.

**Kıraathane TV:** Masanın `…/tv` adresi, Zoom'da ekran paylaşmak için yapılmış salt okunur sahne ekranıdır. Sadece herkese açık bilgiyi alır; kimsenin cevabı ya da rolü orada görünmez.

![Kıraathane TV](docs/img/tv-tahmin-pokeri.png)

## Hızlı başlangıç

Node.js 22 ya da üstü gerekir.

```bash
npm install
```

```bash
npm run dev
```

Tarayıcıda `http://localhost:5173/kiraathane/` adresini aç. Supabase ayarı yoksa uygulama **yerel modda** çalışır: masalar aynı tarayıcının sekmeleri arasında bağlanır. Geliştirmek ve denemek için hesap açmaya gerek yok.

## Tek bilgisayarda çok oyunculu deneme

Yerel modda her sekme ayrı bir oyuncudur. Dört kişilik bir masayı tek başına şöyle kurarsın:

1. `npm run dev` çalışırken `http://localhost:5173/kiraathane/` adresini aç, adını yaz, **Masa aç**'a bas. Bu sekme masa sahibi.
2. **Bağlantıyı kopyala**'ya bas. Aynı tarayıcı penceresinde yeni bir sekme aç, bağlantıyı yapıştır, başka bir ad yaz. İkinci oyuncu oturdu.
3. İstediğin kadar sekme için tekrarla. (Ana sayfadan dört harfli masa kodunu yazarak da oturabilirsin.)
4. **Kıraathane TV'yi aç**'a bas: sahne ekranı ayrı bir sekmede açılır.
5. Masa sahibi sekmesinde oyunu seç ve başlat. Sekmeler arasında gezerek her oyuncu adına cevap ver.

Denemeye değer durumlar:

| Ne yap | Ne olmalı |
| --- | --- |
| Oyun sırasında masa sahibi sekmesini yenile | Oyun kaldığı yerden sürer; diğerleri kısa süre "Masa sahibi bekleniyor…" görür. |
| Bir oyuncu sekmesini yenile | Aynı koltuğa, aynı puanla döner. |
| Bir oyuncu sekmesini kapat | Listede "çay almaya gitti…" olur; oyun onu beklemez. |
| Oyun sürerken yeni bir sekmeyle otur | Yeni oyuncu o anki sorudan oyuna girer. |
| Masa sahibi **Duraklat**'a bassın | Süre herkes için durur, **Devam et** ile sürer. |
| **Çaycııı!**'ya bas | Herkesin ekranına çay bardağı yağar (oyuncu başına 10 saniyede bir). |
| Vampir Köylü'yü en az beş sekmeyle başlat (vampir fısıltısı için sekiz) | Her sekme kendi rol kartını görür. Vampir sekmelerinde gece "Vampir fısıltısı" paneli açılır; diğer sekmelerde ve TV'de bu yazışmadan iz yoktur. |
| Vampir Köylü'de biri ölünce o sekmeden **Masaya otur**'a bas ve yaz | Mesajı yalnızca ölenlerin sekmelerinde görünür. |

Bilmen gerekenler:

- **Sekmeler aynı pencere profilinde olmalı.** Gizli pencere ya da başka bir tarayıcı ayrı bir dünyadır; yerel modda o masayı göremez. Cihazlar arası oyun için [Supabase'i bağla](#supabasei-bağlamak).
- **Kimlik sekmeye bağlıdır.** İlk sekme tarayıcının kalıcı kimliğini alır; sonraki her sekme yeni bir oyuncu olur ve yenilense de kendi koltuğunda kalır.
- Geliştirme modunda sol altta bir **mesaj sayacı** görünür (saniyede giden mesaj, en büyük mesaj boyu) ve lobide **Ping** adlı deneme oyunu listelenir. Yayındaki sitede ikisi de yoktur.
- Sorun mu var? Ana sayfanın en altındaki **Bağlantıyı dene** iki bağlantı açıp aralarında bir mesaj gönderir ve sonucu söyler.

## Supabase'i bağlamak

Farklı bilgisayarlardan aynı masaya oturmak için gerekir. Sadece **Realtime** (Broadcast ve Presence) kullanılır: veritabanı tablosu, şema ya da giriş ayarı yoktur. Beş dakika sürer.

**1. Proje aç.** [supabase.com](https://supabase.com) üzerinden ücretsiz bir proje oluştur. Bölge olarak sana yakın olanı seç (Türkiye için Frankfurt). Veritabanı parolasını bir yere kaydet; bu uygulama onu kullanmaz.

**2. Kurulum betiğini çalıştır.**

```bash
npm run supabase:setup
```

Betik iki değer sorar:

| Değer | Panelde nerede | Neye benzer |
| --- | --- | --- |
| Proje URL'si | Project Settings → Data API → Project URL | `https://abcdefghijkl.supabase.co` |
| Publishable anahtar | Project Settings → API Keys → Publishable key | `sb_publishable_…` (eski projelerde `anon`: `eyJ…`) |

Panelin üstündeki **Connect** düğmesi de aynı iki değeri gösterir. Betik değerleri denetler, `.env.local` dosyasına yazar ve iki istemciyi bir deneme kanalında konuşturarak bağlantıyı kanıtlar. Soru sorulmadan çalıştırmak için:

```bash
npm run supabase:setup -- --url https://abcdefghijkl.supabase.co --key sb_publishable_xxx
```

**3. Geliştirme sunucusunu yeniden başlat.** Ana sayfanın altında "Çoklu cihaz açık" yazmalı. İstediğin zaman tekrar denemek için:

```bash
npm run supabase:check
```

**4. Yayındaki site için** aynı iki değeri GitHub'a da ver: [GitHub Pages'te yayınlamak](#github-pageste-yayınlamak).

> **Anahtar güvenliği.** Publishable (ya da `anon`) anahtar tarayıcıya gömülmek için vardır; herkese açık olması sorun değildir. `secret` ya da `service_role` anahtarını **hiçbir zaman** `.env` dosyasına, GitHub değişkenlerine ya da bu repoya koyma. Betik ve uygulama gizli anahtarı tanır ve reddeder.

> **Takılırsan.** `npm run supabase:check` kırmızı verirse çıktıyı bir issue'ya yapıştır; anahtar çıktıda maskeli görünür, paylaşması güvenlidir.

Sık karşılaşılanlar:

| Belirti | Olası neden |
| --- | --- |
| "Projeye ulaşılamadı" | URL yanlış ya da proje duraklatılmış. Ücretsiz projeler bir hafta kullanılmayınca durur; panelden **Restore project** de. |
| "Proje anahtarı kabul etmedi" | Anahtar başka bir projeye ait ya da eksik kopyalanmış. |
| Kanala bağlanılamıyor, zaman aşımı | Kurumsal ağ ya da proxy WebSocket (`wss://`) bağlantısını kesiyor. Başka bir ağdan dene. |
| Bağlanıyor ama mesaj gitmiyor | Panel → Realtime → Settings altında **Allow public access** kapalı olabilir. |
| Sitede hâlâ "Supabase ayarlanmamış" yazıyor | Değişkenler derleme sırasında gömülür: `npm run dev`'i yeniden başlat ya da siteyi yeniden yayınla. |

**Ücretsiz plan yeter mi?** Evet. Uygulama masa başına saniyede en fazla 10 durum mesajı gönderir. Yazıldığı tarihte ücretsiz planın sınırı 200 eşzamanlı bağlantı ve saniyede 100 mesajdı; güncel değerler için Supabase'in fiyat sayfasına bak.

**Storage (sadece kendi görselini yüklemek için).** Meme Quiplash hazır görsellerle Storage olmadan oynanır. Lobideki "Oyuncular da görsel yüklesin" ayarını açacaksan `memes` adlı bucket gerekir. Hazır SQL: [`supabase/storage.sql`](supabase/storage.sql). Panel → SQL Editor'e yapıştırıp çalıştırman yeter: bir public bucket açar (dosya başına 300 KB, sadece görsel) ve hesapsız kullanıcılara yalnızca uygulamanın ürettiği adlarla, saatte en çok 300 ve günde en çok 2000 görsel yükleme izni verir. Dosyanın eski sürümünü çalıştırdıysan yenisini bir kez daha çalıştır; `drawings` bucket'ının yükleme izni de kapanır (Telefon ve Çiz & Bil gelince açılacak). Görseller yüklenmeden önce tarayıcıda küçültülür (en fazla 800 piksel, yaklaşık 120 KB). SQL çalıştırılmadıysa yükleyen oyuncu "Görsel yüklenemedi" uyarısını görür, oyun hazır görsellerle devam eder. Eski dosyaları temizleme notu dosyanın sonunda.

## GitHub Pages'te yayınlamak

1. **Pages kaynağı:** Repo → Settings → Pages → Build and deployment → Source: **GitHub Actions**.
2. **Supabase değerleri:** Repo → Settings → Secrets and variables → Actions → **Variables** sekmesi → New repository variable. İki değişken ekle: `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY`. (Secrets sekmesine eklersen de çalışır; değerler zaten herkese açıktır.) GitHub CLI ile:

   ```bash
   gh variable set VITE_SUPABASE_URL --body "https://abcdefghijkl.supabase.co"
   ```

   ```bash
   gh variable set VITE_SUPABASE_ANON_KEY --body "sb_publishable_xxx"
   ```

3. **Yayınla:** `main` dalına her push'ta [`deploy.yml`](.github/workflows/deploy.yml) lint, test ve build çalıştırıp siteyi yayınlar. Elle tetiklemek için Actions → Deploy to GitHub Pages → Run workflow.

Site `https://<kullanıcı>.github.io/kiraathane/` adresinde açılır. Değişkenler yoksa derleme yine başarılı olur; site yerel moda düşer ve ana sayfada "Çoklu cihaz için Supabase ayarlanmamış" uyarısını gösterir.

Repo adını değiştirirsen [`app.config.ts`](app.config.ts) içindeki `REPO_NAME` sabitini de değiştir; adres yolu tek o satırdan gelir.

**Başka bir sitenin içinde yayınlamak.** Derleme başka bir sitenin alt yoluna konacaksa (örneğin bir araç kataloğunun eklentisi olarak) göreli taban yoluyla derle: `npm run build -- --base ./`. `./` ile çıkan dosyalar hangi yola konursa orada çalışır; davet bağlantıları da sayfanın o anki adresinden üretilir.

## Soru eklemek

Sorular ve meme görselleri `public/content/` altındadır. Kod yazmadan, sadece bu dosyalara satır ekleyerek katkı verilir. Ayrıntılı kılavuz ve iyi soru yazma ipuçları: [docs/CONTENT.md](docs/CONTENT.md).

**Pasaparola** (`public/content/pasaparola.json`):

```json
{ "letter": "K", "mode": "starts", "category": "tech", "question": "LinkedIn'de doğan, dağıtık mesaj kuyruğu ve akış platformu", "answers": ["Kafka", "Apache Kafka"] }
```

**Tahmin Pokeri** (`public/content/tahmin-pokeri.json`):

```json
{ "question": "Türkiye'nin en uzun nehri olan Kızılırmak'ın uzunluğu kaç km'dir?", "answer": 1355, "unit": "km", "source": "Wikipedia — Kızılırmak — https://tr.wikipedia.org/wiki/Kızılırmak", "category": "general" }
```

**Yalancı** (`public/content/fibbage.json`): `___` boşluktur, `alternatives` masada az yalan çıkarsa listeyi dolduran hazır yalanlardır.

```json
{ "prompt": "Python dilinin adının kaynağı bir yılan değil, Guido van Rossum'un hayranı olduğu bir ___ idi.", "answer": "komedi grubu", "alternatives": ["rock grubu", "futbol takımı", "çizgi roman", "masa oyunu"], "category": "tech" }
```

**Meme Quiplash** (`public/content/memes/`): görseli klasöre koy, `index.json` içine bir satır ekle.

```json
{ "file": "kedi-klavye.svg", "alt": "Laptop klavyesinde uyuyan kedi ve arkasında kollarını açmış şaşkın sahibi" }
```

**Ekipten Kim?** için dosya yoktur; bilgileri oyuncular masada yazar.

Tahmin Pokeri ve Yalancı'da `category` üç değerden biridir: `"tech"`, `"general"` ya da `"turkiye"` (Türkiye'den güncel rakamlar ve az bilinen bilgiler; lobide "Türkiye" olarak seçilir). Pasaparola'da `tech` ve `general` vardır.

Ekledikten sonra dosyayı denetle:

```bash
npm run content:check
```

Hatalı bir soru varsa çıktı hangi soru olduğunu ve neyin yanlış olduğunu Türkçe söyler ("ilk cevap "Redis" K harfiyle başlamıyor"). Aynı denetim her PR'da otomatik çalışır.

Kod bilmeyen ekip arkadaşların için: repoda **Issues → New issue → Soru önerisi** formu var; soruyu oradan yazarlar, biri dosyaya ekler.

## Yeni oyun eklemek

Bir oyun, `src/games/<id>/` altında bir klasör ve [`src/games/registry.ts`](src/games/registry.ts) içinde bir satırdır. Bağlantı, şifreleme, süre, puan tablosu, duraklatma, kopan oyuncu gibi her şeyi platform halleder; oyun sadece kuralını ve ekranını yazar.

```
src/games/benim-oyunum/
  logic.ts        saf fonksiyonlar: init, reduce, tick, publicView, privateView
  logic.test.ts   tam akış, puanlama, süre dolması, oyuncunun kopması
  screens.tsx     oyuncu ekranı, sahne (TV) ekranı, ayar formu
  index.tsx       defineGame({ ... })
```

Adım adım anlatım, kurallar ve kopyalanacak en küçük örnek (Ping): [docs/ADDING_A_GAME.md](docs/ADDING_A_GAME.md). İçeriği JSON'dan gelen bir oyun için Pasaparola'ya, puanlama ağırlıklı bir oyun için Tahmin Pokeri'ne, "yaz, oyla, göster" akışlı bir oyun için Yalancı'ya bak; gizli rolleri, kişiye özel görünümü ve kendi sahnesi olan bir oyun için Vampir Köylü'ye bak; o akışın hazır parçaları `src/games/shared/` altındadır.

## Nasıl çalışıyor

```mermaid
flowchart LR
  subgraph Host["Masa sahibinin tarayıcısı"]
    Engine["HostEngine<br/>oyunun tek doğrusu"]
    Store[("localStorage<br/>yenilemeye dayanır")]
    Engine <--> Store
  end
  subgraph Kanal["Kanal: room:KODU"]
    RT["Supabase Realtime<br/>(yerel modda BroadcastChannel)"]
  end
  P1["Oyuncu"] -- "şifreli aksiyon" --> RT
  P2["Oyuncu"] -- "şifreli aksiyon" --> RT
  RT --> Engine
  Engine -- "herkese açık durum" --> RT
  Engine -- "kişiye özel, şifreli" --> RT
  RT --> P1
  RT --> P2
  RT -- "sadece açık durum" --> TV["Kıraathane TV"]
```

- **Masa sahibi hakemdir.** Oyunun durumu onun tarayıcısındadır. Oyuncular aksiyon gönderir; host aksiyonu doğrular, oyunun `reduce` fonksiyonundan geçirir ve yeni durumu yayınlar. Sunucu yok, veritabanı yok.
- **İki görünüm.** Herkese açık durum (`publicView`) düz gider. Kişiye özel durum (`privateView`: senin tahminin, ileride rolün) her oyuncuya ayrı ayrı, ECDH P-256 ile türetilen AES-GCM anahtarıyla şifrelenir. Oyuncunun gönderdiği cevaplar da aynı anahtarla şifrelidir; kanalı dinleyen biri kimin ne yazdığını göremez.
- **Yenilemeye dayanıklı.** Host durumu her değişiklikte `localStorage`'a yazar; sayfa yenilenince kaldığı yerden sürer. Host sekmesini kapatırsa oyun durur ve diğerleri "Masa sahibi bekleniyor…" görür; aynı tarayıcıdan geri gelince devam eder.
- **Oyun saati.** Süreler host'un saatine göredir ve duraklatmada donar. İstemciler kendi saat farklarını kendileri hesaplar.
- **Mesaj bütçesi.** Durum mesajı en fazla 100 ms'de bir, yani saniyede 10 kez gider; kişiye özel mesajlar sadece değişince. Kopan mesajlar 5 saniyelik kalp atışıyla kendini onarır.
- **Aktarım değiştirilebilir.** `Transport` arayüzünün iki uygulaması var: `SupabaseTransport` ve `LocalTransport`. Ortam değişkenleri yoksa ikincisi kendiliğinden seçilir.

```
src/
  app/     sayfalar (ana sayfa, masa, TV), lobi, oyun kabuğu
  net/     Transport, protokol, şifreleme, Supabase ve yerel aktarım
  room/    HostEngine, ClientSession, kimlik, host kaydı
  games/   GameModule arayüzü, registry, oyun klasörleri
  ui/      ortak bileşenler (sayaç, skor tablosu, avatar)
  lib/     rng, Türkçe metin normalizasyonu, levenshtein
  content/ içerik dosyalarını denetleyen testler
public/content/   sorular (JSON)
scripts/          Supabase kurulum ve deneme betikleri
supabase/         Storage SQL'i
docs/             kılavuzlar ve kararlar
```

Verilen kararlar ve nedenleri: [docs/DECISIONS.md](docs/DECISIONS.md). Tasarım sistemi: [DESIGN.md](DESIGN.md). Projenin tam planı: [PLAN.md](PLAN.md).

## Güven modeli

Bu bir ekip içi eğlence aracıdır, turnuva sistemi değil. Açıkça:

- **Masa sahibinin tarayıcısı her şeyi bilir** (cevaplar, ileride roller). Arayüz bunları host'a göstermez, ama geliştirici araçlarını açan bir host görebilir. Masa sahibini güvendiğin biri yap.
- **Oyuncular birbirinin gizli bilgisini göremez:** kişiye özel her şey uçtan uca şifrelidir.
- **Kimse başkasının yerine geçemez.** Kanal herkese açık olduğu için mesajdaki "gönderen" alanı tek başına bir şey kanıtlamaz. Bu yüzden: masa sahibinin her anlık görüntüsü masaya özel bir ECDSA anahtarıyla imzalıdır ve oyuncu ilk gördüğü masa sahibinin anahtarını sabitler; sahte "masa durumu" yayınları yok sayılır. Oyuncunun her aksiyonu (çay ve ikram dahil) kendi anahtarıyla şifrelidir ve sıra numarası şifrenin içindedir, yani başkasının adına ya da eski bir mesajı tekrar göndererek aksiyon yapılamaz. Bir koltuk ilk oturan anahtara aittir: aynı oyuncu kimliğiyle başka anahtar gelirse reddedilir, ad değişikliği de anahtarın kanıtını ister.
- **Masa sahibi komutları** (oyun başlatma, duraklatma, oyuncu kaldırma, turnuvayı kapatma) ağdan hiç gelmez; yalnızca masa sahibinin kendi sekmesinde çalışır.
- **Masa kodunu bilen herkes oturabilir.** Kod dört harflidir; masa sahibi istemediği birini **Masadan kaldır** ile çıkarır, o kişi aynı masaya geri oturamaz.
- **Kalıcı veri yoktur.** Puanlar ve oyun durumu masa sahibinin tarayıcısında durur ve 24 saat sonra silinir. Supabase'e hiçbir şey kaydedilmez; mesajlar sadece o an bağlı olanlara iletilir.

## Komutlar

| Komut | Ne yapar |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu (`http://localhost:5173/kiraathane/`) |
| `npm run check` | Lint, test ve build: PR açmadan önce çalıştır |
| `npm test` | Tüm testler (Vitest) |
| `npm run test:watch` | Testleri izleme modunda çalıştırır |
| `npm run content:check` | Sadece soru dosyalarını denetler |
| `npm run lint` | ESLint |
| `npm run build` | Tip denetimi ve üretim derlemesi (`dist/`) |
| `npm run preview` | Üretim derlemesini yerelde sunar |
| `npm run supabase:setup` | Supabase değerlerini sorar, `.env.local` yazar, bağlantıyı dener |
| `npm run supabase:check` | Ayarlı Supabase bağlantısını dener |

## Yol haritası

- [x] **M0** İskelet: Vite, React, TypeScript, Tailwind, router, test, deploy
- [x] **M1** Çekirdek: aktarım, protokol, şifreleme, host motoru, kimlik, lobi, Kara tahta, Kıraathane TV
- [x] **M2** Pasaparola ve Tahmin Pokeri
- [x] **M3** Yalancı, Ekipten Kim?, Meme Quiplash (ortak "yaz, oyla, göster" bileşenleri, görsel yükleme)
- [x] **M4** Vampir Köylü (şifreli roller, masaya göre büyüyen rol seti, vampir fısıltısı, gece ve gündüz sahnesi)
- [ ] **M5** Telefon ve Çiz & Bil (ortak çizim tuvali)
- [ ] **M6** Cila: animasyon, boş ve hata durumları, erişilebilirlik, içerik gözden geçirme

## Lisans

[Apache 2.0](LICENSE)
