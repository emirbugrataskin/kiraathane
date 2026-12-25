# Yeni oyun eklemek

Bir oyun, `src/games/<id>/` altında bir klasör ve `src/games/registry.ts` içinde bir satırdır. Bağlantıyı, şifrelemeyi, zamanlayıcıyı, duraklatmayı, puan tablosunu ve kopan oyuncuları platform halleder. Sen kuralı ve ekranı yazarsın.

En küçük çalışan örnek: [`src/games/ping/`](../src/games/ping). İçeriği JSON'dan gelen, soru ve reveal aşamaları olan bir oyun için [`pasaparola/`](../src/games/pasaparola), puanlama ağırlıklı bir oyun için [`tahmin-pokeri/`](../src/games/tahmin-pokeri).

## Akış

```
oyuncu ekranı ──dispatch(action)──▶ (şifreli) ──▶ host: parseAction → reduce(state, action, ctx)
                                                          │
                              tick(state, now) her ~250 ms┤
                                                          ▼
                                                     yeni state
                                         ┌────────────────┴────────────────┐
                                publicView(state)                 privateView(state, oyuncu)
                                herkese, düz                      o oyuncuya, şifreli
                                         │                                 │
                             PlayerScreen ve StageScreen             PlayerScreen
```

Durum (`state`) yalnızca masa sahibinin tarayıcısında yaşar. Oyunculara giden tek şey iki görünümdür.

## Dosyalar

```
src/games/benim-oyunum/
  logic.ts        durum, aksiyonlar, saf fonksiyonlar
  logic.test.ts   testler
  screens.tsx     PlayerScreen, StageScreen, SettingsForm
  index.tsx       defineGame({ ... })
```

### 1. `logic.ts`

Beş tip tanımla: ayarlar, aksiyon, durum, herkese açık görünüm, kişiye özel görünüm. Sonra fonksiyonları yaz:

| Fonksiyon | Ne yapar |
| --- | --- |
| `init(ctx)` | İlk durumu kurar. `ctx.players`, `ctx.settings`, `ctx.now`, `ctx.rng`, `ctx.content`. İçerik yükleyecekse `async` olabilir. |
| `reduce(state, action, ctx)` | Bir oyuncunun aksiyonunu uygular. `action.playerId` platform tarafından eklenir ve güvenilirdir. |
| `tick(state, now, rng)` | Süre dolunca ilerletir. Yaklaşık 250 ms'de bir çağrılır. |
| `publicView(state)` | Herkesin görebileceği kısım. **Gizli hiçbir şey koyma.** |
| `privateView(state, playerId)` | O oyuncunun göreceği gizli kısım; oyunda değilse `null`. |
| `isFinished(state)`, `finalScores(state)` | Oyun bitti mi, kim kaç puan aldı. |
| `parseAction(raw)` | Ağdan gelen aksiyonu doğrular; geçersizse `null`. |
| `parseSettings(raw)` | Ayarları doğrular ve sınırlar. |

İsteğe bağlı kancalar: `setOnline` (bağlı oyuncular değişti), `addPlayer` (oyun sürerken biri oturdu; yazmazsan geç gelen izler), `skip` (masa sahibi "Turu atla"ya bastı), `status` (üst barda gösterilecek süre, etiket ve puanlar), `Summary` (oyun bitince puan tablosunun altında gösterilecek bileşen; Meme Quiplash'in galerisi böyle gelir), `stop` (masa sahibi oyunu erken bitirdiğinde son durumu düzenler; Vampir Köylü kartları böyle açar), `resultTitle` (oyun sonu başlığına eklenecek kısa sonuç: "köy kazandı").

**Katalog bilgisi.** Oyunun `guide.ts` dosyasında iki şey tanımla ve `index.tsx` içinde `guide` ile `estimateMinutes` olarak ver: `GameGuide` (tek satırlık tanıtım, "Nasıl oynanır" adımları, etiketler, en iyi kişi aralığı, tanışıklık uyumu az/orta/çok için 0–3 ve tavsiye cümlesi) ve `estimateMinutes(settings, players)` (ayarlara ve kişi sayısına göre dakika aralığı; `shared/logic.ts` içindeki `playTime` yardımcısı). Bunlar `#/oyunlar` kataloğunu, oyun detay sayfasını, lobideki süreyi ve oyun tavsiyesini besler; `src/games/recommend.test.ts` her gerçek oyunda bunları arar.

`src/games/shared/logic.ts` içinde üç küçük yardımcı var: `clampInt` (ayar sınırlama), `everyoneHere` (bağlı olan herkes cevapladı mı), `addScores`.

**Kurallar.** Bunlara uymayan oyun, host sayfayı yenileyince ya da testte bozulur:

- **Saf ol.** `Date.now()` ve `Math.random()` yok. Zaman `ctx.now`, rastgelelik `ctx.rng` üzerinden gelir.
- **Değişmediyse aynı nesneyi döndür.** `return state` "hiçbir şey olmadı" demektir; platform boşuna mesaj göndermez.
- **Durumu yerinde değiştirme.** Her zaman yeni nesne döndür (`{ ...state, x }`).
- **Durum JSON'a çevrilebilir olsun.** `Map`, `Set`, `Date`, sınıf yok: durum `localStorage`'a yazılır.
- **Süreleri oyun saatinde tut.** `deadline = ctx.now + 20_000`. Oyun saati duraklatmada donar, senin bir şey yapman gerekmez.
- **Kimseyi sonsuza dek bekleme.** "Herkes cevapladı mı?" sorusu yalnızca bağlı oyunculara baksın (`setOnline` ile gelen liste) ve süre dolunca `tick` her durumda ilerletsin.
- **Gelen her şeyi doğrula.** `parseAction` tipi, uzunluğu, aralığı denetler; `reduce` de sırası olmayan, oyunda olmayan ya da geç kalan aksiyonu `return state` ile yok sayar.

### 2. `logic.test.ts`

En az şu dördü (PLAN.md 9): tam bir oyun akışı, puanlama, süre dolması, bir oyuncunun kopması. Fonksiyonlar saf olduğu için test düz çağrılardan ibarettir:

```ts
let s = start(['a', 'b', 'c']);
s = reduce(s, { type: 'guess', text: 'Ankara', playerId: 'a' }, ctx(2000));
s = tick(s, 20_000);
expect(s.phase).toBe('reveal');
```

### 3. `screens.tsx`

- `PlayerScreen({ pub, priv, me, players, dispatch, clock })`: oyuncunun ekranı. `priv` izleyiciler için ve ilk özel mesaj gelene kadar `null`'dır; ikisini de ele al.
- `StageScreen({ pub, players, clock })`: Kıraathane TV. Sadece `pub` alır; Zoom paylaşımında okunacak kadar büyük yaz.
- `SettingsForm({ value, onChange })`: lobide masa sahibinin gördüğü ayarlar. `ui/SelectField` hazır.

**"Yaz, oyla, göster" oyunları.** Akışın parçaları `src/games/shared/phases.tsx` içinde hazır; Yalancı, Ekipten Kim? ve Meme Quiplash aynılarını kullanır:

| Bileşen | Ne işe yarar |
| --- | --- |
| `WritePhase` | Bir ya da birkaç metin alanı ve tek gönder butonu. Metni temizler, uzunluğu denetler, host'un reddini (`problem`) gösterir, isteğe bağlı canlı önizleme alır. |
| `VotePhase` | Seçeneklerden birini seç ve kilitle. `layout="list"` metin, `layout="grid"` görsel için. Seçenek `disabled` ve `note` alabilir ("Senin yalanın"). |
| `RevealSequence` | Adım adım açılan sonuç: her adım animasyonla gelir, altta ilerleme çizgileri olur. Adımı host sayar (`tick`), bileşen sadece gösterir. |
| `Locked` | "Cevabın kilitlendi, diğerleri bekleniyor" durumu. |
| `DoneList`, `Faces` | Kim bitirdi (isim listesi) ve bir seçeneği kimlerin seçtiği (avatarlar). |

**Görsel.** Oyuncudan görsel alacaksan `src/app/images.ts`: `shrinkImage` dosyayı tarayıcıda küçültür, `shareImage` Supabase Storage'a yükleyip adresini döndürür (yerel modda küçük bir data URL), `imageSrc` içerik klasöründeki ya da dışarıdaki adresi `<img>` için hazırlar. Host tarafında gelen adresi mutlaka doğrula (Meme Quiplash'te `isUploadUrl`): oyuncular birbirinin tarayıcısına rastgele adres yükletememeli.

Görünüm için [DESIGN.md](../DESIGN.md)'deki sistemi kullan: odak kartı `ground-inverse card`, ekran başına tek `btn btn--primary`, sayılar `num` sınıfıyla, süre için `ui/Countdown` ve `TimeBar`, oyuncu için `ui/Avatar`. Yeni renk, yeni yazı boyu, yeni buton tipi ekleme.

### 4. `index.tsx` ve kayıt

```tsx
export const benimOyunum = defineGame<State, Action, Settings, Public, Private>({
  id: 'benim-oyunum',
  title: 'Benim Oyunum',
  description: 'Lobide görünen bir iki cümle.',
  minPlayers: 3,
  maxPlayers: 12,
  defaultSettings: DEFAULTS,
  SettingsForm,
  init, reduce, tick, publicView, privateView,
  isFinished: (s) => s.phase === 'done',
  finalScores: (s) => s.scores,
  parseAction, parseSettings,
  setOnline, skip,
  status: (pub) => ({ deadline: pub.deadline, scores: pub.scores, label: `Tur ${pub.round}/${pub.rounds}` }),
  PlayerScreen, StageScreen,
});
```

`src/games/registry.ts` içindeki `GAMES` listesine ekle. `id`, aynı dosyadaki `PLANNED_GAMES` listesinde varsa ana sayfada "Yolda" yerine "Hazır" görünür.

### 5. İçerik (varsa)

JSON dosyasını `public/content/` altına koy, `init` içinde `ctx.content.load('dosya.json')` ile yükle ve **doğrula** (dosya `unknown` gelir). Doğrulayıcıyı `content.ts` içine yaz, `src/content/` altına bir test ekle ve [CONTENT.md](CONTENT.md)'de şemayı anlat.

## Bitirmeden önce

```bash
npm run check
```

Sonra `npm run dev` ile üç dört sekme açıp oyunu baştan sona oyna ([README: tek bilgisayarda deneme](../README.md#tek-bilgisayarda-çok-oyunculu-deneme)). Kıraathane TV'yi 1600×900 bir pencerede aç: her aşama kaydırmadan tek ekrana sığmalı. Özellikle şunları dene: host sayfasını oyun ortasında yenile, bir oyuncu sekmesini kapat, oyun sürerken yeni biri otursun, "Turu atla" ve "Duraklat". Sol alttaki mesaj sayacında saniyede 10'u aşan bir tepe ya da birkaç KB'yi aşan mesaj görürsen `publicView` fazla büyük ya da fazla sık değişiyor demektir.

## Pulla oynanan oyun

Pul alıp veren bir oyun her hareketi `hareketler` ile söyler; motor deftere birer kez yazar ve o oyuna ayrıca ödül vermez. Kalabalığın aynı anda dokunduğu bir oyunda `crowdFlushMs` ver, yoksa her dokunuş herkese ayrı mesaj olur. Örnek: [`src/games/tombala`](../src/games/tombala).

## Karşılıklı (Salon) oyunu eklemek

Dama gibi masada oynanan bir oyun da `defineGame` ile yazılır, `registry.ts` içinde `GAMES` yerine `MASA_GAMES` listesine girer. Farkları:

- `masa` alanını doldur: sandalye sayısı (2 ile 4), Salon'daki küçük tahta (`Mini`, `board`), oyuncu şeridindeki satır (`line`), sıranın kimde olduğu (`turn`) ve bitiş damgası (`ending`).
- `leave(state, playerId)` yaz: oyuncu masadan kalkınca ya da dönmeyince eli diğerlerine verir.
- `finalScores` kazanana 1 (tavladaki mars gibi durumlarda 2), diğerlerine 0 versin; masadaki skor böyle birikir. Herkese aynı puan beraberlik demektir.
- `ctx.players` sandalye sırasıyla gelir ve her elde ilk başlayan değişir; ilk oyuncu başlasın.
- Şansa dayanan bir oyunda `ctx.rng` kullanma: tohum masa sahibinin tarayıcısındadır. Zarı iki tarafa birlikte attıran örnek [`src/games/tavla/zar.ts`](../src/games/tavla/zar.ts).
- Kapalı kâğıdı da `state` içinde açık tutma; masa sahibi görür. Kilitli deste [`src/games/shared/kart`](../src/games/shared/kart) klasöründe hazır: `deste.ts` durumu, `useDeste` ekranı yönetir. Örnekler: `pisti` (iki kişi) ve `batak` (dört kişi).
- `PlayerScreen` yalnızca tahtayı ve oyuna özel düğmeleri çizer. Hamle oynanınca sıra kendiliğinden geçer, ayrıca onay düğmesi koyma. Oyunun laflarını `src/room/laflar.ts` içine ekle (eldeki kâğıdı ya da taşı söylemesinler). Şeritler, laf baloncukları, ikram, izleyiciler, rövanş ve sonuç ekranı `src/app/masa` içinde hazırdır. İzleyende `me` oyuncular arasında yoktur.

En küçük örnek: [`src/games/dama/`](../src/games/dama).
