-- Kıraathane: Storage bucket'ı
--
-- Sadece Meme Quiplash'te "Oyuncular da görsel yüklesin" ayarı açıldığında gerekir (`memes`).
-- Diğer oyunlar ve hazır görsellerle oynanan Meme Quiplash Storage KULLANMAZ.
-- `drawings` bucket'ı Telefon / Çiz & Bil gelene kadar kapalıdır (aşağıdaki policy ona yükleme
-- izni vermez); o oyunlar gelince kendi sınırlarıyla açılacak.
--
-- Nasıl çalıştırılır: Supabase paneli → SQL Editor → bu dosyayı yapıştır → Run.
-- Tekrar çalıştırmak güvenlidir; eski sürümü çalıştırmış projeyi de bu sürüme getirir.

-- 1) Public bucket: dosyalar bağlantısını bilen herkesçe okunur (oyuncuların tarayıcısı görselleri
--    doğrudan bu bağlantıdan çeker). Tarayıcı görseli yüklemeden önce ~120 KB'a küçültür, bu yüzden
--    dosya başına 300 KB yeter. Sadece görsel (SVG yok: içinde betik taşıyabilir).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('memes', 'memes', true, 307200, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2) Yükleme kotası. Yayınlanabilir anahtar tarayıcıda olduğu için yükleme oyuna girmeden de
--    denenebilir; bu tavan biri betikle bucket'ı doldurmaya kalkarsa ücretsiz kotayı korur.
--    Bir saatte en çok 300, bir günde en çok 2000 görsel (ekip oyunları için bol bol yeter).
--    security definer: anon'un storage.objects'i okuma izni yok, sayımı fonksiyon yapar.
create or replace function public.kiraathane_upload_allowed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*) from storage.objects
           where bucket_id = 'memes' and created_at > now() - interval '1 hour') < 300
     and (select count(*) from storage.objects
           where bucket_id = 'memes' and created_at > now() - interval '1 day') < 2000;
$$;

revoke execute on function public.kiraathane_upload_allowed() from public;
grant execute on function public.kiraathane_upload_allowed() to anon, authenticated;

-- 3) Hesapsız (anon) kullanıcılar yalnızca `memes`'e, uygulamanın ürettiği biçimde bir yola
--    (`YYYY-AA-GG/<24 hex>.webp|png|jpg`, bkz. src/app/images.ts) ve kota dolmadıysa dosya
--    YÜKLEYEBİLİR; başka bir şey yapamaz. Bilerek select/update/delete policy'si yok: kimse dosyaları
--    listeleyemez, değiştiremez, silemez. Okuma, public bucket'ın tahmin edilemez dosya adlı
--    bağlantısı üzerinden olur.
drop policy if exists "kiraathane: anon upload" on storage.objects;
create policy "kiraathane: anon upload"
  on storage.objects
  for insert
  to anon
  with check (
    bucket_id = 'memes'
    and name ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}/[0-9a-f]{24}\.(webp|png|jpg)$'
    and public.kiraathane_upload_allowed()
  );

-- 4) Temizlik
--    Oyun görselleri geçicidir; 24 saatten eski dosyaların silinmesi yeterli.
--    • En basiti: panel → Storage → memes → hepsini seç → Delete (ayda bir).
--    • Otomatik: `secret` anahtarla Storage API'sini çağıran zamanlanmış bir Edge Function
--      ya da kendi makinendeki bir cron betiği. (Yeni Supabase projelerinde storage.objects
--      satırlarını SQL ile silmek engellidir; dosyalar Storage API üzerinden silinmeli.)
--    Ücretsiz planda 1 GB Storage var; yukarıdaki günlük tavan ve 300 KB sınırıyla bir gün en çok
--    ~600 MB doldurulabilir, gerçek oyun görselleri (~120 KB) bunun çok altında kalır.
