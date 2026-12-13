# Kararlar

Belirsiz kalan noktalarda verilen kararlar. Her satır: **ne** seçildi, kısaca **neden**.

## M0 — İskelet

- **TypeScript 6.0 (7 değil):** `typescript-eslint` henüz TS 7'yi desteklemiyor (`<6.1`). Lint desteği gelince yükseltilir.
- **Tailwind v4 + `@tailwindcss/vite`:** PostCSS/`tailwind.config.js` gerekmez; tema `src/index.css` içindeki `@theme` bloğunda.
- **Router `react-router` paketinden:** v7'den beri `react-router-dom` sadece yeniden dışa aktarım; `HashRouter` ana pakette.
- **`base` sabiti `app.config.ts`'te:** `vite.config.ts` oradan okur; uygulama kodu `import.meta.env.BASE_URL` kullanır. Repo adı değişirse tek satır.
- **Fontlar pakete gömülü (`@fontsource-variable/*`):** Kurumsal ağlarda Google Fonts engelli olabilir. (İlk sürümdeki tebeşir fontu Caveat, tasarım sistemi değişince kaldırıldı; bkz. Tasarım.)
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
