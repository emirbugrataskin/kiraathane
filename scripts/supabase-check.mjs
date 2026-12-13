#!/usr/bin/env node
// npm run supabase:check
// Tests the Supabase settings the app would be built with (.env.local, .env or the environment).
import { KEY_VAR, URL_VAR, bold, dim, fail, maskKey, normalizeUrl, parseArgs, readConfiguredEnv, runChecks, validate } from './lib/supabase.mjs';

const args = parseArgs(process.argv.slice(2));
const configured = readConfiguredEnv();
const url = normalizeUrl(typeof args.url === 'string' ? args.url : configured.url);
const key = (typeof args.key === 'string' ? args.key : configured.key).trim();

console.log(bold('\nKıraathane × Supabase bağlantı denemesi'));

if (url === '' && key === '') {
  console.log(`\n${URL_VAR} ve ${KEY_VAR} ayarlı değil: uygulama yerel modda çalışır (aynı tarayıcının sekmeleri).`);
  console.log(dim('Kurmak için: npm run supabase:setup\n'));
  process.exit(1);
}

console.log(dim(`URL: ${url || '(boş)'}\nAnahtar: ${key ? maskKey(key) : '(boş)'}`));
const problems = validate(url, key);
if (problems.length > 0) {
  console.log('');
  for (const problem of problems) fail(problem);
  console.log(dim('\nDüzeltmek için: npm run supabase:setup\n'));
  process.exit(1);
}

const working = await runChecks(url, key);
console.log(working ? `\n${bold('Hazır.')} Farklı cihazlardan aynı masaya oturulabilir.\n` : '');
process.exit(working ? 0 : 2);
