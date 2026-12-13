// Shared by supabase-setup.mjs and supabase-check.mjs. Plain Node, no build step.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const ROOT = resolve(import.meta.dirname, '..', '..');
export const ENV_LOCAL = resolve(ROOT, '.env.local');
export const URL_VAR = 'VITE_SUPABASE_URL';
export const KEY_VAR = 'VITE_SUPABASE_ANON_KEY';
const ALT_KEY_VAR = 'VITE_SUPABASE_PUBLISHABLE_KEY';

const tty = process.stdout.isTTY;
const paint = (code) => (text) => (tty ? `\u001b[${code}m${text}\u001b[0m` : text);
export const bold = paint(1);
export const dim = paint(2);
export const green = paint(32);
export const red = paint(31);
export const yellow = paint(33);
export const ok = (text) => console.log(`${green('✓')} ${text}`);
export const fail = (text) => console.log(`${red('✗')} ${text}`);
export const warn = (text) => console.log(`${yellow('!')} ${text}`);

/** `--name value` and `--flag` → { name: 'value', flag: true }. */
export function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const [name, inline] = arg.slice(2).split('=', 2);
    if (inline !== undefined) args[name] = inline;
    else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) args[name] = argv[++i];
    else args[name] = true;
  }
  return args;
}

function parseEnvText(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (match) values[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
  return values;
}

/** What the app would be built with here: process env wins, then .env.local, then .env. */
export function readConfiguredEnv() {
  const fromFiles = {};
  for (const name of ['.env', '.env.local']) {
    const path = resolve(ROOT, name);
    if (existsSync(path)) Object.assign(fromFiles, parseEnvText(readFileSync(path, 'utf8')));
  }
  const pick = (name) => (process.env[name] ?? fromFiles[name] ?? '').trim();
  return { url: pick(URL_VAR), key: pick(KEY_VAR) || pick(ALT_KEY_VAR) };
}

/** Accepts a full URL, a URL with a path pasted from the dashboard, or just the project ref. */
export function normalizeUrl(input) {
  let url = String(input ?? '').trim();
  if (url === '') return '';
  if (/^[a-z0-9]{15,30}$/.test(url)) url = `https://${url}.supabase.co`;
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return url;
  }
}

function isServiceRoleJwt(key) {
  const payload = key.split('.')[1];
  if (!key.startsWith('eyJ') || payload === undefined) return false;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')).role === 'service_role';
  } catch {
    return false;
  }
}

/** The same rules as src/net/config.ts. Returns Turkish problem descriptions. */
export function validate(url, key) {
  const problems = [];
  if (url === '') problems.push('Proje URL\'si boş.');
  else if (!/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url)) {
    problems.push(`"${url}" bir Supabase proje URL'sine benzemiyor. Beklenen: https://xxxxxxxx.supabase.co`);
  }
  if (key === '') problems.push('Anahtar boş.');
  else if (key.startsWith('sb_secret_') || isServiceRoleJwt(key)) {
    problems.push('Bu GİZLİ bir anahtar (secret / service_role). Tarayıcıya gömülen siteye konmaz: "publishable" (sb_publishable_…) ya da "anon" anahtarını kullan. Bu anahtarı bir yere yapıştırdıysan Supabase panelinden yenile.');
  } else if (!key.startsWith('sb_publishable_') && !key.startsWith('eyJ')) {
    problems.push('Anahtar "sb_publishable_…" ya da (eski tip) "eyJ…" ile başlamalı.');
  }
  return problems;
}

/** Write the two variables into .env.local, keeping every other line as it is. */
export function writeEnvLocal(url, key) {
  const lines = existsSync(ENV_LOCAL) ? readFileSync(ENV_LOCAL, 'utf8').split(/\r?\n/) : [];
  const set = (name, value) => {
    const index = lines.findIndex((line) => new RegExp(`^\\s*${name}\\s*=`).test(line));
    if (index === -1) lines.push(`${name}=${value}`);
    else lines[index] = `${name}=${value}`;
  };
  if (lines.length === 0) lines.push('# npm run supabase:setup tarafından yazıldı. Bu dosya git\'e girmez.');
  set(URL_VAR, url);
  set(KEY_VAR, key);
  writeFileSync(ENV_LOCAL, `${lines.join('\n').replace(/\n+$/, '')}\n`);
}

export const maskKey = (key) => (key.length <= 16 ? key : `${key.slice(0, 18)}…${key.slice(-4)}`);

/**
 * A plain HTTPS request with the key: tells "wrong URL" and "wrong key" apart before the
 * WebSocket test, whose failures are much harder to read.
 */
export async function probeHttp(url, key) {
  try {
    const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, signal: AbortSignal.timeout(10_000) });
    if (response.ok) return { state: 'ok' };
    if (response.status === 401 || response.status === 403) return { state: 'bad-key', detail: `HTTP ${response.status}` };
    return { state: 'unknown', detail: `HTTP ${response.status}` };
  } catch (err) {
    const cause = err instanceof Error ? (err.cause?.code ?? err.cause?.message ?? err.message) : String(err);
    return { state: 'unreachable', detail: String(cause) };
  }
}

/**
 * The real test: two clients join a throwaway channel, exactly as two players would, and one
 * sends a broadcast message to the other. Also checks Presence. Uses no database tables.
 */
export async function testRealtime(url, key, timeoutMs = 15_000) {
  const result = { joined: false, broadcast: false, presence: false, error: null, ms: 0 };
  if (typeof WebSocket === 'undefined') {
    result.error = 'no-websocket';
    return result;
  }
  const { createClient } = await import('@supabase/supabase-js');
  const room = `room:SETUP-${Math.random().toString(36).slice(2, 10)}`;
  const started = Date.now();
  const clients = [];
  let sender = null;
  const join = (id) => {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    clients.push(client);
    return client.channel(room, { config: { broadcast: { self: false, ack: false }, presence: { key: id } } });
  };

  try {
    await new Promise((done) => {
      const timer = setTimeout(done, timeoutMs);
      const finishIfComplete = () => {
        if (result.broadcast && result.presence) {
          clearTimeout(timer);
          done();
        }
      };
      const a = join('a');
      const b = join('b');
      let subscribed = 0;

      b.on('broadcast', { event: 'm' }, () => {
        result.broadcast = true;
        finishIfComplete();
      });
      b.on('presence', { event: 'sync' }, () => {
        const here = Object.keys(b.presenceState());
        if (here.includes('a') && here.includes('b')) {
          result.presence = true;
          finishIfComplete();
        }
      });

      const onStatus = (channel, id) => (status, err) => {
        if (status === 'SUBSCRIBED') {
          void channel.track({ id });
          subscribed += 1;
          if (subscribed === 2) {
            result.joined = true;
            const send = () => void a.send({ type: 'broadcast', event: 'm', payload: { hello: 'kıraathane' } });
            send();
            sender = setInterval(send, 700);
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          result.error = `${status}${err?.message ? `: ${err.message}` : ''}`;
          if (!result.joined) {
            clearTimeout(timer);
            done();
          }
        }
      };
      a.subscribe(onStatus(a, 'a'));
      b.subscribe(onStatus(b, 'b'));
    });
  } catch (err) {
    result.error = err instanceof Error ? err.message : String(err);
  } finally {
    if (sender) clearInterval(sender);
    result.ms = Date.now() - started;
    for (const client of clients) {
      try {
        await client.removeAllChannels();
        client.realtime.disconnect();
      } catch {
        // Closing is best effort.
      }
    }
  }
  return result;
}

/** Run both tests and explain the outcome. Returns true when multi-device play will work. */
export async function runChecks(url, key) {
  console.log(dim(`\n${url} deneniyor…`));
  const probe = await probeHttp(url, key);
  if (probe.state === 'unreachable') {
    fail(`Projeye ulaşılamadı (${probe.detail}).`);
    console.log('  • URL\'deki proje referansını kontrol et (Project Settings → Data API → Project URL).');
    console.log('  • Ücretsiz projeler 1 hafta kullanılmayınca duraklatılır: panelden "Restore project" de.');
    console.log('  • Kurumsal ağdaysan supabase.co alan adı engelli olabilir.');
    return false;
  }
  if (probe.state === 'bad-key') {
    fail(`Proje anahtarı kabul etmedi (${probe.detail}).`);
    console.log('  • Anahtar bu projeye mi ait? Project Settings → API Keys → "publishable" anahtarını baştan kopyala.');
    return false;
  }
  if (probe.state === 'ok') ok('Proje URL\'si ve anahtar geçerli.');
  else warn(`HTTP denemesi beklenmedik bir yanıt verdi (${probe.detail}); Realtime ile devam ediliyor.`);

  const rt = await testRealtime(url, key);
  if (rt.error === 'no-websocket') {
    warn(`Bu Node sürümünde (${process.versions.node}) WebSocket yok; Realtime denemesi atlandı.`);
    console.log('  • Node 22+ ile tekrar dene ya da `npm run dev` açıp ana sayfanın altındaki "Bağlantıyı dene"ye bas.');
    return probe.state === 'ok';
  }
  if (rt.joined) ok('Realtime kanalına iki istemci bağlandı.');
  else fail(`Realtime kanalına bağlanılamadı${rt.error ? ` (${rt.error})` : ' (zaman aşımı)'}.`);
  if (rt.joined) {
    if (rt.broadcast) ok(`Broadcast mesajı karşıya ulaştı (${rt.ms} ms).`);
    else fail('Broadcast mesajı karşıya ulaşmadı.');
    if (rt.presence) ok('Presence iki istemciyi de görüyor.');
    else fail('Presence listesi gelmedi.');
  }
  if (rt.joined && rt.broadcast && rt.presence) return true;

  console.log('\nBakılacak yerler:');
  console.log('  • Supabase paneli → Realtime → Settings: "Allow public access" açık olmalı (varsayılan açık).');
  console.log('  • Kurumsal ağ/proxy WebSocket (wss://) bağlantısını kesiyor olabilir: başka bir ağdan dene.');
  console.log('  • Proje yeni açıldıysa bir iki dakika bekleyip `npm run supabase:check` ile tekrar dene.');
  return false;
}

export function printGithubSteps(url, key) {
  console.log(`\n${bold('GitHub Pages için')} (yayındaki site de bu projeyi kullansın diye):`);
  console.log('  Repo → Settings → Secrets and variables → Actions → Variables → "New repository variable":');
  console.log(`    ${URL_VAR} = ${url}`);
  console.log(`    ${KEY_VAR} = ${maskKey(key)}`);
  console.log(dim('  GitHub CLI kuruluysa aynı şey:'));
  console.log(`    gh variable set ${URL_VAR} --body "${url}"`);
  console.log(`    gh variable set ${KEY_VAR} --body "<publishable anahtar>"`);
  console.log(dim('  Sonra Actions → "Deploy to GitHub Pages" → "Run workflow" (ya da main\'e yeni bir push).'));
}
