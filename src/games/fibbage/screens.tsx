import { useEffect } from 'react';
import { OkeyHeart } from '../../ui/okey';
import { okeyTone } from '../../ui/okeyTone';
import { CayMoment } from '../../ui/CayMoment';
import { playCorrect } from '../../app/sound';
import { Avatar } from '../../ui/Avatar';
import { Countdown, TimeBar } from '../../ui/Countdown';
import { SelectField } from '../../ui/SelectField';
import { namesOf, signed } from '../shared/format';
import { DoneList, Faces, Locked, RevealSequence, VotePhase, WritePhase } from '../shared/phases';
import type { PlayerId, PlayerInfo, PlayerScreenProps, StageScreenProps } from '../types';
import { BLANK, MAX_ANSWER_LENGTH } from './content';
import {
  FOOL_POINTS,
  TRUTH_POINTS,
  type FibbageAction,
  type FibbageCategory,
  type FibbagePrivate,
  type FibbagePublic,
  type FibbageRevealStep,
  type FibbageSettings,
} from './logic';

/** The fact with its blank: an empty line while it is a secret, the word once it is known. */
function Prompt({ text, fill }: { text: string; fill?: string | undefined }) {
  const [before = '', after = ''] = text.split(BLANK);
  return (
    <>
      {before}
      {fill !== undefined ? (
        <span className="underline decoration-[var(--action)] decoration-2 underline-offset-4">{fill}</span>
      ) : (
        <span className="inline-block w-[4.5em] translate-y-[-0.15em] border-b-2 border-current align-baseline" role="img" aria-label="boşluk" />
      )}
      {after}
    </>
  );
}

const truthOf = (pub: FibbagePublic): FibbageRevealStep | undefined => pub.reveal?.steps.find((s) => s.truth);

function authorLine(step: FibbageRevealStep, players: PlayerInfo[]): string {
  if (step.authors.length === 0) return 'Kıraathane’nin hazır yalanı';
  return `Yazan: ${namesOf(step.authors, players)}`;
}

/** One opened option: a lie with its author and victims, or the truth with who found it. */
function StepCard({ step, players, large = false }: { step: FibbageRevealStep; players: PlayerInfo[]; large?: boolean }) {
  const face = large ? 44 : 28;
  return (
    <div className={`flex flex-col ${large ? 'gap-6' : 'gap-4'}`}>
      <div className="flex flex-col gap-1">
        <p className={large ? 'text-h3 text-[var(--muted)]' : 'label'}>{step.truth ? 'Gerçek' : 'Yalan'}</p>
        <p className={`font-display tracking-[-0.035em] ${large ? 'text-tv' : 'text-h2'}`}>{step.text}</p>
      </div>
      {step.truth ? null : <p className={large ? 'text-h3' : 'font-medium'}>{authorLine(step, players)}</p>}
      <div className={`flex flex-wrap items-center gap-3 ${large ? 'text-h3' : ''}`}>
        {step.voters.length > 0 ? (
          <>
            <span>{step.truth ? 'Bulanlar' : 'Kananlar'}</span>
            <Faces ids={step.voters} players={players} size={face} names={large} />
            <span className="num">
              {step.truth
                ? `${signed(TRUTH_POINTS)}`
                : step.authors.length > 0
                  ? `${signed(FOOL_POINTS * step.voters.length)}`
                  : ''}
            </span>
          </>
        ) : (
          <span className="text-[var(--muted)]">{step.truth ? 'Gerçeği kimse bulamadı.' : 'Kimse kanmadı.'}</span>
        )}
      </div>
    </div>
  );
}

function PointRows({ points, players, me, large = false }: { points: Record<PlayerId, number>; players: PlayerInfo[]; me?: PlayerId; large?: boolean }) {
  const rows = players
    .filter((p) => (points[p.id] ?? 0) !== 0)
    .map((p) => ({ p, n: points[p.id] ?? 0 }))
    .sort((a, b) => b.n - a.n);
  if (rows.length === 0) return <p className="text-[var(--muted)]">Bu turda kimse puan alamadı.</p>;
  return (
    <ol className={`rows ${large ? 'text-lead' : ''}`}>
      {rows.map(({ p, n }) => (
        <li key={p.id}>
          <Avatar name={p.name} color={p.color} size={large ? 36 : 28} />
          <span className="min-w-0 flex-1 truncate">
            {p.name}
            {p.id === me ? <span className="text-[var(--muted)]"> (sen)</span> : null}
          </span>
          <span className="num">{signed(n)}</span>
        </li>
      ))}
    </ol>
  );
}

/** What happened to me this round, in one sentence. */
function myLine(pub: FibbagePublic, priv: FibbagePrivate | null, me: PlayerId, players: PlayerInfo[]): string | null {
  const reveal = pub.reveal;
  if (!priv || !reveal || reveal.points === null) return null;
  const parts: string[] = [];
  const picked = reveal.steps.find((s) => s.voters.includes(me));
  if (picked?.truth) parts.push('Gerçeği buldun.');
  else if (picked) parts.push(picked.authors.length > 0 ? `${namesOf(picked.authors, players)} seni kandırdı.` : 'Hazır yalana kandın.');
  else parts.push('Bu turda seçim yapmadın.');
  const fooled = reveal.steps.find((s) => s.authors.includes(me))?.voters.length ?? 0;
  if (fooled > 0) parts.push(`Yalanına ${fooled} kişi kandı.`);
  const total = reveal.points[me] ?? 0;
  parts.push(total > 0 ? `Bu tur ${signed(total)} puan.` : 'Bu tur puan yok.');
  return parts.join(' ');
}

export function FibbagePlayerScreen({ pub, priv, me, players, dispatch, clock }: PlayerScreenProps<FibbageAction, FibbagePublic, FibbagePrivate>) {
  const inGame = players.filter((p) => p.id in pub.scores);
  const reveal = pub.reveal;
  const truth = truthOf(pub);
  const found = truth?.voters.includes(me) === true;
  useEffect(() => {
    if (found) playCorrect();
  }, [found, pub.round]);

  const header = (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="label">
          Tur {pub.round + 1}/{pub.rounds}
        </p>
        <h1 className="text-h3">
          <Prompt text={pub.prompt} fill={truth?.text} />
        </h1>
      </div>
      {reveal ? null : <Countdown deadline={pub.deadline} clock={clock} className="shrink-0 text-h3" />}
    </div>
  );

  if (reveal) {
    const current = reveal.steps[reveal.steps.length - 1];
    const line = myLine(pub, priv, me, players);
    const last = pub.round + 1 >= pub.rounds;
    return (
      <div className="flex flex-col gap-6">
        <div className="ground-inverse card flex flex-col gap-6">
          {header}
          {current ? (
            <RevealSequence step={reveal.steps.length - 1} total={reveal.total}>
              <StepCard step={current} players={players} />
            </RevealSequence>
          ) : null}
          {reveal.points ? (
            <>
              {priv ? <CayMoment key={`t${pub.round}`} win={found} /> : null}
              {line ? <p className="font-medium">{line}</p> : null}
              <PointRows points={reveal.points} players={players} me={me} />
            </>
          ) : null}
        </div>
        {reveal.points && pub.phase === 'reveal' ? (
          <p className="text-center text-muted">
            {last ? 'Sonuçlar' : 'Sıradaki tur'} <Countdown deadline={pub.deadline} clock={clock} /> sonra.
          </p>
        ) : null}
      </div>
    );
  }

  if (pub.phase === 'vote') {
    const options = pub.options.map((o) => ({
      id: o.id,
      content: o.text,
      disabled: o.id === priv?.own,
      ...(o.id === priv?.own ? { note: 'Senin yalanın' } : {}),
    }));
    const picked = pub.options.find((o) => o.id === priv?.vote);
    return (
      <div className="flex flex-col gap-6">
        <div className="ground-inverse card flex flex-col gap-6">
          {header}
          <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
          {priv === null ? (
            <ul className="rows">
              {pub.options.map((o) => (
                <li key={o.id} className="font-medium">
                  {o.text}
                </li>
              ))}
            </ul>
          ) : picked ? (
            <Locked>Seçimin kilitlendi: {picked.text}. Diğerleri bekleniyor.</Locked>
          ) : (
            <VotePhase key={pub.round} legend="Hangisi gerçek? Bir taş çek." layout="okey" submitLabel="Taşı at!" options={options} onVote={(option) => dispatch({ type: 'vote', option })} />
          )}
        </div>
        <DoneList players={inGame} done={pub.voted} label="Kimler seçti" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="ground-inverse card flex flex-col gap-6">
        {header}
        <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
        {priv === null ? (
          <p className="text-[var(--muted)]">Bu oyunu izliyorsun: yalanları oyuncular yazıyor.</p>
        ) : priv.lie !== null ? (
          <Locked>Yalanın yazıldı: {priv.lie}. Diğerleri bekleniyor.</Locked>
        ) : (
          <WritePhase
            key={pub.round}
            fields={[{ key: 'lie', label: 'Boşluğa inandırıcı bir yalan yaz', placeholder: 'Diğerleri buna kanmalı', maxLength: MAX_ANSWER_LENGTH }]}
            submitLabel="Yalanı gönder"
            problem={priv.refused > 0 ? 'Bu çok doğru, başka bir şey yaz.' : null}
            problemKey={priv.refused}
            onSubmit={(values) => dispatch({ type: 'lie', text: values.lie ?? '' })}
          />
        )}
      </div>
      <DoneList players={inGame} done={pub.wrote} label="Kimler yazdı" />
    </div>
  );
}

export function FibbageStageScreen({ pub, players, clock }: StageScreenProps<FibbagePublic>) {
  const inGame = players.filter((p) => p.id in pub.scores);
  const reveal = pub.reveal;
  const truth = truthOf(pub);

  if (reveal) {
    const current = reveal.steps[reveal.steps.length - 1];
    return (
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-6">
        <div className="flex flex-col gap-8 lg:col-span-8">
          <p className="text-h3 text-muted">
            <Prompt text={pub.prompt} fill={truth?.text} />
          </p>
          {current ? (
            <RevealSequence step={reveal.steps.length - 1} total={reveal.total}>
              <StepCard step={current} players={players} large />
            </RevealSequence>
          ) : null}
        </div>
        {reveal.points ? (
          <div className="animate-enter lg:col-span-4">
            <div className="ground-inverse card">
              <PointRows points={reveal.points} players={players} large />
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-8">
      <h1 className="text-h2">
        <Prompt text={pub.prompt} />
      </h1>
      <TimeBar startedAt={pub.startedAt} deadline={pub.deadline} clock={clock} />
      {pub.phase === 'vote' ? (
        <>
          <ul className="okey-rack grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
            {pub.options.map((o, i) => (
              <li key={o.id} className={`okey okey-choice okey--${okeyTone(i)} animate-pop`} style={{ animationDelay: `${i * 90}ms`, cursor: 'default' }}>
                <span className="okey__face" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="okey-choice__text font-display text-h3">{o.text}</span>
                <span className="okey__dimple" aria-hidden="true">
                  <OkeyHeart />
                </span>
              </li>
            ))}
          </ul>
          <p className="text-h3 text-muted">Hangisi gerçek? Herkes kendi ekranından seçiyor.</p>
          <DoneList players={inGame} done={pub.voted} label="Kimler seçti" size="stage" />
        </>
      ) : (
        <>
          <p className="text-h3 text-muted">Herkes boşluğa inandırıcı bir yalan yazıyor.</p>
          <DoneList players={inGame} done={pub.wrote} label="Kimler yazdı" size="stage" />
        </>
      )}
    </div>
  );
}

const ROUND_OPTIONS = [3, 5, 7, 10].map((n) => ({ value: n, label: `${n} tur` }));
const WRITE_OPTIONS = [45, 60, 90, 120].map((n) => ({ value: n, label: `${n} saniye` }));
const VOTE_OPTIONS = [20, 30, 45, 60].map((n) => ({ value: n, label: `${n} saniye` }));
const CATEGORY_OPTIONS: { value: FibbageCategory; label: string }[] = [
  { value: 'mixed', label: 'Karışık' },
  { value: 'tech', label: 'Yazılım ve teknoloji' },
  { value: 'general', label: 'Genel kültür' },
  { value: 'turkiye', label: 'Türkiye' },
];

export function FibbageSettingsForm({ value, onChange }: { value: FibbageSettings; onChange(v: FibbageSettings): void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField label="Tur sayısı" value={value.rounds} options={ROUND_OPTIONS} onChange={(rounds) => onChange({ ...value, rounds })} />
      <SelectField label="Sorular" value={value.category} options={CATEGORY_OPTIONS} onChange={(category) => onChange({ ...value, category })} />
      <SelectField label="Yazma süresi" value={value.secondsToWrite} options={WRITE_OPTIONS} onChange={(secondsToWrite) => onChange({ ...value, secondsToWrite })} />
      <SelectField label="Seçme süresi" value={value.secondsToVote} options={VOTE_OPTIONS} onChange={(secondsToVote) => onChange({ ...value, secondsToVote })} />
    </div>
  );
}
