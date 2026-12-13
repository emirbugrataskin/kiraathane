#!/usr/bin/env node
// npm run supabase:setup
// Asks for the Supabase project URL and publishable key, checks them, writes .env.local and
// proves that two clients can talk over Realtime. Safe to run again at any time.
import { createInterface } from 'node:readline/promises';
import { ENV_LOCAL, bold, dim, fail, maskKey, normalizeUrl, ok, parseArgs, printGithubSteps, readConfiguredEnv, runChecks, validate, writeEnvLocal } from './lib/supabase.mjs';

const args = parseArgs(process.argv.slice(2));

if (args.help) {
  console.log(`Kullanım:
  npm run supabase:setup                       sorarak kurar
  npm run supabase:setup -- --url <URL> --key <ANAHTAR>
Seçenekler:
  --url      Proje URL'si (https://xxxx.supabase.co) ya da sadece proje referansı
  --key      "publishable" (sb_publishable_…) ya da eski "anon" (eyJ…) anahtar
  --no-test  Bağlantı denemesini atla, sadece .env.local yaz`);
  process.exit(0);
}

console.log(bold('\nKıraathane × Supabase kurulumu'));
console.log(dim('Sadece Realtime (Broadcast + Presence) kullanılır: tablo, şema ya da giriş ayarı gerekmez.\n'));

const current = readConfiguredEnv();
let url = typeof args.url === 'string' ? args.url : '';
let key = typeof args.key === 'string' ? args.key : '';

if (url === '' || key === '') {
  if (!process.stdin.isTTY) {
    fail('URL ve anahtar verilmedi. Örnek: npm run supabase:setup -- --url https://xxxx.supabase.co --key sb_publishable_…');
    process.exit(1);
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  if (url === '') {
    console.log('1) Supabase paneli → Project Settings → Data API → "Project URL"');
    const answer = await rl.question(`   Proje URL'si${current.url ? dim(` [${current.url}]`) : ''}: `);
    url = answer.trim() || current.url;
  }
  if (key === '') {
    console.log('\n2) Project Settings → API Keys → "Publishable key" (sb_publishable_… ile başlar)');
    console.log(dim('   "secret" anahtarı DEĞİL. Publishable anahtar herkese açık olmaya uygundur.'));
    const answer = await rl.question(`   Publishable anahtar${current.key ? dim(` [${maskKey(current.key)}]`) : ''}: `);
    key = answer.trim() || current.key;
  }
  rl.close();
}

url = normalizeUrl(url);
key = key.trim();

const problems = validate(url, key);
if (problems.length > 0) {
  console.log('');
  for (const problem of problems) fail(problem);
  console.log(dim('\nHiçbir şey yazılmadı. Değerleri düzeltip tekrar çalıştır.'));
  process.exit(1);
}

writeEnvLocal(url, key);
console.log('');
ok(`${ENV_LOCAL} yazıldı (git'e girmez).`);

let working = true;
if (args['no-test'] !== true) working = await runChecks(url, key);

printGithubSteps(url, key);
console.log(`\n${bold('Şimdi')}: \`npm run dev\` çalışıyorsa durdurup yeniden başlat. Ana sayfanın altında "Çoklu cihaz açık" yazmalı.`);
console.log(dim('İstediğin zaman tekrar denemek için: npm run supabase:check\n'));
process.exit(working ? 0 : 2);
