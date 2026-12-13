# Kıraathane — Ekip Oyun Platformu: Uygulama Planı

> Bu dosya Claude Code için ana talimattır. Önce baştan sona oku, sonra **"Çalışma şekli"** bölümündeki sırayla ilerle.

## 1. Amaç

Geliştirme ekibinin çay saati molasında Zoom'dayken birlikte oynayacağı, **sunucusuz (sadece client)** çok oyunculu bir oyun sitesi. GitHub Pages'te (`*.github.io`) yayınlanacak.

- Bir kişi oda kurar (**host**), diğerleri 4 harfli kodla katılır.
- Oyuncuların **~%90'ı iş bilgisayarından (masaüstü tarayıcı)** girer. Masaüstü öncelikli tasarla, mobil sadece çalışsın yeter.
- Opsiyonel **Sahne ekranı**: Gizli bilgi göstermeyen, olanları büyük ve şık gösteren salt-okunur görünüm. Herkes Zoom'da bu sekmeyi paylaşabilir. Oyun sahne olmadan da tam oynanabilir olmalı.
- Arayüz dili **Türkçe**. Kod, identifier'lar ve commit mesajları İngilizce.
- Ton eğlenceli ve renkli, ama "çocuk oyunu" gibi değil. Hedef kitle yazılımcılar.

### 1.1 İsim ve tema: Kıraathane

Ürünün adı **Kıraathane**. Repo/slug: `kiraathane`. Arayüzde mahalle kıraathanesi metaforu kullanılır.

**Kod içinde** İngilizce teknik terimler kalır (`room`, `host`, `player`, `stage`). **Kullanıcının gördüğü metinlerde** şu karşılıklar kullanılır:

| Teknik | Arayüz metni |
|---|---|
| Oda (room) | **Masa** |
| Oda kodu | **Masa kodu** ("Masa: KXPR") |
| Oda kur | **Masa aç** |
| Katıl | **Masaya otur** |
| Host | **Masa sahibi** |
| Lobi | **Masa** ekranı ("Masada 7 kişi var") |
| Oyuncu atma | **Masadan kaldır** |
| Sahne ekranı | **Kıraathane TV** |
| Oturum skor tablosu | **Kara tahta** (tebeşir görünümlü skor tablosu) |
| Bağlantı koptu | "X çay almaya gitti…" |
| Host bekleniyor | "Masa sahibi bekleniyor…" |

Görsel dil ve küçük dokunuşlar (abartmadan):
- Sıcak tonlar: Koyu çay kahvesi/bordo arka plan, krem kartlar, ince belli bardak kırmızısı vurgu rengi. Karanlık tema varsayılan.
- Yükleme animasyonu: Buharı tüten ince belli çay bardağı (SVG + CSS).
- Kara tahta skor tablosu: Tebeşir yazı tipi hissi, sadece başlıklarda. Okunabilirlik önce gelir.
- Masada küçük bir **"Çaycııı!"** butonu: Herkesin ekranında kısa bir ☕ emoji yağmuru ve (ses açıksa) kısa bir efekt. Kişi başı 10 saniyede bir ile sınırlı.
- Ana sayfa sloganı için birkaç rastgele varyasyon: "Çaylar benden, oyunlar masadan", "Dem tuttu, masa hazır" vb.
- Kıraathane TV'de logo köşede, masa kodu ve katılım linki lobide büyük gösterilir.

## 2. Oyunlar (kesin liste)

1. **Pasaparola**: Hız + bilgi
2. **Tahmin Pokeri**: Sayısal tahmin
3. **Fibbage (Yalancı)**: Blöf
4. **Ekipten Kim?**: Takım tanıma
5. **Meme Quiplash**: Görsele caption yazma ve oylama
6. **Vampir Köylü**: Gizli rol
7. **Telefon**: Yaz, çiz, tarif et zinciri
8. **Çiz & Bil**: Canlı çizim ve tahmin

Detaylı kurallar aşağıda, Bölüm 7'de.

## 3. Teknoloji

- **Vite + React + TypeScript (strict)**
- **Tailwind CSS**
- **Zustand** (client state)
- **@supabase/supabase-js**: Realtime **Broadcast** + **Presence** (veritabanı tablosu yok), ileride Storage
- **Vitest**: Oyun reducer'ları için birim testleri
- **Router:** `HashRouter`, çünkü GitHub Pages'te sayfa yenilenince 404 olmasın. Rotalar:
  - `#/`: Ana sayfa (masa aç / masaya otur)
  - `#/m/:code`: Oyuncu ekranı
  - `#/m/:code/tv`: Kıraathane TV (sahne ekranı)
- `vite.config.ts`'te `base` değeri `/kiraathane/` olmalı. Bunu tek bir sabitten oku ki repo adı değişirse tek yerden güncellensin.
- Ek kütüphaneleri minimum tut. Seçeceğin varsa gerekçesini README'ye yaz.

## 4. Mimari

### 4.1 Host-yetkili model

- Oyunun **tek doğruluk kaynağı host'un tarayıcısıdır**. Host aynı zamanda oyuncudur.
- Oyuncular sadece **action** gönderir. Host action'ı ilgili oyunun saf `reduce` fonksiyonundan geçirir ve yeni state'i yayınlar.
- Host state'i her değişiklikte `localStorage`'a yazar. Host sayfayı yenilerse oda ve oyun kaldığı yerden devam eder.
- Host bağlantısı koparsa oyuncular "Host bekleniyor…" görür. Host devri kapsam dışı.

### 4.2 Transport katmanı

Tüm iletişimi tek bir arayüzün arkasına koy:

```ts
interface Transport {
  connect(roomCode: string, selfId: string): Promise<void>;
  send(msg: Envelope): void;            // odadaki herkese broadcast
  onMessage(cb: (msg: Envelope) => void): Unsubscribe;
  onPresence(cb: (onlineIds: string[]) => void): Unsubscribe;
  disconnect(): void;
}
```

İki implementasyon olacak:

- **`SupabaseTransport`**: Kanal adı `room:<CODE>`. Broadcast'te `self: false`. Presence ile online listesi tutulur.
- **`LocalTransport`**: Tarayıcının `BroadcastChannel` API'si. **Supabase env değişkenleri yoksa otomatik bu kullanılır.** Böylece aynı tarayıcıda birden çok sekmeyle, hiç hesap açmadan geliştirme ve test yapılabilir. Bu çok önemli: **geliştirme ve test her zaman bununla da çalışmalı.**

Env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (anon key public olmaya uygundur). `.env.example` dosyası ekle.

### 4.3 Mesaj protokolü

```ts
type Envelope =
  | { t: 'hello';    from: PlayerId; name: string; color: string; pubKey: JsonWebKey; role: 'player'|'stage' }
  | { t: 'action';   from: PlayerId; seq: number; action: unknown }
  | { t: 'snapshot'; from: HostId;   rev: number; hostNow: number; public: PublicRoomState }
  | { t: 'private';  from: HostId;   to: PlayerId; rev: number; iv: string; data: string } // şifreli
  | { t: 'blob';     from: PlayerId; id: string; chunk: number; total: number; data: string } // gerekirse
  | { t: 'stroke';   from: PlayerId; points: number[]; meta: StrokeMeta }; // Çiz & Bil canlı çizim
```

- Host her değişiklikte public state'in **tam snapshot**'ını gönderir (küçük JSON, diff gerekmez). `rev` artar, eski `rev` gelirse yok sayılır.
- Yeni bağlanan oyuncu `hello` atar, host da hemen snapshot ve private gönderir.
- **Saat farkı:** Snapshot'taki `hostNow` ile her client bir offset hesaplar. Tüm süreler state'te host epoch ms **deadline** olarak tutulur. Geri sayımı client yerelde çizer, süre dolunca ilgili aksiyonu host'un `tick` döngüsü (250 ms) tetikler.

### 4.4 Gizli bilgi (önemli)

Broadcast herkese gider ve yazılımcılar network sekmesine bakar :) Bu yüzden kişiye özel veri (Vampir Köylü rolü, Telefon zincirinde kendi sırası, Ajan/yalancı bilgisi vb.) **şifreli** gönderilmeli:

- Her oyuncu katılırken Web Crypto ile **ECDH P-256** anahtar çifti üretir (`localStorage`'da saklanır) ve `hello` içinde public key'i yollar.
- Host her oyuncu için paylaşılan **AES-GCM** anahtarı türetir. `private` mesajlarını o oyuncuya özel şifreler.
- Host her şeyi bilir. Bu kabul edilen bir güven modeli, README'de belirt.
- Oyuncu → host yönündeki gizli action'lar (ör. vampir gece hedefi, oylar) da aynı anahtarla şifrelenir. `action` zarfına opsiyonel `enc` alanı ekle.

### 4.5 Kimlik

- `playerId` (UUID) ve kullanıcı adı `localStorage`'da durur, sayfa yenilense de aynı koltuğa dönülür.
- İsim + otomatik atanan renk + baş harf avatarı yeterli.
- Oda kodu 4 harf, karışabilecek harfler hariç (`O/0`, `I/1` yok).

### 4.6 Oda ve lobi

- Host oda kurar. Lobide oyuncu listesi (online/offline göstergesi), oyun seçimi ve oyun ayarları vardır.
- Host oyuncu atabilir.
- **Oturum skor tablosu:** Oyun bittiğinde skorlar oturum toplamına eklenir, lobide görünür. Oyunlar arası birikir.
- Her oyun bitince "Lobiye dön" ve "Tekrar oyna" seçenekleri.
- Oyun sırasında katılan oyuncu: oyun izin veriyorsa sonraki tura girer, vermiyorsa izleyici olur.

### 4.7 Oyun modülü arayüzü

Her oyun `src/games/<id>/` altında, bu arayüzü uygulayan bağımsız bir modül:

```ts
interface GameModule<S, A, Settings, Pub, Priv> {
  id: string;
  title: string;            // Türkçe
  description: string;
  minPlayers: number;
  maxPlayers: number;
  defaultSettings: Settings;
  SettingsForm?: React.FC<{ value: Settings; onChange(v: Settings): void }>;

  init(ctx: { players: PlayerInfo[]; settings: Settings; rng: Rng; now: number; content: ContentLoader }): S | Promise<S>;
  reduce(state: S, action: A & { playerId: PlayerId }, ctx: { now: number; rng: Rng }): S; // saf
  tick?(state: S, now: number, rng: Rng): S;                                                  // saf
  publicView(state: S): Pub;
  privateView(state: S, playerId: PlayerId): Priv;
  isFinished(state: S): boolean;
  finalScores(state: S): Record<PlayerId, number>;

  PlayerScreen: React.FC<{ pub: Pub; priv: Priv; me: PlayerId; dispatch(a: A): void; clock: Clock }>;
  StageScreen:  React.FC<{ pub: Pub; clock: Clock }>;
}
```

- `reduce` ve `tick` **saf** olmalı. Rastgelelik sadece seed'li `rng` üzerinden gelir. Böylece Vitest ile kolayca test edilir.
- Oyun kayıtları `src/games/registry.ts` dosyasında tutulur. Yeni oyun eklemek = klasör + registry'ye bir satır.
- Host da `PlayerScreen` kullanır. Host olmak oyuncu ekranında ekstra bilgi göstermez, sadece küçük bir "host kontrolleri" çubuğu ekler (duraklat, turu atla, oyunu bitir).

### 4.8 İçerik

- Statik içerikler `public/content/` altında JSON olarak tutulur. Pages bunları bedavaya sunar, realtime kanalına yük binmez.
- Her oyun için **Türkçe, yazılımcı temalı + genel kültür karışık** başlangıç içeriği üret. Miktarlar oyun bölümlerinde yazıyor.
- Format şemasını `docs/CONTENT.md`'de belgele ki ekip PR ile soru ekleyebilsin.
- Kaba/hakaret içerikli şey olmasın. İş yeri ortamı.

### 4.9 Rate limit bütçesi

Supabase free planı: **100 mesaj/sn, 200 eşzamanlı bağlantı, broadcast payload maks 256 KB.** Kurallar:

- Tur bazlı oyunlarda sorun yok. Yine de host snapshot'larını **en fazla 10/sn** gönder (değişiklikleri 100 ms'de birleştir).
- **Çiz & Bil canlı çizim:** Noktaları 200 ms'de bir paketle (`stroke` mesajı), koordinatları 0–1000 aralığında integer'a çevir. Alan taraf interpolasyonla akıcı çizsin.
- **Görseller kanaldan büyük gitmez:** Canvas çıktıları ve yüklenen görseller client'ta ~800px WebP'ye (≤ ~120 KB) küçültülür. Supabase varsa Storage'a (`memes` / `drawings` bucket) yüklenir ve kanaldan sadece URL geçer. `LocalTransport` modunda data URL doğrudan gönderilebilir.
- Transport'a basit bir mesaj sayacı ekle (dev modunda köşede gösterilsin).

## 5. UI / UX

- **Masaüstü öncelikli.** Oyuncu ekranı ortalanmış, maks ~720px genişlikte bir kart. Sahne ekranı tam ekran, büyük tipografi, 1080p'de Zoom paylaşımında okunaklı.
- Klavye dostu: Cevap kutusu otomatik odaklansın, Enter ile gönderilsin.
- Her ekranda üstte oda kodu, oyun adı, kalan süre, skor.
- Sahne ekranı: Lobide büyük oda kodu + katılım linki. Oyun sırasında soru, kim cevap verdi (✓), geri sayım. Reveal anlarında animasyonlu açılış.
- Ses: Opsiyonel, varsayılan kapalı, tek bir toggle.
- Karanlık tema varsayılan.
- Animasyonlar CSS ile, ağır animasyon kütüphanesi kullanma.

## 6. Proje yapısı (öneri)

```
src/
  app/            # router, layout, sayfalar (Home, Room, Stage)
  net/            # Transport, SupabaseTransport, LocalTransport, crypto, protocol
  room/           # host engine (reducer döngüsü, tick, snapshot), client store, lobby, scoreboard
  games/
    registry.ts
    pasaparola/ tahmin-pokeri/ fibbage/ ekipten-kim/ meme-quiplash/ vampir-koylu/ telefon/ ciz-bil/
  ui/             # ortak bileşenler (Timer, PlayerList, AnswerInput, VoteGrid, Canvas…)
  lib/            # rng, text normalize (TR), image resize, levenshtein
public/content/   # oyun içerikleri (JSON, meme şablonları)
docs/CONTENT.md
.github/workflows/deploy.yml
```

## 7. Oyun kuralları

Ortak: Süreler ayarlanabilir, varsayılanlar aşağıda. Cevap karşılaştırmaları **Türkçe locale ile normalize** edilir (`toLocaleLowerCase('tr')`, boşluk/noktalama temizliği, ı/i ve ş/s gibi farklara tolerans). Böylece "İstanbul" = "istanbul" = "Istanbul" sayılır.

### 7.1 Pasaparola
- Herkes aynı anda aynı soruyu görür: "**K** ile başlar: Mesaj kuyruğu sistemi" → *Kafka*. Bazı sorular "… içerir" formatında olabilir.
- Bir oyun **N soru** (varsayılan 15), soru başına **20 sn**.
- Oyuncu birden çok deneme yapabilir. Yanlış cevap küçük ceza (−50) verir. "Pas" butonu var.
- Puan: Doğru cevap **1000 × (kalan süre oranı)**, minimum 200. Doğru bilen ilk 3'e +100/+50/+25 bonus.
- Süre dolunca veya herkes bilince reveal: Doğru cevap + kim kaç saniyede bildi.
- İçerik: Her soru `{ letter, mode: 'starts'|'contains', question, answers: string[] }`. En az **120 soru** üret (yarısı yazılım/teknoloji, yarısı genel kültür), oyunda rastgele karıştır.

### 7.2 Tahmin Pokeri
- Sayısal bir soru: "Linux kernel'de kaç satır kod var (milyon)?"
- Herkes bir sayı girer ve bir **güven fişi** seçer: 1x / 2x / 3x.
- Gerçek değere uzaklık **log ölçekte** hesaplanır (büyük sayılar adil olsun). Sıralamaya göre 1000/700/500/300/100 × fiş. En uzaktaki kişi fiş ≥2 ise o kadar −200 ceza alır (poker hissi).
- Reveal: Sahne ekranında sayı doğrusu üzerinde herkesin tahmini ve gerçek değer animasyonla gösterilir.
- İçerik: `{ question, answer, unit, source }`. En az **60 soru**.

### 7.3 Fibbage (Yalancı)
- Boşluklu bir ilginç bilgi: "İlk bilgisayar bug'ı aslında bir ___ idi." → *güve*.
- Herkes inandırıcı bir **yalan** yazar (60 sn). Gerçek cevaba çok yakın yazılırsa reddedilir: "Bu çok doğru, başka bir şey yaz".
- Tüm yalanlar + gerçek cevap karıştırılıp listelenir. Herkes gerçeği seçer (kendi yalanını seçemez).
- Puan: Gerçeği bulan +1000, yalanına kanan her kişi için yazara +500.
- Reveal: Önce yalanlar tek tek açılır (kim yazdı, kim kandı), en son gerçek.
- Varsayılan 5 tur. İçerik: `{ prompt, answer, alternatives: string[] }`. En az **60 soru**.

### 7.4 Ekipten Kim?
- **Toplama fazı:** Herkes kendisi hakkında 2 (ayarlanabilir) az bilinen bilgi yazar ("Lisede rock grubum vardı").
- **Tahmin fazı:** Bilgiler rastgele sırayla tek tek gösterilir. Herkes (bilginin sahibi hariç) kime ait olduğunu oyuncu listesinden seçer.
- Puan: Doğru tahmin +500. Bilgi sahibi, bilemeyen her kişi için +200 alır (az bilinen bilgi yazmak ödüllendirilir).
- Reveal: Sahibi açıklanır, kim kimi seçti gösterilir.
- Bilgiler her yeni oyunda sıfırlanır. İçerik gerekmez.

### 7.5 Meme Quiplash
- Her tur herkese bir **meme görseli** verilir. Varsayılan modda herkese aynı görsel gider, ayarlardan "herkese farklı" seçilebilir.
- Herkes caption yazar (üst/alt metin, klasik meme fontu: Impact benzeri, beyaz + siyah kontur, canvas'ta render).
- **Oylama:** Tüm meme'ler anonim gösterilir, herkes favorisine oy verir (kendisine veremez). Oy başına +100, turun birincisine +300 bonus.
- Varsayılan 3 tur.
- Görsel kaynakları:
  1. `public/content/memes/` altında hazır şablonlar. **Telifsiz/açık lisanslı görseller kullan.** Bulamazsan placeholder olarak CSS/SVG ile üretilmiş basit sahneler koy ve `docs/CONTENT.md`'ye nasıl görsel ekleneceğini yaz.
  2. Lobide oyuncular kendi görsellerini yükleyebilir (client'ta küçültülür, bkz. 4.9).
- Bitince en çok oy alan meme'ler PNG olarak indirilebilsin.

### 7.6 Vampir Köylü
- Roller, oyuncu sayısına göre otomatik dağıtılır (ayarlardan değiştirilebilir):
  - Vampir: 5–7 kişide 1, 8–11'de 2, 12+'da 3
  - **Doktor** (1): Her gece birini korur (aynı kişiyi üst üste koruyamaz)
  - **Gözcü** (1): Her gece birinin vampir olup olmadığını öğrenir
  - Geri kalanlar **Köylü**
- Rol her oyuncuya **şifreli private** olarak gider. Vampirler birbirini görür.
- **Gece (60 sn):** Vampirler ortak hedef seçer (kendi aralarında oy, eşitlikte rastgele). Doktor ve Gözcü aksiyonlarını seçer. Köylüler "Uyuyorsun…" ekranı görür. Herkesin ekranı aynı sürede ve aynı görünümde olmalı ki kimin aksiyon aldığı anlaşılmasın.
- **Sabah:** Anlatıcı metni ("Köy uyandı… Ayşe bu gece hayatını kaybetti." / "Bu gece kimse ölmedi!"). Metinler birkaç varyasyondan rastgele seçilsin, eğlenceli olsun.
- **Gündüz:** Tartışma süresi (varsayılan 3 dk, Zoom'da konuşulur, host erken bitirebilir), sonra oylama (60 sn). Çoğunluk alan asılır, eşitlikte kimse asılmaz. Asılanın rolü açıklanır (ayarlanabilir).
- **Kazanma:** Tüm vampirler ölürse köy kazanır. Vampir sayısı ≥ kalan köylü sayısı olursa vampirler kazanır.
- Ölen oyuncular izleyici olur ve tüm rolleri görebilir. Sesli konuşmamaları için UI'da hatırlatma çıkar.
- Puan: Kazanan taraf +1000, hayatta kalanlara +300, gözcünün doğru tespiti +200.
- **Sahne ekranı:** Anlatıcı rolünde. Gece/gündüz geçiş animasyonu, hayatta olanlar, oylama sonuçları. Rol bilgisi oyun bitene kadar asla gösterilmez.

### 7.7 Telefon (yaz, çiz, tarif et)
- N oyuncu, N zincir. Her zincir bir oyuncunun yazdığı cümleyle başlar.
- Turlar sırayla: **Yaz (40 sn) → Çiz (90 sn) → Tarif et (40 sn) → Çiz …**, toplam N tur (her zincir herkesten bir kez geçer, kimse kendi zincirine dönmez).
- Her tur oyuncu sadece bir önceki adımı görür (şifreli private).
- Çizim aracı: Masaüstü mouse için iyi çalışan canvas. Fırça kalınlığı (3 seçenek), 8–10 renk, silgi, geri al, temizle. Tur bitince çizim WebP'ye çevrilip gönderilir (bkz. 4.9). Süre dolunca o ana kadarki çizim/yazı otomatik gönderilir.
- Başlangıç cümlesi yazmak istemeyenler için "Rastgele öner" butonu. İçerikte en az **80 komik prompt** olsun.
- **Reveal:** Host zincirleri sahne/oyuncu ekranlarında adım adım açar ("İleri" butonu).
- Puan zorunlu değil. Opsiyonel: Her zincir sonunda "en komik adım" oylaması, oy başına +100.
- Sonda tüm zincirler tek bir görsel/GIF benzeri şerit olarak indirilebilsin (basit PNG şerit yeterli).

### 7.8 Çiz & Bil
- Sırayla her oyuncu çizer. Varsayılan 2 tam tur.
- Çizen 3 kelimeden birini seçer (10 sn). Çizim süresi 80 sn.
- Çizim diğerlerine **canlı** gider (bkz. 4.9 batching). Sahne ekranı da canlı gösterir.
- Tahminler bir sohbet kutusuna yazılır. Doğru tahmin herkese "✓ X bildi" olarak görünür, kelimenin kendisi gizlenir. Levenshtein ≤ 1 olan tahminlerde sadece tahmin edene "Çok yakın!" gösterilir.
- Kelime ipucu: `_ _ _ _` şeklinde, süre ilerledikçe rastgele harfler açılır (%50 ve %75 sürede).
- Puan: Bilen kişi sırasına göre azalan puan alır (ilk bilen ~1000). Çizen, bilen kişi başına +200 alır. Herkes bilince tur erken biter.
- İçerik: Kolay/orta/zor seviyeli kelimeler, karışık (genel + yazılım temalı). En az **300 kelime**.

## 8. Deploy

- `.github/workflows/deploy.yml`: `main`'e push'ta build alıp GitHub Pages'e deploy etsin (`actions/deploy-pages`).
- Supabase env değerleri repo **Variables** veya **Secrets** olarak build'e verilir. Yoksa build yine başarılı olsun, site LocalTransport moduna düşsün ve bunu ana sayfada küçük bir uyarı olarak göstersin ("Çoklu cihaz için Supabase ayarlanmamış").
- README'de anlatılsın:
  1. Supabase projesi açma (sadece Realtime kullanılıyor, tablo yok)
  2. Storage bucket'ları (`memes`, `drawings`), public read, anon upload policy'si, opsiyonel olarak 24 saatten eski dosyaları temizleme notu
  3. GitHub'da env ayarları, Pages'i "GitHub Actions" kaynağına alma
  4. Lokal geliştirme: `npm run dev`, birden çok sekme açarak test

## 9. Kalite

- `npm run build`, `npm run lint` ve `npm test` her milestone sonunda temiz geçmeli.
- Her oyunun `reduce`/`tick` mantığı için Vitest testleri yaz. En az şunlar test edilsin: tam bir oyun akışı, puanlama, süre dolması, oyuncunun ortadan düşmesi.
- Bir oyuncu oyun ortasında koparsa oyun kilitlenmemeli. "Herkes cevap verdi mi?" kontrolleri sadece online oyuncuları saysın, süre dolunca her zaman ilerlesin.
- TypeScript strict, `any` yok (gerekirse `unknown` + doğrulama). Gelen action'lar host'ta doğrulanır, geçersizler sessizce atılır.

## 10. Çalışma şekli (milestone'lar)

Her milestone sonunda: Build + lint + test geçir, kısa bir commit at (`feat(m1): ...`), README'yi güncelle.

- **M0: İskelet:** Vite/React/TS/Tailwind, router, HashRouter, base path, lint, Vitest, deploy workflow, `.env.example`.
- **M1: Çekirdek:** Transport arayüzü + LocalTransport + SupabaseTransport, protokol, ECDH/AES-GCM şifreleme, host engine (reduce/tick/snapshot/persist), kimlik, ana sayfa, oda kur/katıl, lobi, oyuncu listesi, oturum skor tablosu, sahne ekranı iskeleti, host kontrolleri. Test için çok basit bir "Ping" oyunu modülü (sonra silinebilir veya debug olarak kalır).
- **M2: Pasaparola + Tahmin Pokeri:** İçerikleriyle birlikte, oyuncu + sahne ekranları, testler.
- **M3: Fibbage + Ekipten Kim? + Meme Quiplash:** "Yaz → oyla → göster" kalıbını ortak bileşenlere çıkar (`WritePhase`, `VotePhase`, `RevealSequence`). Görsel yükleme ve küçültme.
- **M4: Vampir Köylü:** Şifreli roller, gece/gündüz akışı, anlatıcı.
- **M5: Telefon + Çiz & Bil:** Ortak canvas bileşeni, stroke batching, görsel gönderimi.
- **M6: Cila:** Animasyonlar, ses toggle, boş/hata durumları, erişilebilirlik, mesaj sayacı, içerik gözden geçirme.

**İlk oturumda M0, M1 ve M2'yi bitir**, sonra dur ve şunları raporla: ne yapıldı, nasıl test edilir (LocalTransport ile çok sekmeli), açık sorular. Belirsiz bir noktada makul olanı seç, kararı `docs/DECISIONS.md`'ye kısa bir satır olarak yaz ve ilerle. Soru sormak için durma.
