import { useEffect } from 'react';
import { playCorrect } from '../../app/sound';
import { Avatar } from '../../ui/Avatar';
import { Countdown, TimeBar } from '../../ui/Countdown';
import { SelectField } from '../../ui/SelectField';
import { normalizeTr } from '../../lib/text';
import { signed } from '../shared/format';
import { DoneList, Faces, Locked, RevealSequence, VotePhase, WritePhase } from '../shared/phases';
import type { PlayerId, PlayerInfo, PlayerScreenProps, StageScreenProps } from '../types';
import { GUESS_POINTS, MAX_FACT_LENGTH, MIN_FACT_LENGTH, OWNER_POINTS, type EkipAction, type EkipKind, type EkipPrivate, type EkipPublic, type EkipSettings } from './logic';
import { WORDS, type EkipWords } from './words';

type Reveal = NonNullable<EkipPublic['reveal']>;

const ORDINALS = ['İlk', 'İkinci', 'Üçüncü'];

/**
 * The fact in quotes: the thing everyone is looking at. A sprint quote comes in a speech bubble
 * that pops in with each new sentence, so the TV reads as "somebody said this".
 */
function Fact({ text, kind = 'facts', large = false, index = 0 }: { text: string; kind?: EkipKind; large?: boolean; index?: number }) {
  const words = <p className={`font-display tracking-[-0.035em] ${large ? 'text-h1' : 'text-h2'}`}>“{text}”</p>;
  if (kind !== 'quotes') return words;
  return (
    <div key={index} className={`speech animate-speech ${large ? 'speech--large' : ''}`}>
      {words}
    </div>
  );
}

/** Step 0: how many picked each player. Step 1: whose it was, who picked whom, the points. */
function RevealBody({ reveal, players, words, me, large = false }: { reveal: Reveal; players: PlayerInfo[]; words: EkipWords; me?: PlayerId; large?: boolean }) {
  const owner = players.find((p) => p.id === reveal.owner);
  const rows = players
    .map((p) => ({ p, count: reveal.tally[p.id] ?? 0, pickers: reveal.guesses ? players.filter((q) => reveal.guesses?.[q.id] === p.id).map((q) => q.id) : [] }))
    .filter((r) => r.count > 0 || r.p.id === reveal.owner)
    .sort((a, b) => b.count - a.count);
  const face = large ? 36 : 28;

  return (
    <div className={`flex flex-col ${large ? 'gap-8' : 'gap-6'}`}>
      {reveal.owner !== null ? (
        <div className="flex flex-col gap-2">
          <span className={large ? 'text-h3 text-[var(--muted)]' : 'label'}>{words.whose}</span>
          <div className="flex items-center gap-4">
            {owner ? (
              <span className="animate-crown inline-flex">
                <Avatar name={owner.name} color={owner.color} size={large ? 72 : 44} />
              </span>
            ) : null}
            <span className={`font-display tracking-[-0.035em] ${large ? 'text-tv' : 'text-h2'}`}>{owner?.name ?? 'Masadan ayrılan biri'}</span>
          </div>
        </div>
      ) : (
        <p className={large ? 'text-h3' : 'font-medium'}>Tahminler kapandı. Bakalım kimin…</p>
      )}
      {rows.length > 0 ? (
        <ol className={`rows ${large ? 'text-lead' : ''}`}>
          {rows.map(({ p, count, pickers }) => (
            <li key={p.id}>
              <Avatar name={p.name} color={p.color} size={face} />
              <span className="min-w-0 flex-1 truncate">
                {p.name}
                {p.id === me ? <span className="text-[var(--muted)]"> (sen)</span> : null}
                {p.id === reveal.owner ? <span className="font-medium"> · sahibi</span> : null}
              </span>
              <Faces ids={pickers} players={players} size={large ? 28 : 20} names={large} />
              <span className="num w-16 shrink-0 text-right">{count} oy</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[var(--muted)]">Kimse tahmin etmedi.</p>
      )}
    </div>
  );
}

function myLine(reveal: Reveal, priv: EkipPrivate | null, me: PlayerId, players: PlayerInfo[], words: EkipWords): string | null {
  if (!priv || reveal.owner === null || !reveal.points || !reveal.guesses) return null;
  const points = reveal.points[me] ?? 0;
  if (reveal.owner === me) {
    const all = Object.values(reveal.guesses);
    if (all.length === 0) return words.nobodyGuessed;
    const wrong = all.filter((g) => g !== me).length;
    return wrong > 0 ? `${wrong} kişi bilemedi: ${signed(points)} puan.` : words.everyoneKnew;
  }
  const mine = reveal.guesses[me];
  if (mine === undefined) return words.noGuess;
  if (mine === reveal.owner) return `Bildin: ${signed(points)} puan.`;
  return `${players.find((p) => p.id === mine)?.name ?? 'Başkası'} dedin, tutmadı.`;
}

export function EkipPlayerScreen({ pub, priv, me, players, dispatch, clock }: PlayerScreenProps<EkipAction, EkipPublic, EkipPrivate>) {
  const inGame = players.filter((p) => p.id in pub.scores);
  const words = WORDS[pub.kind];
  const reveal = pub.reveal;
  const knew = reveal?.owner != null && reveal.guesses?.[me] === reveal.owner;
  useEffect(() => {
    if (knew) playCorrect();
  }, [knew, pub.index]);

  if (pub.phase === 'collect') {
    const fields = Array.from({ length: pub.factsPerPlayer }, (_, i) => ({
      key: `f${i}`,
      label: pub.factsPerPlayer === 1 ? words.singleLabel : `${ORDINALS[i] ?? `${i + 1}.`} ${words.unitLower}`,
      placeholder: words.examples[i % words.examples.length] ?? '',
      maxLength: MAX_FACT_LENGTH,
      minLength: MIN_FACT_LENGTH,
    }));
    return (
      <div className="flex flex-col gap-6">
        <div className="ground-inverse card flex flex-col gap-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-1">
              <p className="label">{words.collectLabel}</p>
              <h1 className="text-h3">{words.writeTitle(pub.factsPerPlayer)}</h1>
            </div>
            <Countdown deadline={pub.deadline} clock={clock} className="shrink-0 text-h3" />
          </div>
          <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
          {priv === null ? (
            <p className="text-[var(--muted)]">Bu oyunu izliyorsun: oyuncular yazıyor.</p>
          ) : priv.facts ? (
            <Locked>{words.sent}</Locked>
          ) : (
            <WritePhase
              fields={fields}
              submitLabel={words.submit(pub.factsPerPlayer)}
              check={(values) => (new Set(Object.values(values).map(normalizeTr)).size < fields.length ? words.duplicate : null)}
              onSubmit={(values) => dispatch({ type: 'facts', texts: fields.map((f) => values[f.key] ?? '') })}
            >
              <p className="text-small text-[var(--muted)]">{words.hint(OWNER_POINTS)}</p>
            </WritePhase>
          )}
        </div>
        <DoneList players={inGame} done={pub.wrote} label="Kimler yazdı" />
      </div>
    );
  }

  const head = (
    <div className="flex items-start justify-between gap-4">
      <p className="label">
        {words.unit} {pub.index + 1}/{pub.total}
      </p>
      {reveal ? null : <Countdown deadline={pub.deadline} clock={clock} className="shrink-0 text-h3" />}
    </div>
  );

  if (reveal) {
    const last = pub.index + 1 >= pub.total;
    const line = myLine(reveal, priv, me, players, words);
    return (
      <div className="flex flex-col gap-6">
        <div className="ground-inverse card flex flex-col gap-6">
          {head}
          <Fact text={pub.fact} kind={pub.kind} index={pub.index} />
          <RevealSequence step={reveal.owner === null ? 0 : 1} total={2}>
            <RevealBody reveal={reveal} players={inGame} words={words} me={me} />
          </RevealSequence>
          {line ? <p className="font-medium">{line}</p> : null}
        </div>
        {reveal.owner !== null && pub.phase === 'reveal' ? (
          <p className="text-center text-muted">
            {last ? 'Sonuçlar' : words.next} <Countdown deadline={pub.deadline} clock={clock} /> sonra.
          </p>
        ) : null}
      </div>
    );
  }

  const candidates = inGame.filter((p) => p.id !== me);
  const picked = players.find((p) => p.id === priv?.guess);
  return (
    <div className="flex flex-col gap-6">
      <div className="ground-inverse card flex flex-col gap-6">
        {head}
        <Fact text={pub.fact} kind={pub.kind} index={pub.index} />
        <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
        {priv === null ? (
          <p className="text-[var(--muted)]">Bu oyunu izliyorsun: tahminleri oyuncular yapıyor.</p>
        ) : priv.isOwner ? (
          <Locked>{words.mine(OWNER_POINTS)}</Locked>
        ) : picked ? (
          <Locked>Tahminin kilitlendi: {picked.name}. Diğerleri bekleniyor.</Locked>
        ) : (
          <VotePhase
            key={pub.index}
            legend={`${words.whose} Doğru tahmin ${GUESS_POINTS} puan.`}
            options={candidates.map((p) => ({
              id: p.id,
              content: (
                <span className="flex items-center gap-3 font-medium">
                  <Avatar name={p.name} color={p.color} size={28} />
                  {p.name}
                </span>
              ),
            }))}
            layout="grid"
            submitLabel="Tahmini kilitle"
            onVote={(player) => dispatch({ type: 'guess', player })}
          />
        )}
      </div>
      <p className="text-center text-muted" role="status">
        <span className="num">
          {pub.answered}/{pub.expected}
        </span>{' '}
        kişi tahmin etti.
      </p>
    </div>
  );
}

export function EkipStageScreen({ pub, players, clock }: StageScreenProps<EkipPublic>) {
  const inGame = players.filter((p) => p.id in pub.scores);
  const words = WORDS[pub.kind];

  if (pub.phase === 'collect') {
    return (
      <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-8">
        <h1 className="text-h2">{words.stageTitle(pub.factsPerPlayer)}</h1>
        <p className="text-h3 text-muted">{words.stageSub}</p>
        <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
        <DoneList players={inGame} done={pub.wrote} label="Kimler yazdı" size="stage" />
      </div>
    );
  }

  if (pub.reveal) {
    return (
      <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-10">
        <Fact text={pub.fact} kind={pub.kind} index={pub.index} large />
        <RevealSequence step={pub.reveal.owner === null ? 0 : 1} total={2}>
          <RevealBody reveal={pub.reveal} players={inGame} words={words} large />
        </RevealSequence>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-10">
      <p className="text-h3 text-muted">{words.whose}</p>
      <Fact text={pub.fact} kind={pub.kind} index={pub.index} large />
      <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
      <p className="text-h3">
        <span className="num">
          {pub.answered}/{pub.expected}
        </span>{' '}
        kişi tahmin etti.
      </p>
    </div>
  );
}

const WRITE_OPTIONS = [60, 90, 120, 180].map((n) => ({ value: n, label: `${n} saniye` }));
const GUESS_OPTIONS = [15, 25, 40, 60].map((n) => ({ value: n, label: `${n} saniye` }));

export function EkipSettingsForm({ value, onChange }: { value: EkipSettings; onChange(v: EkipSettings): void }) {
  const words = WORDS[value.kind];
  const countOptions = [1, 2, 3].map((n) => ({ value: n, label: words.countOption(n) }));
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <SelectField label={words.countLabel} value={value.factsPerPlayer} options={countOptions} onChange={(factsPerPlayer) => onChange({ ...value, factsPerPlayer })} />
      <SelectField label="Yazma süresi" value={value.secondsToWrite} options={WRITE_OPTIONS} onChange={(secondsToWrite) => onChange({ ...value, secondsToWrite })} />
      <SelectField label="Tahmin süresi" value={value.secondsToGuess} options={GUESS_OPTIONS} onChange={(secondsToGuess) => onChange({ ...value, secondsToGuess })} />
    </div>
  );
}
