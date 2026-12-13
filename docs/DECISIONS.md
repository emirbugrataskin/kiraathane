# Kararlar

Belirsiz kalan noktalarda verilen kararlar. Her satır: **ne** seçildi, kısaca **neden**.

## M0 — İskelet

- **TypeScript 6.0 (7 değil):** `typescript-eslint` henüz TS 7'yi desteklemiyor (`<6.1`). Lint desteği gelince yükseltilir.
- **Tailwind v4 + `@tailwindcss/vite`:** PostCSS/`tailwind.config.js` gerekmez; tema `src/index.css` içindeki `@theme` bloğunda.
- **Router `react-router` paketinden:** v7'den beri `react-router-dom` sadece yeniden dışa aktarım; `HashRouter` ana pakette.
- **`base` sabiti `app.config.ts`'te:** `vite.config.ts` oradan okur; uygulama kodu `import.meta.env.BASE_URL` kullanır. Repo adı değişirse tek satır.
- **Tebeşir fontu pakete gömülü (`@fontsource-variable/caveat`):** Kurumsal ağlarda Google Fonts engelli olabilir; font sadece başlıklarda.
- **Ayrı `ci.yml`:** PR'larda lint + test + build koşar; soru/içerik PR'ları otomatik doğrulanır. Deploy sadece `main`'e push'ta.
