import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import '@fontsource/anton/400.css';
import { ImageError, shareImage, shrinkImage } from '../../app/images';
import { playCorrect } from '../../app/sound';
import { Countdown, TimeBar } from '../../ui/Countdown';
import { SelectField } from '../../ui/SelectField';
import { signed } from '../shared/format';
import { DoneList, Faces, Locked, VotePhase, WritePhase } from '../shared/phases';
import type { PlayerId, PlayerInfo, PlayerScreenProps, StageScreenProps } from '../types';
import { MAX_CAPTION_LENGTH, VOTE_POINTS, WINNER_BONUS, type ImageMode, type MemeAction, type MemePrivate, type MemePublic, type MemePublicEntry, type MemeSettings, type MemeWinner } from './logic';
import { downloadMeme } from './meme';
import { MemeCanvas } from './MemeCanvas';

const nameOf = (id: PlayerId | null, players: readonly PlayerInfo[]): string => players.find((p) => p.id === id)?.name ?? 'Masadan ayrılan biri';

/** Collecting: pick a file, see it shrunk, send it. Or say you have none. */
function UploadForm({ dispatch }: { dispatch(action: MemeAction): void }) {
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<{ blob: Blob; preview: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const url = picked?.preview;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [picked]);

  const fail = (err: unknown) => {
    setProblem(err instanceof ImageError ? err.message : 'Görsel hazırlanamadı. Başka bir dosya dene.');
    setBusy(false);
  };

  const choose = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setProblem(null);
    shrinkImage(file).then((blob) => {
      setPicked({ blob, preview: URL.createObjectURL(blob) });
      setBusy(false);
    }, fail);
  };

  const send = () => {
    if (!picked) return;
    setBusy(true);
    setProblem(null);
    // On success the host's answer replaces this form, so `busy` stays on until then.
    shareImage(picked.blob, 'memes').then((url) => dispatch({ type: 'upload', url }), fail);
  };

  return (
    <div className="flex flex-col gap-6">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={choose} />
      {picked ? <img src={picked.preview} alt="Seçtiğin görselin önizlemesi" className="max-h-80 w-full rounded-sm bg-[var(--line)] object-contain" /> : null}
      {problem ? (
        <p className="field__error" role="alert">
          {problem}
        </p>
      ) : null}
      <div className="btn-row">
        {picked ? (
          <button type="button" className="btn btn--primary" disabled={busy} onClick={send}>
            {busy ? 'Gönderiliyor…' : 'Bu görseli gönder'}
          </button>
        ) : (
          <button type="button" className="btn btn--primary" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? 'Hazırlanıyor…' : 'Görsel seç'}
          </button>
        )}
        {picked ? (
          <button type="button" className="btn btn--secondary" disabled={busy} onClick={() => input.current?.click()}>
            Başka görsel seç
          </button>
        ) : null}
        <button type="button" className="btn btn--secondary" disabled={busy} onClick={() => dispatch({ type: 'noUpload' })}>
          Görselim yok, geç
        </button>
      </div>
      <p className="text-small text-[var(--muted)]">
        JPG, PNG ya da WebP. Görsel tarayıcında küçültülür ve masadaki herkese gösterilir: iş yerine uygun bir şey seç.
      </p>
    </div>
  );
}

/** A meme with what it earned underneath: used in the reveal on seats and on the TV. */
function ResultCard({ entry, pub, players, me, large = false }: { entry: MemePublicEntry; pub: MemePublic; players: PlayerInfo[]; me?: PlayerId; large?: boolean }) {
  const image = pub.images[entry.image];
  const votes = entry.voters?.length ?? 0;
  const won = pub.reveal?.winners.includes(entry.id) === true;
  const points = entry.author !== null ? (pub.reveal?.points[entry.author] ?? 0) : 0;
  return (
    <figure className="flex flex-col gap-2">
      {image ? <MemeCanvas image={image} caption={entry} maxHeight={large ? 'calc(100vh - 19rem)' : undefined} /> : null}
      <figcaption className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${large ? 'text-lead' : 'text-small'}`}>
        <span className="font-medium">
          {nameOf(entry.author, players)}
          {entry.author === me ? <span className="text-[var(--muted)]"> (sen)</span> : null}
        </span>
        {won ? <span className="font-medium">· turun birincisi</span> : null}
        <span className="flex-1" />
        <Faces ids={entry.voters ?? []} players={players} size={large ? 28 : 20} names={large} />
        <span className="num">
          {votes} oy{points > 0 ? ` · ${signed(points)}` : ''}
        </span>
      </figcaption>
    </figure>
  );
}

/** Entries of the round, most votes first. */
const ranked = (entries: readonly MemePublicEntry[]): MemePublicEntry[] => [...entries].sort((a, b) => (b.voters?.length ?? 0) - (a.voters?.length ?? 0));

export function MemePlayerScreen({ pub, priv, me, players, dispatch, clock }: PlayerScreenProps<MemeAction, MemePublic, MemePrivate>) {
  const inGame = players.filter((p) => p.id in pub.scores);
  const iWon = pub.reveal?.winners.some((id) => pub.entries.find((e) => e.id === id)?.author === me) === true;
  useEffect(() => {
    if (iWon) playCorrect();
  }, [iWon, pub.round]);

  const head = (title: string, timed = true) => (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="label">{pub.phase === 'collect' ? 'Görsel toplama' : `Tur ${pub.round + 1}/${pub.rounds}`}</p>
        <h1 className="text-h3">{title}</h1>
      </div>
      {timed ? <Countdown deadline={pub.deadline} clock={clock} className="shrink-0 text-h3" /> : null}
    </div>
  );

  if (pub.phase === 'collect') {
    return (
      <div className="flex flex-col gap-6">
        <div className="ground-inverse card flex flex-col gap-6">
          {head('Altına yazı yazılacak bir görsel yükle')}
          <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
          {priv === null ? (
            <p className="text-[var(--muted)]">Bu oyunu izliyorsun: görselleri oyuncular yüklüyor.</p>
          ) : priv.handedIn ? (
            <Locked>
              Tamam. Şu ana kadar <span className="num">{pub.uploads}</span> görsel geldi; diğerleri bekleniyor.
            </Locked>
          ) : (
            <UploadForm dispatch={dispatch} />
          )}
        </div>
        <DoneList players={inGame} done={pub.handedIn} label="Kimler hazır" />
      </div>
    );
  }

  if (pub.reveal) {
    const last = pub.round + 1 >= pub.rounds;
    const entries = ranked(pub.entries);
    const mine = entries.find((e) => e.author === me);
    const myPoints = pub.reveal.points[me] ?? 0;
    return (
      <div className="flex flex-col gap-6">
        <div key={pub.round} className="ground-inverse card flex animate-enter flex-col gap-6">
          {head(entries.length === 0 ? 'Bu turda kimse yazmadı' : pub.reveal.winners.length === 0 ? 'Bu turda oy çıkmadı' : 'Turun sonucu', false)}
          {priv && mine ? (
            <p className="font-medium">
              {iWon ? 'Turun birincisi sensin. ' : ''}
              Meme’in {mine.voters?.length ?? 0} oy aldı{myPoints > 0 ? `: ${signed(myPoints)} puan.` : '.'}
            </p>
          ) : null}
          <div className="grid gap-6 sm:grid-cols-2">
            {entries.map((e) => (
              <ResultCard key={e.id} entry={e} pub={pub} players={players} me={me} />
            ))}
          </div>
        </div>
        {pub.phase === 'reveal' ? (
          <p className="text-center text-muted">
            {last ? 'Sonuçlar' : 'Sıradaki tur'} <Countdown deadline={pub.deadline} clock={clock} /> sonra.
          </p>
        ) : null}
      </div>
    );
  }

  if (pub.phase === 'vote') {
    const picked = pub.entries.find((e) => e.id === priv?.vote);
    const canVote = pub.entries.some((e) => e.id !== priv?.own);
    const memes = pub.entries.map((e) => {
      const image = pub.images[e.image];
      return { id: e.id, own: e.id === priv?.own, node: image ? <MemeCanvas image={image} caption={e} /> : null };
    });
    return (
      <div className="flex flex-col gap-6">
        <div className="ground-inverse card flex flex-col gap-6">
          {head(pub.style === 'sprint' ? 'Sprintin en iyi altyazısı hangisi?' : 'En iyi meme hangisi?')}
          <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
          {priv !== null && !picked && canVote ? (
            <VotePhase
              key={pub.round}
              legend={`Favorine oy ver. Oy başına ${VOTE_POINTS}, turun birincisine ${WINNER_BONUS} puan daha.`}
              options={memes.map((m) => ({ id: m.id, content: m.node, disabled: m.own, ...(m.own ? { note: 'Senin meme’in' } : {}) }))}
              layout="grid"
              submitLabel="Oyu kilitle"
              onVote={(entry) => dispatch({ type: 'vote', entry })}
            />
          ) : (
            <>
              {priv === null ? null : picked ? <Locked>Oyun kilitlendi. Diğerleri bekleniyor.</Locked> : <Locked>Oy verebileceğin başka meme yok. Diğerleri oyluyor.</Locked>}
              <div className="grid gap-3 sm:grid-cols-2">
                {memes.map((m) => (
                  <div key={m.id} className={m.id === picked?.id ? 'rounded-sm outline-2 outline-offset-2 outline-[var(--action)]' : ''}>
                    {m.node}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
        <DoneList players={inGame} done={pub.voted} label="Kimler oy verdi" />
      </div>
    );
  }

  const image = priv?.image ?? pub.image;
  const sprint = pub.style === 'sprint';
  return (
    <div className="flex flex-col gap-6">
      <div className="ground-inverse card flex flex-col gap-6">
        {head(sprint ? 'Bu görsele sprintten bir anı yaz' : pub.imageMode === 'same' ? 'Bu görsele yazı yaz' : 'Senin görseline yazı yaz')}
        <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
        {priv === null ? (
          image ? (
            <MemeCanvas image={image} caption={{ top: '', bottom: '' }} />
          ) : (
            <p className="text-[var(--muted)]">Bu oyunu izliyorsun: herkes kendi görseline yazıyor.</p>
          )
        ) : priv.caption && image ? (
          <>
            <MemeCanvas image={image} caption={priv.caption} />
            <Locked>Meme’in hazır. Diğerleri bekleniyor.</Locked>
          </>
        ) : priv.caption ? (
          <Locked>Meme’in hazır. Diğerleri bekleniyor.</Locked>
        ) : image && sprint ? (
          <WritePhase
            key={pub.round}
            fields={[{ key: 'bottom', label: 'Altyazı', placeholder: 'Cuma 17:59, prod deploy', maxLength: MAX_CAPTION_LENGTH, minLength: 3 }]}
            submitLabel="Altyazıyı gönder"
            preview={(values) => <MemeCanvas image={image} caption={{ top: '', bottom: values.bottom ?? '' }} />}
            onSubmit={(values) => dispatch({ type: 'caption', top: '', bottom: values.bottom ?? '' })}
          >
            <p className="text-small text-[var(--muted)]">Sprintte gerçekten yaşanan bir şey olsun. Kazanan altyazı retro panosunun açıklaması olur.</p>
          </WritePhase>
        ) : image ? (
          <WritePhase
            key={pub.round}
            fields={[
              { key: 'top', label: 'Üst yazı', placeholder: 'Pazartesi sabahı', maxLength: MAX_CAPTION_LENGTH, minLength: 0 },
              { key: 'bottom', label: 'Alt yazı', placeholder: 'Cuma akşamı deploy', maxLength: MAX_CAPTION_LENGTH, minLength: 0 },
            ]}
            submitLabel="Meme’i gönder"
            preview={(values) => <MemeCanvas image={image} caption={{ top: values.top ?? '', bottom: values.bottom ?? '' }} />}
            onSubmit={(values) => dispatch({ type: 'caption', top: values.top ?? '', bottom: values.bottom ?? '' })}
          >
            <p className="text-small text-[var(--muted)]">İki satırdan biri boş kalabilir. Gönderdikten sonra değiştirilemez.</p>
          </WritePhase>
        ) : (
          <p className="text-[var(--muted)]">Görselin hazırlanıyor…</p>
        )}
      </div>
      <DoneList players={inGame} done={pub.wrote} label="Kimler yazdı" />
    </div>
  );
}

export function MemeStageScreen({ pub, players, clock }: StageScreenProps<MemePublic>) {
  const inGame = players.filter((p) => p.id in pub.scores);

  if (pub.phase === 'collect') {
    return (
      <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-8">
        <h1 className="text-h2">Oyuncular altına yazı yazılacak görseller yüklüyor</h1>
        <p className="text-h3 text-muted">
          Şu ana kadar <span className="num">{pub.uploads}</span> görsel geldi. Yüklenmeyenlerin yerine hazır şablonlar gelir.
        </p>
        <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
        <DoneList players={inGame} done={pub.handedIn} label="Kimler hazır" size="stage" />
      </div>
    );
  }

  if (pub.reveal) {
    const entries = ranked(pub.entries);
    const winners = entries.filter((e) => pub.reveal?.winners.includes(e.id));
    const rest = entries.filter((e) => !winners.includes(e));
    if (entries.length === 0) return <h1 className="text-h2">Bu turda kimse yazmadı.</h1>;
    return (
      <div key={pub.round} className="grid animate-enter gap-10 lg:grid-cols-12 lg:gap-6">
        <div className="flex flex-col gap-6 lg:col-span-7">
          <h1 className="text-h2">{winners.length === 0 ? 'Bu turda oy çıkmadı' : winners.length === 1 ? 'Turun birincisi' : 'Birincilik paylaşıldı'}</h1>
          <div className={winners.length > 1 ? 'grid gap-6 sm:grid-cols-2' : ''}>
            {(winners.length > 0 ? winners : entries.slice(0, 1)).map((e) => (
              <ResultCard key={e.id} entry={e} pub={pub} players={players} large />
            ))}
          </div>
        </div>
        <div className={`grid content-start gap-6 lg:col-span-5 ${entries.length > 9 ? 'sm:grid-cols-4' : entries.length > 5 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          {(winners.length > 0 ? rest : entries.slice(1)).map((e) => (
            <ResultCard key={e.id} entry={e} pub={pub} players={players} />
          ))}
        </div>
      </div>
    );
  }

  if (pub.phase === 'vote') {
    // Everything has to fit on one shared screen: pick the grid that leaves each meme largest,
    // then cap the height so the rows never run off the bottom.
    const count = pub.entries.length;
    const columns = count <= 3 ? Math.max(2, count) : count === 4 ? 2 : count <= 6 ? 3 : count <= 8 ? 4 : count <= 10 ? 5 : count <= 12 ? 4 : count <= 15 ? 5 : 6;
    const rows = Math.ceil(count / columns);
    const maxHeight = `calc((100vh - 22rem - ${rows - 1}rem) / ${rows})`;
    // Narrow the grid to what 4:3 pictures of that height need, so the memes sit together.
    const maxWidth = `calc(${maxHeight} * ${(columns * 4) / 3} + ${columns - 1}rem)`;
    return (
      <div className="flex flex-col gap-8">
        <div className="flex items-baseline justify-between gap-6">
          <h1 className="text-h2">{pub.style === 'sprint' ? 'Sprintin en iyi altyazısı hangisi?' : 'En iyi meme hangisi?'}</h1>
          <p className="text-h3 text-muted">Herkes kendi ekranından oy veriyor.</p>
        </div>
        <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
        <div className="mx-auto grid w-full items-center gap-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, maxWidth }}>
          {pub.entries.map((e) => {
            const image = pub.images[e.image];
            return image ? (
              <div key={e.id} className="animate-pop">
                <MemeCanvas image={image} caption={e} maxHeight={maxHeight} />
              </div>
            ) : null;
          })}
        </div>
        <DoneList players={inGame} done={pub.voted} label="Kimler oy verdi" size="stage" />
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-6">
      <div className="lg:col-span-7">{pub.image ? <MemeCanvas image={pub.image} caption={{ top: '', bottom: '' }} /> : <h1 className="text-h2">Herkesin önünde başka bir görsel var</h1>}</div>
      <div className="flex flex-col gap-8 lg:col-span-5">
        <p className="text-h3">
          {pub.style === 'sprint'
            ? 'Herkes bu görsele sprintte yaşadığı bir olayı altyazı olarak yazıyor.'
            : pub.image
              ? 'Herkes bu görsele bir üst, bir alt yazı yazıyor.'
              : 'Herkes kendi görseline bir üst, bir alt yazı yazıyor.'}
        </p>
        <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
        <DoneList players={inGame} done={pub.wrote} label="Kimler yazdı" size="stage" />
      </div>
    </div>
  );
}

function GalleryItem({ meme, players, stage }: { meme: MemeWinner; players: PlayerInfo[]; stage: boolean }) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const author = nameOf(meme.author, players);
  const save = () => {
    setState('busy');
    downloadMeme(meme.image, meme, `kiraathane-meme-tur-${meme.round + 1}.png`).then(
      () => setState('idle'),
      () => setState('failed'),
    );
  };
  return (
    <figure className="flex flex-col gap-2">
      <MemeCanvas image={meme.image} caption={meme} />
      <figcaption className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${stage ? 'text-lead' : 'text-small'}`}>
        <span className="font-medium">
          Tur {meme.round + 1} · {author}
        </span>
        <span className="num text-[var(--muted)]">{meme.votes} oy</span>
        <span className="flex-1" />
        {stage ? null : (
          <button type="button" className="btn btn--secondary btn--sm" disabled={state === 'busy'} onClick={save}>
            {state === 'busy' ? 'Hazırlanıyor…' : 'PNG indir'}
          </button>
        )}
      </figcaption>
      {state === 'failed' ? (
        <p className="field__error" role="alert">
          İndirilemedi. Görsele sağ tıklayıp “Resmi farklı kaydet” ile alabilirsin.
        </p>
      ) : null}
    </figure>
  );
}

/** After the game: the winning meme of every round, to keep. */
export function MemeSummary({ pub, players, stage }: { pub: MemePublic; players: PlayerInfo[]; stage: boolean }) {
  if (pub.gallery.length === 0) return null;
  if (pub.style === 'sprint') return <SprintCapsSummary pub={pub} players={players} stage={stage} />;
  return (
    <section className={stage ? 'flex flex-col gap-6' : 'card flex flex-col gap-4'} aria-labelledby="meme-gallery">
      <h2 id="meme-gallery" className="text-h3">
        Turların birincileri
      </h2>
      <div className={`grid gap-6 ${stage ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {pub.gallery.map((meme, i) => (
          <GalleryItem key={`${meme.round}-${i}`} meme={meme} players={players} stage={stage} />
        ))}
      </div>
    </section>
  );
}

/**
 * Sprint Caps'i's ending: the winning caption types itself in and a "Retroya!" stamp lands on
 * the picture. The caption is what goes into the retro board's description, so it copies in one
 * press; the picture downloads like any meme.
 */
function SprintCapsSummary({ pub, players, stage }: { pub: MemePublic; players: PlayerInfo[]; stage: boolean }) {
  const best = [...pub.gallery].sort((a, b) => b.votes - a.votes)[0];
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');
  const [saving, setSaving] = useState<'idle' | 'busy' | 'failed'>('idle');
  if (!best) return null;
  const text = best.bottom;
  const copy = () => {
    navigator.clipboard.writeText(text).then(
      () => setCopied('done'),
      () => setCopied('failed'),
    );
  };
  const save = () => {
    setSaving('busy');
    downloadMeme(best.image, best, 'kiraathane-sprint-capsi.png').then(
      () => setSaving('idle'),
      () => setSaving('failed'),
    );
  };
  return (
    <section className={stage ? 'flex flex-col gap-6' : 'card flex flex-col gap-4'} aria-labelledby="sprint-caps">
      <h2 id="sprint-caps" className="text-h3">
        Retronun açıklaması
      </h2>
      <div className={`grid items-center gap-6 ${stage ? 'lg:grid-cols-12' : 'sm:grid-cols-2'}`}>
        <div className={`relative ${stage ? 'lg:col-span-7' : ''}`}>
          <MemeCanvas image={best.image} caption={best} {...(stage ? { maxHeight: '34vh' } : {})} />
          <span className="stamp animate-stamp" aria-hidden="true">
            Retroya!
          </span>
        </div>
        <div className={`flex flex-col gap-4 ${stage ? 'lg:col-span-5' : ''}`}>
          <p className={`font-display tracking-[-0.035em] ${stage ? 'text-h2' : 'text-h3'}`}>
            <span className="animate-type">“{text}”</span>
          </p>
          <p className={stage ? 'text-lead text-muted' : 'text-small text-[var(--muted)]'}>
            {nameOf(best.author, players)} · <span className="num">{best.votes}</span> oy
          </p>
          {stage ? null : (
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn btn--primary btn--sm" onClick={copy}>
                {copied === 'done' ? 'Kopyalandı' : 'Altyazıyı kopyala'}
              </button>
              <button type="button" className="btn btn--secondary btn--sm" disabled={saving === 'busy'} onClick={save}>
                {saving === 'busy' ? 'Hazırlanıyor…' : 'PNG indir'}
              </button>
            </div>
          )}
          {copied === 'failed' ? (
            <p className="field__error" role="alert">
              Kopyalanamadı. Altyazıyı seçip elle kopyalayabilirsin.
            </p>
          ) : null}
          {saving === 'failed' ? (
            <p className="field__error" role="alert">
              İndirilemedi. Görsele sağ tıklayıp “Resmi farklı kaydet” ile alabilirsin.
            </p>
          ) : null}
          {stage ? null : <p className="text-small text-[var(--muted)]">Retro panosunda başlığın altındaki açıklama alanına yapıştır.</p>}
        </div>
      </div>
    </section>
  );
}

const ROUND_OPTIONS = [1, 2, 3, 4, 5].map((n) => ({ value: n, label: `${n} tur` }));
const WRITE_OPTIONS = [45, 60, 75, 90, 120].map((n) => ({ value: n, label: `${n} saniye` }));
const VOTE_OPTIONS = [20, 30, 40, 60].map((n) => ({ value: n, label: `${n} saniye` }));
const MODE_OPTIONS: { value: ImageMode; label: string }[] = [
  { value: 'same', label: 'Herkese aynı görsel' },
  { value: 'different', label: 'Herkese farklı görsel' },
];
const UPLOAD_OPTIONS = [
  { value: 'off', label: 'Sadece hazır şablonlar' },
  { value: 'on', label: 'Oyuncular da görsel yüklesin' },
];

export function MemeSettingsForm({ value, onChange }: { value: MemeSettings; onChange(v: MemeSettings): void }) {
  if (value.style === 'sprint') {
    return (
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField label="Tur sayısı" value={value.rounds} options={ROUND_OPTIONS.slice(0, 3)} onChange={(rounds) => onChange({ ...value, rounds })} />
        <SelectField label="Yazma süresi" value={value.secondsToWrite} options={WRITE_OPTIONS} onChange={(secondsToWrite) => onChange({ ...value, secondsToWrite })} />
        <SelectField label="Oylama süresi" value={value.secondsToVote} options={VOTE_OPTIONS} onChange={(secondsToVote) => onChange({ ...value, secondsToVote })} />
      </div>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField label="Tur sayısı" value={value.rounds} options={ROUND_OPTIONS} onChange={(rounds) => onChange({ ...value, rounds })} />
      <SelectField label="Görsel dağıtımı" value={value.imageMode} options={MODE_OPTIONS} onChange={(imageMode) => onChange({ ...value, imageMode })} />
      <SelectField label="Yazma süresi" value={value.secondsToWrite} options={WRITE_OPTIONS} onChange={(secondsToWrite) => onChange({ ...value, secondsToWrite })} />
      <SelectField label="Oylama süresi" value={value.secondsToVote} options={VOTE_OPTIONS} onChange={(secondsToVote) => onChange({ ...value, secondsToVote })} />
      <SelectField label="Görseller" value={value.uploads ? 'on' : 'off'} options={UPLOAD_OPTIONS} onChange={(v) => onChange({ ...value, uploads: v === 'on' })} />
    </div>
  );
}
