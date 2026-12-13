-- Kıraathane: Storage bucket'ları
--
-- Sadece Meme Quiplash'te "Oyuncular da görsel yüklesin" ayarı açıldığında gerekir (`memes`).
-- Diğer oyunlar ve hazır görsellerle oynanan Meme Quiplash Storage KULLANMAZ.
-- `drawings`, ileride gelecek Telefon / Çiz & Bil içindir.
--
-- Nasıl çalıştırılır: Supabase paneli → SQL Editor → bu dosyayı yapıştır → Run.
-- Tekrar çalıştırmak güvenlidir.

-- 1) İki public bucket: dosyalar bağlantısını bilen herkesçe okunur (oyuncuların tarayıcısı
--    görselleri doğrudan bu bağlantıdan çeker). Dosya başına 1 MB, sadece görsel.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('memes', 'memes', true, 1048576, array['image/jpeg', 'image/png', 'image/webp']),
  ('drawings', 'drawings', true, 1048576, array['image/png', 'image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2) Hesapsız (anon) kullanıcılar bu iki bucket'a dosya YÜKLEYEBİLİR; başka bir şey yapamaz.
--    Bilerek select/update/delete policy'si yok: kimse dosyaları listeleyemez, değiştiremez,
--    silemez. Okuma, public bucket'ın tahmin edilemez dosya adlı bağlantısı üzerinden olur.
drop policy if exists "kiraathane: anon upload" on storage.objects;
create policy "kiraathane: anon upload"
  on storage.objects
  for insert
  to anon
  with check (bucket_id in ('memes', 'drawings'));

-- 3) Temizlik (opsiyonel)
--    Oyun görselleri geçicidir; 24 saatten eski dosyaların silinmesi yeterli.
--    • En basiti: panel → Storage → bucket → hepsini seç → Delete (ayda bir).
--    • Otomatik: `secret` anahtarla Storage API'sini çağıran zamanlanmış bir Edge Function
--      ya da kendi makinendeki bir cron betiği. (Yeni Supabase projelerinde storage.objects
--      satırlarını SQL ile silmek engellidir; dosyalar Storage API üzerinden silinmeli.)
--    Ücretsiz planda 1 GB Storage var; 1 MB'lık üst sınırla bu binlerce görsel eder.
