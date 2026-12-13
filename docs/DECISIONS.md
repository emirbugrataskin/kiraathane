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

## Supabase ve dokümantasyon

- **Kurulum betiği:** `npm run supabase:setup` URL ve publishable anahtarı sorar, denetler (gizli anahtarı reddeder), `.env.local` yazar ve iki istemciyi bir deneme kanalında konuşturur. `npm run supabase:check` aynı denemeyi mevcut ayarla yapar. İkisi de Node 22+ ister (yerleşik WebSocket).
- **Değişken adı `VITE_SUPABASE_ANON_KEY`:** PLAN.md'deki ad korundu; değer yeni tip `sb_publishable_…` anahtar da olabilir. `VITE_SUPABASE_PUBLISHABLE_KEY` de okunur.
- **Supabase bağlantısı otomatik testlerde yok:** Geliştirme ortamında Supabase hesabı ve ağ erişimi olmadığı için aktarım arayüzü LocalTransport ve bellek içi aktarımla test edildi. Gerçek projeyle bağlantının çalıştığını proje sahibi kendi hesabıyla doğruladı (13 Aralık 2026); her yeni kurulumda `supabase:check` aynı denemeyi yapar.
- **Storage SQL'i hazır ama uygulanmadı:** `supabase/storage.sql` M3+ içindir. Anonlara yalnızca `insert` izni verir (listeleme, silme yok). 24 saatlik temizlik SQL ile değil Storage API ile yapılmalı; şimdilik elle.
- **Oda kanalları herkese açık (public) Realtime kanalı:** Hesap olmadığı için kanal yetkilendirmesi yok; gizlilik uçtan uca şifrelemeyle sağlanır, masaya giriş masa koduyla sınırlıdır.
- **README ekran görüntüleri üretim derlemesinden** (`docs/img/`), 2x çözünürlükte.
