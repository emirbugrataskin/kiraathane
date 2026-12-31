# Kararlar

Belirsiz kalan noktalarda verilen kararlar. Her satır: **ne** seçildi, kısaca **neden**.

## M0 — İskelet

- **TypeScript 6.0 (7 değil):** `typescript-eslint` henüz TS 7'yi desteklemiyor (`<6.1`). Lint desteği gelince yükseltilir.
- **Tailwind v4 + `@tailwindcss/vite`:** PostCSS/`tailwind.config.js` gerekmez; tema `src/index.css` içindeki `@theme` bloğunda.
- **Router `react-router` paketinden:** v7'den beri `react-router-dom` sadece yeniden dışa aktarım; `HashRouter` ana pakette.
- **`base` sabiti `app.config.ts`'te:** `vite.config.ts` oradan okur; uygulama kodu `import.meta.env.BASE_URL` kullanır. Repo adı değişirse tek satır.
- **Fontlar pakete gömülü (`@fontsource-variable/*`):** Kurumsal ağlarda Google Fonts engelli olabilir. (İlk sürümdeki tebeşir fontu Caveat, tasarım sistemi değişince kaldırıldı; bkz. Tasarım.)
- **Workflow action sürümleri (`checkout@v7` vb.):** Repo SHA-256 nesne biçiminde; `actions/checkout@v4` 64 haneli commit'i çekemeyip CI'ı düşürüyordu. SHA-256 desteği olan güncel ana sürümlere geçildi.
- **Ayrı `ci.yml`:** PR'larda lint + test + build koşar; soru/içerik PR'ları otomatik doğrulanır. Deploy sadece `main`'e push'ta.

## Tasarım

- **Palet ve font PLAN.md'den değil, taste-skill'den:** Kullanıcı kararı. Dağıtılan sistem: palet `forest-pale-lime` (koyu orman yeşili zemin, açık lime aksiyon rengi), yazı `Sora` (başlık) + `Figtree` (metin) + `Martian Mono` (sayılar), köşe `soft`, buton `block`, marka `wordmark`. PLAN.md'deki çay kırmızısı/krem palet ve tebeşir fontu kullanılmıyor. Ayrıntı: `DESIGN.md`.
- **Soytarı · Karagözsüz tema (2026-12-15):** Kullanıcı kararı. Keçe yeşili + lime sistemi yerine krem çay ocağı duvarı, sarı aksiyon, kalın mürekkep kenarlı sticker kartlar, Baloo 2 başlıklar; Pasaparola harfleri ve Yalancı cevapları okey taşı, tur sonunda tavla Düşeş/Mars anı, ana sayfada Bardak Bey maskotu. Diğer tasarım yönleri `docs/design/tasarim-secenekleri/` içinde saklı. Ayrıntı: `DESIGN.md`.
- **Renk paleti ve koyu tema ayarı (2026-12-15):** Kullanıcı kararı. Renkler "Soft Neşe" paletinden (https://claude.ai/artifact/WMLSQiAkvbWYVCuWz5GBGa): varsayılan aksan Şeftali Mercan, krem zemin ve mor mürekkep. Üst bardaki Ayarlar'dan her oyuncu dört aksandan birini (Şeftali, Limon, Nane, Lavanta) ve açık ya da koyu temayı seçer; seçim cihazda kalır, ilk açılışta cihazın temasını izler.
- **Kıraathane teması metinde ve küçük dokunuşlarda:** Terimler (Masa, Masa sahibi, Kara tahta, Kıraathane TV, Çaycııı!) PLAN.md'deki gibi. "Kara tahta" tebeşir fontu yerine aynı sistemle çizilen bir skor tablosu.
- **Emoji yerine elle çizilmiş SVG:** taste-skill kuralı (emoji ikon olmaz). "Çaycııı!" yağmuru ☕ emojisi yerine ince belli çay bardağı SVG'si yağdırır; anlam aynı.
- **Ekran başına tek odak kartı beyaz zeminde:** Oyun kartı / skor tablosu koyu masanın üstünde beyaz bir kart; her ekranda tek dolu (primary) buton.
- **taste-skill repoya kurulmadı:** ~70 MB; sadece referans olarak okundu ve kuralları `DESIGN.md`'ye işlendi. Açılış sayfası odaklı bölümleri (hero tarifleri, bölüm şablonları, gate betiği) bu uygulamaya uymadığı için uygulanmadı.
- **Impeccable repoda (`.claude/skills/impeccable`, `PRODUCT.md`):** Kanca ayarı `.claude/settings.local.json` kişisel olduğu için commit'lenmedi; yeni bir makinede kurulum betiği tekrar çalıştırılır.

## M1 — Çekirdek platform

- **Tüm oyun aksiyonları şifreli:** PLAN.md sadece host→oyuncu `private` mesajını şart koşuyor. Oyuncu→host yönünde de cevap/tahmin açık gitmesin diye oyun aksiyonları aynı ECDH anahtarıyla şifreleniyor; host şifresiz oyun aksiyonunu reddeder. Sadece "Çaycııı!" açık gider.
- **Sekme başına kimlik (Web Locks):** Kimlik `localStorage`'da; ama aynı tarayıcının sekmeleri bunu paylaştığı için çok sekmeli lokal test imkânsız olurdu. Her kimlik sekme ömrü boyunca bir Web Lock ile tutuluyor; kimliği dolu bulan ikinci sekme yeni bir oyuncu olur ve kendini `sessionStorage`'da hatırlar. Yenileme aynı koltuğa döner; kopyalanan sekme yeni oyuncudur.
- **Host = host kaydı olan sekme:** `kiraathane:host:<KOD>` kaydındaki `hostId` ile kimliği eşleşen sekme host motorunu çalıştırır. Host kayıtları 24 saat sonra temizlenir.
- **İstemci ilk gördüğü host'a kilitlenir:** Aynı kodla ikinci bir "host" çıkarsa yok sayılır. Oda kodu çakışması için sunucu tarafı kontrol yok (sunucu yok); 24⁴ ≈ 330 bin kod ve Presence'ta host görünürlüğü yeterli kabul edildi.
- **Oyun saati:** Host saati − toplam duraklama süresi. Süre sonları oyun saatinde saklanır; duraklatınca saat donar, state'e dokunmak gerekmez. İstemciler host saatine göre ofset tahmin eder (gördükleri en büyük `hostNow − localNow`).
- **Snapshot akışı:** Değişiklikte hemen, sonra en fazla 100 ms'de bir; ayrıca 5 sn'de bir kalp atışı. Özel görünümler sadece değişince gönderilir; herkese açık state'teki `privRevs` sayesinde özel mesajını kaçıran istemci kendini fark edip yeniden `hello` der.
- **`GameModule` eklentileri:** `parseAction`, `parseSettings` (ağdan/diskten gelen veriyi doğrulamak için zorunlu), isteğe bağlı `setOnline`, `addPlayer`, `skip`, `status`, `debug`; ekranlara `players` ve `clock` prop'ları. `tick(state, now, rng)` rng de alır. `init` içerik yükleyebilsin diye `Promise` dönebilir.
- **Oyuna katılanlar = başlangıçta bağlı olanlar:** Çay almaya gitmiş oyuncu oyuna dahil edilmez. Sonradan oturan, oyun `addPlayer` destekliyorsa katılır, yoksa izler.
- **Kopan oyuncu beklenmez:** Oyunlar bağlı oyuncu kümesini state'te tutar; "herkes cevapladı mı" sadece masadakilere bakar. Geri gelen kaldığı yerden devam eder.
- **"Oyunu bitir" skorları sayar:** Erken bitirilen oyunun o ana kadarki puanları Kara tahta'ya işlenir.
- **Renkleri host dağıtır:** 12 renklik paletten sırayla (kontrast sırasına dizili, mor yok); oyuncu renk seçmez.
- **Masadan kaldırılan geri oturamaz:** Kimliği `kicked` listesinde kalır (aynı masa için).
- **Aksiyon sırası zaman tabanlı:** `seq = max(seq+1, Date.now())`; sayfa yenilense de host eski aksiyon sanıp atmaz.
- **Ping debug oyunu duruyor:** `debug: true`; gerçek oyunlar varken sadece `npm run dev`'de lobide görünür. Yeni oyun yazacaklar için en küçük örnek.
- **Arka plan sekmesi:** Host zamanlayıcısı ve LocalTransport kalp atışı Web Worker'dan tetiklenir; tarayıcı arka plandaki sekmenin `setInterval`'ını kıssa da oyun akar.
- **Supabase istemcisi ayrı parça:** `SupabaseTransport` dinamik import; lokal modda ~220 kB hiç indirilmez.
- **Ses varsayılan kapalı:** Ofiste sürpriz olmasın; üst bardan açılır.
- **Masa en fazla 30 oyuncu, isim en fazla 20 karakter.** Aynı isim gelirse sonuna sayı eklenir ("Ali 2").

## M2 — Pasaparola ve Tahmin Pokeri

Ortak:

- **Ayarlar açılır liste:** Soru sayısı, süre ve kategori birkaç hazır seçenekten seçilir (serbest sayı girişi yok); host her değişikliği doğrulayıp sınırladığı için yazarken değerin zıplaması engellenir.
- **Kategori ayarı eklendi:** "Karışık / Yazılım ve teknoloji / Genel kültür". Yazılımcı olmayan ekipler de oynayabilsin diye (içerikteki `category` alanı PLAN.md'deki şemaya ektir).
- **Reveal süresi sabit:** Pasaparola 7 sn, Tahmin Pokeri 15 sn; masa sahibi "Turu atla" ile kısaltır, "Duraklat" ile uzatır.
- **Sonradan oturan oyuna girer:** İki oyun da `addPlayer` destekler; geç gelen o anki sorudan başlar.
- **İçerik doğrulaması test olarak:** `src/content/*.test.ts` JSON dosyalarını denetler (`npm run content:check`); CI'da da koşar, bozuk soru PR'ı kırmızı olur.

Pasaparola:

- **Harfler farklı ve A'dan Z'ye:** Bir oyunun soruları mümkün olduğunca farklı harflerden seçilir ve Türk alfabesi sırasıyla sorulur (TV'deki halka hissi). Soru sayısı en fazla 29.
- **Aynı yanlış iki kez ceza yemez;** bir soruda en fazla 10 yanlış cezalandırılır (−50 × 10), sonrası yok sayılır. Puan eksiye düşebilir.
- **Tek harf hatası "çok yakın":** Normalize edilmiş cevaba Levenshtein uzaklığı 1 olan tahmin (5+ harfli cevaplarda) ceza almaz, oyuncuya "yazımını kontrol et" denir. PLAN.md bunu Çiz & Bil için tarif ediyor; yazım hatası yüzünden −50 haksız olurdu.
- **Kimin bildiği soru sırasında görünür** (cevap değil): masadaki baskı oyunun parçası.
- **Alternatif cevaplar harf kuralına uymak zorunda değil:** `answers[0]` uymak zorunda (reveal'da o gösterilir); "Çekirdek" sorusunda "Kernel" de kabul edilir.

Tahmin Pokeri:

- **En uzak tahmin, fişi 2x/3x ise sıralama puanı almaz, yerine −200 × fiş alır.** PLAN.md'deki cümle "sıralama puanına ek olarak" diye de okunabilir; ama o zaman küçük masalarda (≤5 kişi) son sıra bile artıda kalır, 3x her zaman en iyi seçim olur ve fişin anlamı kalmaz. Bu yorumla blöf gerçekten risk taşır.
- **Ceza için en az iki tahmin ve gerçek bir "en uzak" gerekir:** Tek başına tahmin eden ya da herkesle aynı uzaklıkta olan cezalanmaz. En uzaklıkta eşitlik varsa hepsi cezalanır.
- **Eşit uzaklık sırayı paylaşır** (1, 1, 3…). 6. ve sonrası 0 puan.
- **Tahmin bir kez kilitlenir,** sonradan değiştirilemez; herkes kilitleyince süre beklenmez.
- **Sadece pozitif sayılar:** Log ölçek sıfır ve negatifte tanımsız; içerikte de `answer > 0` şartı var.
- **Sayı girişi Türkçe yazıma göre okunur:** `1.500` = bin beş yüz, `2,5` = iki buçuk; okunan değer girişin altında gösterilir.
- **Sayı doğrusu log ölçekli ve ±3 basamakla sınırlı:** Doğru cevabın 1000 katından uzak tahminler kenara sabitlenir, yoksa tek bir uç tahmin herkesi üst üste bindirirdi.
- **En az 2 oyuncu.** (Pasaparola tek kişiyle de açılır.)
- **Yıl, port ve durum kodu birimsiz ve binlik ayraçsız gösterilir** ("1971", "1.971 yıl" değil).

## M3 — Yalancı, Ekipten Kim?, Meme Quiplash

Ortak ve platform:

- **Ortak bileşenler `src/games/shared/` altında:** `WritePhase`, `VotePhase`, `RevealSequence` (PLAN.md'deki üçlü) ve yanlarında `Locked`, `DoneList`, `Faces`. Üç oyun da bunları kullanır; M5'teki Telefon için de hazır.
- **Reveal adımlarını host sayar:** Adım numarası durumun parçasıdır ve `tick` ile ilerler; böylece herkes ve TV aynı anda aynı adımı görür, sonradan bağlanan kaldığı yerden izler.
- **Host yenilemesinden sonra 3 saniye bekleme (`presenceGraceMs`):** Yenilenen host ilk anda masada yalnızca kendini görüyordu; oyunlar "bağlı olan herkes cevapladı" sanıp turu kapatıyordu. Süren bir oyuna dönen host artık bağlı oyuncu listesini 3 saniye sonra uygular. Tarayıcı testinde bulundu, `engine.test.ts` içinde testi var.
- **Lobide ayarlar iyimser güncellenir:** Art arda iki ayar değiştirilince ikincisi, host'tan henüz dönmemiş birincinin üstüne yazıyordu. Form artık kendi taslağını tutar.
- **Oyun sonu özeti (`Summary`):** `GameModule` arayüzüne isteğe bağlı bir bileşen eklendi; oyun bitince puan tablosunun altında (oyuncuda ve TV'de) gösterilir. Meme galerisi bunu kullanır.

Yalancı:

- **Adı "Yalancı":** Fibbage bir ürün adı; arayüzde Türkçe ad kullanıldı, dosya ve kimlik `fibbage` kaldı (PLAN.md'deki ad).
- **`alternatives` hazır yalanlardır:** Seçenek listesi en az dörde tamamlanır (az kişi, yazmayan ya da aynı yalanı yazan oyuncular). Hazır yalana gelen oy kimseye puan kazandırmaz.
- **Aynı yalanı yazanlar tek seçenek olur** ve o seçeneğe gelen her oy için hepsi ayrı ayrı +500 alır. Karşılaştırma büyük/küçük harf ve Türkçe karakter farkını yok sayar.
- **Gerçeğe çok benzeyen yalan reddedilir:** Normalize edilmiş hali aynıysa ya da 5+ harfli cevaplarda tek harf farklıysa "Bu çok doğru, başka bir şey yaz." (Pasaparola'daki "çok yakın" kuralıyla aynı ölçü.)
- **Bütün seçenekler büyük harfle gösterilir:** Yazım biçimi (büyük harf, nokta) kimin yazdığını ya da hangisinin gerçek olduğunu ele vermesin.
- **Kimse kendi yalanına oy veremez;** seçenek kendi ekranında kapalıdır.
- **Reveal'da yalnızca birini kandıran yalanlar gösterilir,** en az kandırandan en çoğa, sonra gerçek. Puanlar gerçek açılana kadar gizlidir (üst bardaki toplam da).
- **En az 2 oyuncu,** en fazla 16. İki kişiyle liste hazır yalanlarla dolar. Yalan en fazla 40 karakter.
- **İçeriğe `category` alanı eklendi** (diğer iki soru oyunuyla aynı ayar).

Ekipten Kim?:

- **Bilgi sahibi yalnızca yanlış tahminlerden puan alır** (+200); cevap vermeyenler sayılmaz. Yoksa kimsenin cevap vermediği tur en kârlısı olurdu.
- **Tahmin sırasında kimin cevapladığı gösterilmez, sadece sayı:** Bilgi sahibi tahmin etmediği için isim listesi onu ele verirdi.
- **Reveal iki adım:** Önce oyların dağılımı (isimsiz), sonra bilgi sahibi, kimin kimi seçtiği ve puanlar.
- **Deste en fazla 24 bilgi:** Kalabalık masada herkesten eşit sayıda alınır. Aynı kişinin iki bilgisi mümkün olduğunca art arda gelmez.
- **Bilgi 5 ile 140 karakter,** kişi başı 1–3 (varsayılan 2). En az 3 oyuncu.
- **Sonradan oturan tahminci olur;** bilgi yazmaz.
- **Bilgiler saklanmaz:** Sadece host'un tarayıcısındaki oyun durumunda yaşar, oyun bitince silinir.

Meme Quiplash:

- **Hazır görseller bu repo için çizilmiş 14 SVG sahne:** PLAN.md "20–30 lisans sorunu olmayan şablon" istiyor; bilinen meme şablonlarının çoğu film karesi ya da stok fotoğraf olduğu için kullanılmadı. Sayı 14'te kaldı; yenisi `docs/CONTENT.md`'deki tarifle eklenir.
- **Görsel yükleme lobide değil, oyunun başındaki isteğe bağlı "görsel toplama" aşamasında:** Lobi durumu oyunlardan bağımsız; yüklemeyi oyunun içine almak platformu sade tuttu. Ayar varsayılan olarak kapalıdır; açılınca kişi başı bir görsel, en fazla 75 saniye.
- **Yüklenen görseller önce oynanır,** tur sayısı yetmezse kalanı kullanılmaz; eksik turlar hazır görsellerle dolar.
- **Yalnızca iki tür adres kabul edilir:** bu sitenin Supabase projesindeki `memes` bucket'ının herkese açık adresi ya da (yerel modda) en fazla 140 KB'lik data URL. Oyuncu başka bir siteye işaret eden adres gönderemez.
- **Görseller tarayıcıda küçültülür:** Storage için en fazla 800 piksel ve ~120 KB, yerel mod için 640 piksel ve ~90 KB (WebP, olmazsa JPEG). 15 MB üstü dosya reddedilir.
- **Storage yüklemesi gerçek projeyle denenmedi:** Geliştirme ortamından Supabase'e erişim yok. Yerel moddaki yol (data URL) tarayıcı testinden geçti; Storage yolu için proje sahibinin `supabase/storage.sql` çalıştırıp bir kez denemesi gerekir.
- **Altyazı fontu Anton:** Klasik meme görünümü (beyaz, siyah çerçeveli, büyük harf) için tek istisna; arayüzde kullanılmaz, sadece tuvale çizilir. Türkçe karakterleri var.
- **"Aynı görsel" ve "farklı görsel" modu ayarda;** farklı modda TV yazma sırasında görsel göstermez.
- **Oy başına 100, turun birincisine +300;** birincilik eşitse hepsi bonusu alır, hiç oy çıkmadıysa bonus yok. Tek meme çıkan turda oylama atlanır.
- **Galeri turların birincileridir,** oyun sonunda oyuncuda ve TV'de görünür; "PNG indir" tuvali olduğu gibi indirir. Başka sitedeki (Storage) görseller `crossOrigin` ile yüklenir ki tuval dışa aktarılabilsin.
- **TV oylama ızgarası tek ekrana sığar:** Sütun sayısı meme sayısına göre seçilir ve yükseklik pencereye göre sınırlanır.

## M4 — Vampir Köylü

Roller ve denge:

- **Rol seti masaya göre büyür ("Otomatik"):** 5–6 kişi klasik (Vampir, Doktor, Gözcü, Köylüler). Avcı 7, Sarımsakçı 9, Soytarı 10, Uşak 11, Muhtar 13 kişiden itibaren eklenir. PLAN.md'deki rollere Sarımsakçı (ilk ısırıktan sağ çıkar), Uşak (vampirleri bilen köylü görünümlü yardımcı) ve Muhtar (oyu iki sayılır) eklendi; sahibi "kalabalıkken daha eğlenceli roller" istedi. "Sade" ayarı her masada klasik seti verir.
- **Vampir sayısı PLAN.md'deki gibi:** 5–7 kişi 1, 8–11 kişi 2, 12–16 kişi 3; 17–20 kişi için 4 eklendi. Ayardan elle 1–4 seçilebilir ama masanın üçte birini geçemez: 2 vampir en az 6, 3 vampir 9, 4 vampir 12 kişi ister (2026-12-31'e kadar 6 kişide 2 seçilse de 1 çıkıyordu). Simülasyonda 6 kişide 2 vampirle köy yalnızca %18–21 kazanıyor, bu yüzden otomatik ayar 6 kişide 1 vampirde kaldı. En fazla 20 oyuncu.
- **Denge gerçek gruplarla denenmedi:** Eşikler ve puanlar masa başı tahminidir. İlk oyunlardan sonra `roles.ts` içindeki `EXTRA_ROLES` ve `autoVampires` ile ayarlanır.
- **Uşak eşitlik sayımında vampirlerle sayılır,** Gözcü'ye "vampir değil" görünür, vampirler onu tanımaz ve fısıltıyı okuyamaz.
- **Soytarı asılırsa +1.000 alır ve oyun sürer;** kazanan taraf ayrıca belirlenir.
- **Avcı nasıl ölürse ölsün son kurşununu atar** (25 saniye, atmayabilir) ve atana kadar rolleri göremez.

Gece:

- **Herkesin gece bir işi var:** Rolü olmayanlar da "kimden şüpheleniyorsun" seçimi yapar (doğruysa +100). Böylece bütün ekranlar aynı görünür, kimin ekrana dokunduğundan rol anlaşılmaz.
- **Seçim kilitlenene kadar değiştirilebilir;** yaşayan ve bağlı herkes kilitleyince sabah olur. Süre dolarsa kilitlenmemiş seçimler de sayılır.
- **Vampirler birbirinin seçimini anında görür;** kurban çoğunlukla belirlenir, eşitlikte kura çekilir.
- **Vampir fısıltısı:** Yaşayan vampirler gece boyunca oyun ekranından yazışır (sahibinin isteği: "karar vermeleri için önemli"). Serbest metin (120 karakter) ve tek dokunuşluk hazır cümleler var; hazır cümleler, sesli görüşmede klavye sesiyle ele vermemek için. Kanal yalnızca gece açıktır: gündüz vampirler de herkes gibi sesli konuşur. Mesajlar diğer gizli veriler gibi kişiye şifrelenir; ölüler (hayalet gözü) okuyabilir. Tek vampir kaldıysa panel görünmez.
- **Gece süresi varsayılan 90 saniye** (fısıltıya zaman kalsın diye; herkes kilitleyince zaten erken biter).
- **Doktor kendini koruyabilir, aynı kişiyi üst üste iki gece koruyamaz.** Kurtardığı gece +200 alır ve bunu yalnızca kendisi öğrenir.
- **Gözcü'nün sonucu sabah gelir,** ilk kez vampir bulduğunda +200.
- **Tek vampirli masada Gözcü ilk gece uyur, vampir de gözetlendiğini hisseder** (2026-12-17). 6 kişilik gerçek oyunda Gözcü'nün kesin sonucu sesli masada fazla güçlü geldi: açıklayınca oyun ilk gün bitiyordu. Simülasyonda (`/mnt/project-files/vampir-simulasyon/`) 6 kişide köy %61–65 kazanıyordu, oyunların dörtte biri ilk gün bitiyordu. İki kuralla köy %50–55'e, Gözcü'nün tek başına bitirdiği oyunlar %22'den %10'a indi. İlk gece Gözcü'nün seçimi sezgi sayılır (doğruysa +100). Vampir, Gözcü'nün baktığı sabah "ensende bir bakış" görür, kim olduğunu bilmez; karşı iddiaya hazırlanır. 2+ vampirli masalarda köy zaten geride (8 kişide %40–48), orada Gözcü değişmedi. Kural oyun başındaki vampir sayısına bakar (elle seçilen sayı da dahil).
- **Sarımsak bir kez korur;** köy "kimse ölmedi" görür, sebebini yalnızca Sarımsakçı bilir.

Gündüz:

- **Tartışma sesli yapılır;** ekranda herkes şüphelendiğini işaretler ve bu işaretler herkese (TV'deki evlerin altında) görünür. İşaret oy değildir, değiştirilebilir.
- **Oylama gizli, sonuç tek tek açılır:** En çok oyu alan asılır; eşitlikte ya da "kimse asılmasın" öndeyse kimse asılmaz.
- **Muhtar'ın çift oyu gizlidir;** sonucu değiştirdiyse yalnızca bu söylenir.
- **Ölenin rolü varsayılan olarak açıklanır** (ayar kapatılabilir; o zaman roller oyun sonunda açılır).
- **Ölüler her şeyi görür** (roller, gece seçimleri, fısıltı) ve yaşayanlarla konuşmaz; kazanan tarafın puanını yine alır.

Ruhlar kıraathanesi ve gece uğraşları (24 Aralık 2026, sahibinin isteği ve onayladığı tasarım):

- **Ruhlar kıraathanesi:** Ölen, asılan ve vurulan herkes kendi sohbetine geçer (`haunt` eylemi, `seance` durumu). Gece gündüz açıktır, yalnızca ölülere şifreli gider; yaşayanlar ve TV görmez. Avcı son kurşununu atmadan giremez, çünkü içeride roller konuşulur. Kişi başı turda 30 satır, toplam son 60 satır tutulur. Sohbet faz süresine bakmaz: oylar her saniye açılırken gelen satır kaybolmasın.
- **Gece uğraşları:** Seçimini kilitleyen herkese aynı mini oyun açılır; her gece başka biri gelir (`choreOrder`, oyun başında karılır). Amaç gizlilik: köylü de ekrana dokunur, fal uğraşında klavye de kullanır. Herkes kilitleyince sabah olduğu için geceyi uzatmaz.
- **Uğraşın sonucu telefondan çıkmaz:** Puan yok, ses yok, host'a mesaj yok. Sabah "Dün gece ne yapıyordun?" kartında görünür. Oynamayana ortalama bir sonuç uydurulur ve kart farkı söylemez; sonuçlar kişiden kişiye değiştiği için karşılaştırarak vampir yakalanmaz.
- **Perde:** Vampir tek dokunuşla köylününkiyle birebir aynı ekrana geçer (kilitlemediyse bile "Seçimin kilitlendi" yazar), "Seçimime dön" düğmesine ya da aya dokununca döner. Düğme, seçimini kilitleyen herkesin uğraş ekranında var, yani rolü ele vermez; yalnızca ay varken küçük telefonda ay ekranın üstünde kalıyor ve vampir geri dönemiyordu. Yeni fısıltı gelirse ayın yanında bir yıldız yanar; gökyüzünde zaten 30 yıldız var.

Puan ve platform:

- **Puan:** Kazanan taraf +1.000 (ölü ya da diri), hayatta kalan +300, üstüne rol bonusları. Bonuslar PLAN.md'de yoktu; Kara tahta'da herkes aynı puanı almasın diye eklendi. Puanlar oyun bitene kadar gizlidir.
- **Sonradan oturan izler;** roller dağıtıldıktan sonra oyuna girilmez.
- **`GameModule`'e iki kanca eklendi:** `stop` (masa sahibi oyunu erken bitirince son durumu düzenler; burada kartları açar) ve `resultTitle` (oyun sonu başlığı: "köy kazandı").
- **Anlatıcı cümleleri host'un zarıyla seçilir,** böylece herkes ve TV aynı cümleyi görür.
- **Sahne mevcut renklerle çizildi:** Gece koyu zemin, gündüz kâğıt; ay, güneş, yarasa ve evler CSS ve SVG. Yeni renk ya da görsel dosyası yok; hareket azaltma tercihi bütün sahne animasyonlarını kapatır.
- **TV'de köy:** Her oyuncunun bir evi var; 12 kişiye kadar tek sıra, sonrası iki sıra.

İçerik ve diğer:

- **Yeni `turkiye` kategorisi** (Tahmin Pokeri ve Yalancı): sahibi soruları "Türkiye gündemine göre" artırmak istedi. Güncel siyaset ve kutuplaştırıcı konular bilerek dışarıda bırakıldı (PLAN.md: herkese uygun içerik); spor, teknoloji, şehirler, kültür ve güncel istatistikler var. 2025–2026 verileri geliştirme ortamından yalnızca arama özetleriyle doğrulanabildi; kaynak bağlantıları soruların yanında.
- **Tahmin Pokeri ceza yorumu** (M2'deki karar) sahibi tarafından onaylandı; ileride değişebilir.
- **Ping** deneme oyunu yalnızca geliştirme modunda (`npm run dev`) listelenir; yayındaki sitede görünmez.

## Pasaparola: tam alfabe (M4 sonrası)

Sahibi bir oyunda "Pencere" cevabının yanında C harfini görüp hata sandı (soru "içinde C geçer" türündendi) ve turun bütün harfleri kullanmasını istedi.

- **Varsayılan tur bütün alfabe:** A'dan Z'ye 29 harf, her harften bir soru (önceden rastgele 15 harfti). Ayarda 20, 15 ve 10 harflik kısa turlar duruyor; onlar da rastgele harfleri alfabe sırasıyla sorar.
- **"İçinde geçer" yalnızca zorunlu harflerde:** Bir harfin o harfle başlayan sorusu varsa hep o sorulur. Pratikte yalnızca Ğ "içinde geçer" olarak gelir. Dosyadaki diğer 27 `contains` sorusu, cevabının baş harfine `starts` olarak taşındı ("Pencere" artık P sorusu).
- **Kural sonuç ekranında da yazar** ("İçinde Ğ geçer") ve cevaptaki o harfin altı çizilir.
- **Kişisel harf halkası:** Her oyuncu kendi ekranında bütün harfleri görür; bildiği yeşil, yanlış yazdığı kırmızı, pas geçtiği ya da boş bıraktığı çay rengi olur (yarışmadaki yeşil, kırmızı, sarı). TV'deki halka kişisel sonuç göstermez.
- **Soru havuzu:** İlk hâlinde kategori başına harf başı 2–5 soru vardı ve arka arkaya oynayınca sorular tekrar ediyordu. Sahibinin isteğiyle 138 soru eklendi; her harfte kategori başına 6 soru var (toplam 349). Sorular özgün yazıldı: sahibinin önerdiği parolla.app'e geliştirme ortamından erişilemedi, başka bir oyunun soru metinlerini kopyalamak da doğru olmazdı.

## Supabase ve dokümantasyon

- **Kurulum betiği:** `npm run supabase:setup` URL ve publishable anahtarı sorar, denetler (gizli anahtarı reddeder), `.env.local` yazar ve iki istemciyi bir deneme kanalında konuşturur. `npm run supabase:check` aynı denemeyi mevcut ayarla yapar. İkisi de Node 22+ ister (yerleşik WebSocket).
- **Değişken adı `VITE_SUPABASE_ANON_KEY`:** PLAN.md'deki ad korundu; değer yeni tip `sb_publishable_…` anahtar da olabilir. `VITE_SUPABASE_PUBLISHABLE_KEY` de okunur.
- **Supabase bağlantısı otomatik testlerde yok:** Geliştirme ortamında Supabase hesabı ve ağ erişimi olmadığı için aktarım arayüzü LocalTransport ve bellek içi aktarımla test edildi. Gerçek projeyle bağlantının çalıştığını proje sahibi kendi hesabıyla doğruladı (13 Aralık 2026); her yeni kurulumda `supabase:check` aynı denemeyi yapar.
- **Storage SQL'i hazır ama uygulanmadı:** `supabase/storage.sql` yalnızca Meme Quiplash'te görsel yükleme açılınca gerekir. Anonlara yalnızca `insert` izni verir (listeleme, silme yok). 24 saatlik temizlik SQL ile değil Storage API ile yapılmalı; şimdilik elle.
- **Oda kanalları herkese açık (public) Realtime kanalı:** Hesap olmadığı için kanal yetkilendirmesi yok; gizlilik uçtan uca şifrelemeyle sağlanır, masaya giriş masa koduyla sınırlıdır.
- **README ekran görüntüleri üretim derlemesinden** (`docs/img/`), 2x çözünürlükte.

## Ödüller ve çay teması

- **Para birimi çay pulu:** Eski kıraathanelerdeki çay fişi/pulu. Oyun bitince 1. 10, 2. 6, 3. 4, diğer katılanlar 2 pul alır; tek kişilik oyunda sadece katılım. Yeni oyuncunun kesesinde 10 hoş geldin pulu olur ki ilk gün ikram edebilsin.
- **Turnuva = kara tahta:** Masa sahibi "Turnuvayı bitir" deyince kara tahtadaki ilk üçe kupa (Altın çay tabağı +25, Gümüş demlik +15, Bakır çay kaşığı +10 pul) gider ve kara tahta sıfırlanır. Eşitlikte üst sıra paylaşılır. En az iki oyuncu ve bir oyun gerekir.
- **İkram:** Çay 2, simit 3, üçgen peynir 4, lokum 5 pul. Gönderenin kesesinden düşer, alanın kesesinde "Sana ısmarlananlar"a eklenir ve masadaki herkesin (TV dahil) ekranına uçar. Oyuncu başına 2,5 sn'de bir; kendine ve masada olmayana ikram yok.
- **Kese tarayıcıda, defter host'ta:** Hesap yok (PRODUCT.md), bu yüzden kese oyuncunun `localStorage`'ında (`kiraathane:kese:<id>`). Host her ödül ve ikramı masanın herkese açık defterine (`ledger`, son 30 kayıt) yazar; her kese kendine düşeni `<masa>#<n>` anahtarıyla bir kez uygular. Bakiye kontrolü istemcide: hile yapılabilir, ama bu bir takım oyunu, banka değil.
- **İkram açık gider:** Çaycııı! gibi şifresiz; kimin kime ne ısmarladığı zaten herkesin ekranında.
- **Çay tabağı tasarımda:** Sahibinin istediği klasik kırmızı-altın tabak SVG olarak çizildi; logodaki bardağın altında, yükleme ekranında dönerek, Altın çay tabağı kupasında. Çizim renkleri tema token'ı değil, `:root` değişkeni; sadece çizimlerde kullanılır (DESIGN.md).
- **Çayın yanına üçgen peynir:** Sahibinin isteğiyle ikram listesinde folyolu üçgen peynir var.
- **İkram ekranı kapatmaz:** İlk sürümde her ikram 2,9 sn'lik tam ekran perdeydi ve art arda gelenler sıraya giriyordu; oyun testinde ekran "kilitlendi". Artık köşede küçük kartlar (en fazla 3, 3,6 sn) çıkıyor, birbirini beklemiyor, dokunmaları engellemiyor. Sana gelen ikramın kartı altın. Pul ve turnuva töreni eskisi gibi ortada.

## Oyun testi düzeltmeleri (19 Aralık 2026)

- **Masada isim değiştirme:** Lobide "Masada adın · Değiştir". Yeni ad tarayıcıda saklanır ve koltuğun anahtarıyla kanıtlanmış bir `hello` olarak host'a gider (PR #11'deki kural); başkası senin adını değiştiremez.
- **İsim Şehir DUR:** Biri DUR deyince telefondaki yazma formu baştan çiziliyordu (klavye kapanıyor, son harfler kayboluyordu). Form artık yerinde kalıyor, ek süre 5 sn'den 10 sn'ye çıktı, üstte sabit bir "DUR!" şeridi ne yapılacağını söyleyip süreyle eriyor, DUR'dan sonra her harf beklemeden gönderiliyor.
- **Sekmeden kaçma (Pasaparola, Tahmin Pokeri):** Soru açıkken sekmeden, uygulamadan ya da pencereden 1,5 sn'den uzun çıkan oyuncunun o sorusu yanar (Pasaparola'da pas sayılır ve halkasında kırmızı taş olur; Tahmin'de tahmini kabul edilmez) ve masada adının yanında 🚩 görünür. Kısa çıkışlar (bildirim) sayılmaz. Kontrol istemcide: değiştirilmiş bir istemci kaçabilir, amaç caydırmak.

## Oyun oylaması, geri sayım ve Bardak Bey (19 Aralık 2026)

- **Oyun oylaması, geri sayım, Bardak Bey anı:** Kullanıcı kararı. Masa açıkken herkes sıradaki oyuna oy verir, oylar herkese canlı görünür; son karar ve başlatma yöneticide (oy seçimi değiştirmez, yalnızca "Gözdeyi seç" kısayolu var). Her oyun 4 saniyelik 3-2-1 geri sayımla açılır (oyun bu sürede duraklatılmış tutulur). Tur sonundaki tavla Düşeş/Mars anı kaldırıldı ("tavla abes kaçıyor"); yerine kullanıcının seçtiği iki fikir: bildin = "Tavşan kanı!", bilemedin = Bardak Bey devrilir "Hay aksi!". Bardak Bey yeniden çizildi; üç görünümden kullanıcı "Bıyıklı"yı seçti ve "daha karikatürize, gerçek bir maskot, bıyığı büyük" istedi: pala bıyık, kırmızı burun, gür kaş, eldivenli kollar, yaldızlı kenar, 5 ifade.

## Salon ve karşılıklı masalar (24 Aralık 2026)

- **Ayrı kavram, aynı altyapı:** Dama, tavla gibi oyunlar parti lobisinde değil Salon'da oynanır. Masa yine host tarayıcısında yaşar; `HostState.masa` (sandalyeler, sohbet, sıra) olması onu karşılıklı masa yapar. İmza, şifreleme ve sıra numarası aynen geçerli.
- **Menü:** Sahibi "Menü B"yi seçti: ana sayfa olduğu gibi kalır, altına "Salonda şu an" şeridi gelir. Batak, pişti ve okey de listeye eklendi, bu yüzden masa iki değil iki ile dört sandalyeli tasarlandı.
- **İzleyici var:** Parti oyunlarındaki "gelen herkes oynar" kararı burada geçmez. En çok 10 izleyici; yan masanın kendi hazır lafları ve ikram var (kopya vermesinler).
- **Serbest yazı yok, yalnızca baloncuk:** Uygulama herkese açık olduğu için Salon masalarında kimse kendi cümlesini yazamaz. Ağdan yalnızca lafın kimliği geçer (`src/room/laflar.ts`); her tarayıcı listede bulmadığı satırı atar, yani değiştirilmiş bir host da yazı gösteremez. Laflar duruma göre gelir: rakip beklerken hoş beş, oyunda o oyunun lafları, el bitince rövanş. Oyuncu iki, izleyen dört saniyede bir konuşur. Vampir Köylü'nün vampir ve ruh sohbetleri serbest yazı kalır, çünkü oyunun parçasıdır ve yalnızca o masadakiler görür.
- **Hamleyi bitir düğmesi yok:** Son pul oynanınca sıra kendiliğinden geçer. Geri alma, son pul oynanana kadar vardır.
- **Masa sahibi de oyuncu:** Duraklatma, tur atlama, oyunu bitirme ve oyun sırasında rakibi kaldırma bu masada kapalı.
- **Kopan oyuncu:** Oyun saatiyle birlikte durur, sandalye 2 dakika tutulur, sonra el rakibe yazılır. Kendi kalkan da eli kaybeder.
- **Pul:** Kazanan 10, kaybeden 6, beraberlikte ikişer 6. Aynı rakiple günde ilk 5 oyun pul verir (kese sayar); yoksa iki kişi karşılıklı pes ederek pul basardı.
- **Salon ilanı:** Tek bir Presence kanalı. Yalnızca masalar ilan asar, bakanlar sadece dinler. Oturan ya da kalkan en çok 2 saniyede bir, küçük tahta en çok 20 saniyede bir güncellenir; arkada kalan sekme 1 dakika sonra kanaldan çıkar. İlanlar imzasızdır, o yüzden alan alan denetlenir ve masanın anahtar ipucunu taşır.
- **Tek bağlantı:** Masa ve Salon kanalı aynı Supabase istemcisini paylaşır (`net/supabaseClient.ts`), çünkü ücretsiz plan bağlantı sayar. Karşılıklı masada kalp atışı 5 yerine 15 saniyedir.
- **Dama kuralları:** Yemek zorunlu, en çok taş yiyen yol oynanır, yenen taş hemen kalkar, zincirde geriye dönülmez. Birer dama kalınca, aynı konum üçüncü kez gelince ya da 40 sessiz dama hamlesinde berabere.
- **Tavla kuralları:** Kahvede oynandığı gibi: büyük atan başlar ve iki zarı yeniden atar, kendi evinde kırdığı pulla aynı hamlede kaçılmaz, mars iki sayıdır, katlama küpü yoktur. Mars yolundayken pes etmek ya da kalkmak marstan kurtarmaz.
- **Hilesiz zar:** Oyunu bir oyuncunun tarayıcısı yönettiği için zarı ona bırakmadık. Her oyuncu 1000 halkalı bir özet zinciri kurar ve oyundan önce ucunu verir; her zarda iki taraf birer halka açar, zar ikisinden birlikte çıkar (`games/tavla/zar.ts`). Halka değiştirilemez, rakibinki önceden bilinmez, her oyuncunun ekranı her zarı denetler. Hesap eşzamanlı olmalı (oyun mantığı saf), bu yüzden `@noble/hashes` eklendi. Halka açmayan taraf oyunu durdurabilir ama zarı değiştiremez; süreli oyunda süre ona işler.
- **Tavla az mesaj harcar:** Hamle tek mesajda bütün olarak gider ve rakibin zarı için gereken halkayı da taşır. Rakip hamleyi pul pul canlandırılmış görür.
- **Satranç kuralları `chess.js`ten:** Küçük, bağımlılıksız ve BSD lisanslı. Konum FEN olarak durur. Üç tekrar ve elli hamle istek beklemeden berabere sayılır. Saat kişi başıdır (`MasaSpec.left` iki şeritte de gösterir); süresi bitenin rakibinde yalnız şah kaldıysa berabere.
- **Kilitli deste (sahibinin kararı):** Kapalı kâğıdı masa sahibinin tarayıcısına da emanet etmedik. Her tarayıcı desteyi sırayla karıp kilitler (`games/shared/kart/karma.ts`, ristretto255, `@noble/curves`); kâğıt dağıtmak, sahibi dışında herkesin o kâğıdın kilidini açmasıdır. Deste açıkta durur ama kimse kendininkinden başkasını okuyamaz, açılan her kâğıt da desteyle karşılaştırılır. Bedeli: el başına oyuncu sayısının iki katı kadar kısa karma turu ve oyuna başlanan tarayıcıdan devam etme zorunluluğu.
- **Pişti kuralları:** Yerde açılan vale alta gider. Alttaki kapalı üç kâğıt alınınca iki tarafa da gösterilir. Kâğıt çokluğu 3 puan, 26–26 kalırsa kimseye yazılmaz. Hedefi ikisi birden geçerse çok olan kazanır, eşitse bir el daha.
- **Batak kuralları:** İhaleli, dört kişi, tek tur söz, en az 5. Herkes pas derse ilk konuşan 4 el için oynar. Yerdeki türün büyüğü varsa atılır, tür yoksa koz çakılır, yerde koz varsa artık büyütmek gerekmez. İhaleyi tutturan ihale kadar alır, tutturamayan kaybeder; diğerleri el başına 1, hiç alamayan ihale kadar eksi. Tür saklama anında bilinemez (kâğıtlar kilitli); el bitince 52 kâğıt baştan oynatılıp denetlenir, saklayan ihaleyi öder.
- **Batakta süre:** Süresi bitenin tarayıcısı onun yerine en küçük uygun kâğıdı atar, ihalede pas geçer. Hiç ses vermeyen 8 saniye sonra oyundan düşer ve o anki puanla en öndeki kazanır.
- **Okey iki türlü (sahibinin kararı):** Düz ve 101 tek oyunun ayarıdır. Taşlar pişti ve bataktaki kilitli desteyle karılır, 106 taş. Yere inen her şey açıkta olduğu için her hamle anında denetlenir.
- **Düz okey kuralları:** 12-13-1 seri sayılır. Bitiren diğerlerine 2, okey atarak ya da çiftten 4, ikisi birden 8 kaybettirir. Göstergenin eşini ilk sırada gösteren herkese 1 kaybettirir. Taş biterse el puansız geçer.
- **101 kuralları:** Açmak 101 sayı ya da beş çift, katlama yok; 1 yalnız 2'den önce gelir. Yandan alınan taş o elde kullanılır ya da geri verilir. Yerdeki okey yerinde kalır, geri alınmaz. Atılan okey yandan alınamaz. Okey atmak ve işlek taş atmak 101 ceza (bitirirken değil). Bitiren −101, açamayan 202, açan elinde kalan (çift açan iki katı), elde kalan okey 101; okeyle, çiftten ve elden bitişin her biri ikiye katlar. Taş biterse biri açmışsa kalanlar sayılır, kimse açmamışsa yalnız cezalar yazılır.
- **Tavlada kalan yol yazmaz:** Sahibi "heyecanını öldürüyor" dedi. Çift zarda dört değil iki zar durur, her biri iki hamlede solar. Toplarken pula iki kere dokunmak yeter.

## Tombala (25 Aralık 2026)

- **Grup oyunu, Salon değil (sahibinin kararı):** Önce Salon'a kuruldu, sonra ekibin zaten toplandığı masaya taşındı: "Masa aç" ile açılan masada diğer grup oyunları gibi seçilir. En çok 20 kişi. Kopan beklenmez, geç gelen sonraki eli bekler.
- **Satışı kim kapatır:** Masayı açan. TV masasında ekranın kartı olmadığı için ilk oturan oyuncu kapatır; "Turu atla" da satışı kapatır, oyun sırasında ise sıradaki taşı hemen çektirir.
- **Laflar hazır:** "52 çekildi mi?" gibi laflar oyunun içindedir (`games/tombala/laflar.ts`), ağdan yalnızca kimlik ve sayı geçer. Yazı yok, kişi başı iki saniyede bir laf.
- **Tombala destesi sabit (sahibinin kararı):** 72 kart hep aynıdır ve hepsi birbirinden farklıdır (`games/tombala/deste.ts`). Her altı kart 1–90'ı birer kez taşır; iki kartın ortak sayısı en çok dörttür. Kişi sayısı ne olursa olsun herkes 72 karttan seçer, alınan kart başkasına kapanır. Kişi başı en çok 3 kart, çünkü telefona üçü sığar. Deste yeniden üretilmez.
- **Tombala kuralları:** Sayı kendiliğinden kapanmaz, oyuncu dokunur. Kapatılmayan sayı sayılmaz ama sonradan her an kapatılabilir. Ekranda yalnızca son üç taş durur, geçmiş yoktur; "çekildi mi?" diye masaya sorulur. Çekilmemiş sayıya dokunanın eli 3 saniye bağlanır, yoksa bütün kartı tarayan kazanırdı. Taşlar bitince unutulanlar için bir dakika kalır.
- **Tombalada pul:** Kart 2 puldur. Ortadaki pul çinko, ikinci çinko ve tombalaya yüzde 20, 30, 50 bölünür; aynı taşta yapanlar paylaşır. Ayrıca oyun ödülü yoktur. Kara tahtaya aynı oranla 200, 300 ve 500 puan yazılır. Kesesi boş olanın ilk kartı ikramdır. Oyun erken bitirilirse ortada kalan pul geri verilir.
- **Hilesiz torba:** Kart alan herkes gizli bir sayının özetini verir, sayılar satış kapandıktan sonra açılır ve taş sırası hepsinden birlikte çıkar (`games/tombala/torba.ts`). El bitince her tarayıcı sırayı denetler. Sırayı masa sahibinin tarayıcısı el sırasında bilir; önceden seçemez.
