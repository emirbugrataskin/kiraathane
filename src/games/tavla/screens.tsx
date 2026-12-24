import { useEffect, useMemo, useRef, useState } from 'react';
import { playTas, playYe, playZar } from '../../app/sound';
import { ChoiceField } from '../../ui/ChoiceField';
import type { PlayerScreenProps, StageScreenProps } from '../types';
import { TavlaBoard, type DieView, type Landing } from './board';
import { applyStep, BAR, beginTurn, countAt, nextSteps, playSteps, reach, seat, sideOfPlayer, SURELER, zarAdi, type Position, type Side, type Step, type TavlaAction, type TavlaPublic, type TavlaSettings } from './logic';
import { useChain } from './useChain';
import { rollIsHonest } from './zar';

export function TavlaSettingsForm({ value, onChange }: { value: TavlaSettings; onChange(v: TavlaSettings): void }) {
  return (
    <ChoiceField
      label="Hamle süresi"
      value={value.sure}
      options={SURELER.map((s) => ({ value: s, label: s === 0 ? 'Acele yok' : `${s} sn` }))}
      hint={value.sure === 0 ? 'Herkes istediği kadar düşünür.' : 'Zar atıp oynamak için süre; süresi biten oyunu kaybeder.'}
      onChange={(sure) => onChange({ sure })}
    />
  );
}

const STEP_MS = 430;
const FIRST_STEP_MS = 700;

/** Plays the last turn back piece by piece, for everyone who did not play it. */
function useReplay(pub: TavlaPublic, mine: Side | null): { pos: Position; landing: Landing | null; busy: boolean } {
  const last = pub.last;
  const [seen, setSeen] = useState({ n: last?.n ?? 0, k: 99 });
  const total = last?.steps.length ?? 0;
  const k = !last || last.side === mine ? total : seen.n === last.n ? Math.min(seen.k, total) : 0;
  const n = last?.n ?? 0;
  useEffect(() => {
    if (k >= total) return;
    const t = setTimeout(() => setSeen({ n, k: k + 1 }), k === 0 ? FIRST_STEP_MS : STEP_MS);
    return () => clearTimeout(t);
  }, [n, k, total]);

  return useMemo(() => {
    if (!last || last.side === mine || k === 0 || (k >= total && seen.k === 99)) return { pos: k < total && last ? last.before : pub.pos, landing: null, busy: k < total };
    let pos = last.before;
    let landing: Landing | null = null;
    last.steps.slice(0, k).forEach((step, i) => {
      const done = applyStep(pos, last.side, step);
      landing = { key: `${last.n}.${i}`, side: last.side, from: step[0], to: done.to, hit: done.hit, before: pos };
      pos = done.pos;
    });
    return { pos, landing, busy: k < total };
  }, [last, mine, k, total, pub.pos, seen.k]);
}

const NO_MOVES: Step[][] = [];

export function TavlaPlayerScreen({ pub, me, players, dispatch, clock }: PlayerScreenProps<TavlaAction, TavlaPublic, null>) {
  const side = sideOfPlayer(pub, me);
  const viewer = side ?? 'm';
  const link = useChain(pub, me, dispatch, clock);
  const replay = useReplay(pub, side);
  const nameOf = (s: Side) => (s === side ? 'Sen' : (players.find((p) => p.id === pub.players[seat(s)])?.name ?? 'Rakibin'));
  const rival = nameOf(viewer === 'm' ? 'o' : 'm');
  const [asking, setAsking] = useState(false);
  const [pressed, setPressed] = useState(0);
  /** My turn as I put it together; each tap adds one group of steps. It belongs to roll `n` only. */
  const [draft, setDraft] = useState<{ n: number; groups: Step[][]; picked: number | null; sent: boolean }>({ n: 0, groups: [], picked: null, sent: false });

  const playing = side !== null && pub.phase === 'oyna' && pub.turn === side && pub.result === null && !replay.busy;
  const mine = playing && draft.n === pub.n ? draft : { n: pub.n, groups: NO_MOVES, picked: null, sent: false };
  const { groups } = mine;
  const zar = pub.roll?.zar;
  const turn = useMemo(() => (playing && zar ? playSteps(beginTurn(pub.pos, viewer, zar), groups.flat()) : null), [playing, zar, pub.pos, viewer, groups]);
  const open = useMemo(() => (turn ? nextSteps(turn) : []), [turn]);
  const movable = useMemo(() => new Set(mine.sent ? [] : open.map(([from]) => from)), [open, mine.sent]);
  // A piece on the bar has to come in first, so it is already in the hand.
  const picked = movable.has(BAR) ? BAR : mine.picked !== null && movable.has(mine.picked) ? mine.picked : null;
  const routes = useMemo(() => (turn && picked !== null ? reach(turn, picked) : new Map<number, Step[]>()), [turn, picked]);
  const complete = turn !== null && open.length === 0 && groups.length > 0;

  const myLanding = useMemo((): Landing | null => {
    const group = groups.at(-1);
    const start = group?.[0]?.[0];
    if (!group || start === undefined || !zar) return null;
    const before = playSteps(beginTurn(pub.pos, viewer, zar), groups.slice(0, -1).flat());
    if (!before) return null;
    let pos = before.pos;
    let hit = false;
    let to = start;
    for (const step of group) ({ pos, to, hit } = applyStep(pos, viewer, step));
    return { key: `${pub.n}b${groups.length}`, side: viewer, from: start, to, hit, before: before.pos };
  }, [groups, zar, pub.pos, pub.n, viewer]);

  const tap = (d: number) => {
    if (!playing || mine.sent) return;
    // A second tap on a piece that can be borne off takes it straight to the tray.
    const route = routes.get(d === picked && d !== BAR && routes.has(0) ? 0 : d);
    if (route) {
      playTas();
      setDraft({ n: pub.n, groups: [...groups, route], picked: null, sent: false });
    } else setDraft({ ...mine, picked: movable.has(d) && picked !== d ? d : null });
  };
  const finish = () => {
    dispatch({ t: 'oyna', steps: groups.flat(), v: link(pub.n + 1) });
    setDraft({ ...mine, sent: true });
  };
  const undo = () => setDraft({ ...mine, groups: groups.slice(0, -1), picked: null });
  const rollNow = () => {
    const v = link(pub.n);
    if (v === null) return;
    setPressed(pub.n);
    dispatch({ t: 'ac', n: pub.n, v });
  };

  // Sounds: the dice, and the rival's pieces as they land.
  const heard = useRef(pub.roll?.n ?? 0);
  const rolledN = pub.roll?.n ?? 0;
  useEffect(() => {
    if (rolledN > heard.current) playZar();
    heard.current = rolledN;
  }, [rolledN]);
  const landingKey = replay.landing?.key;
  const landingHit = replay.landing?.hit === true;
  useEffect(() => {
    if (!landingKey) return;
    if (landingHit) playYe(1);
    else playTas();
  }, [landingKey, landingHit]);

  // The promises must not change under way, and every roll must follow from them.
  const [promise, setPromise] = useState(pub.promise);
  if (promise.includes(null) && promise.join() !== pub.promise.join()) setPromise(pub.promise);
  const honest = useMemo(() => pub.roll === null || rollIsHonest(promise, pub.link, pub.roll), [promise, pub.link, pub.roll]);

  const last = pub.last;
  const passed = last !== null && last.steps.length === 0 && last.n === pub.roll?.n;
  const mayRoll = side !== null && pub.phase === 'zar' && pub.open[seat(side)] === null && (pub.opening || pub.turn === side) && !replay.busy && pub.result === null;
  const canRoll = mayRoll && link(pub.n) !== null;

  const steps = groups.flat().map((s) => s[1]);
  const dice: DieView[] = [];
  let thrower: Side = pub.turn;
  if (pub.roll) {
    const [a, b] = pub.roll.zar;
    const over = pub.phase !== 'oyna' && !pub.roll.opening;
    if (over && last) thrower = last.side;
    const spent = over && !replay.busy && !passed;
    // A double is played four times, so each of its two dice fades in two steps.
    const each = a === b && !pub.roll.opening ? 2 : 1;
    [a, b].forEach((value, i) => {
      const gone = each === 2 ? Math.min(2, Math.max(0, steps.length - i * 2)) / 2 : steps.includes(value) ? 1 : 0;
      dice.push({ value, used: spent ? 1 : gone });
    });
  }
  // While choosing who starts, both dice lie in the middle of the roller's half: mine first.
  if (pub.roll?.opening && viewer === 'o') dice.reverse();
  if (pub.roll?.opening) thrower = viewer;
  // The button takes the place of my own dice.
  const showDice = !(mayRoll && thrower === viewer);

  const status = !honest
    ? 'Zarlar tutmuyor: bu masadaki zar, verilen sözlerden çıkmıyor.'
    : pub.phase === 'soz'
      ? 'Zarlar hazırlanıyor…'
      : pub.result
        ? ''
        : replay.busy && last
          ? `${nameOf(last.side)}: ${zarAdi(last.zar).toLocaleLowerCase('tr')}.`
          : pub.phase === 'oyna'
            ? !playing
              ? `${nameOf(pub.turn)} düşünüyor.`
              : complete
                ? 'Hamleni bitir ya da geri al.'
                : countAt(turn?.pos ?? pub.pos, viewer, BAR) > 0
                  ? 'Önce kırık pulunu içeri sok.'
                  : routes.has(0)
                    ? 'Toplamak için pula bir daha dokun.'
                    : 'Pulunu seç, sonra gideceği haneye dokun.'
            : pub.opening
              ? `${pub.roll ? `Berabere: ${pub.roll.zar.join('–')}. ` : 'Büyük atan başlar. '}${side === null ? '' : mayRoll ? 'Zarını at.' : `${rival} zar atıyor…`}`
              : pub.roll?.opening
                ? `${pub.roll.zar[0]}–${pub.roll.zar[1]}: ${nameOf(pub.turn)}${pub.turn === side ? ' başlıyorsun' : ' başlıyor'}.`
                : passed && last
                  ? last.side === side
                    ? 'Oynayacak yer yok, gele. Sıra rakipte.'
                    : `${nameOf(last.side)} oynayamadı, gele.${pub.turn === side ? ' Sıra sende.' : ''}`
                  : pub.turn === side
                    ? 'Sıra sende.'
                    : `${nameOf(pub.turn)} zar atıyor…`;

  const stamp = pub.roll && !pub.roll.opening ? (passed ? 'Gele!' : `${zarAdi(pub.roll.zar)}!`) : null;

  return (
    <div className="tavla-masa">
      <TavlaBoard
        pos={turn ? turn.pos : replay.pos}
        viewer={viewer}
        dice={showDice ? dice : []}
        thrower={thrower}
        throwKey={`r${rolledN}`}
        stamp={stamp}
        landing={playing ? myLanding : replay.landing}
        picked={picked}
        targets={new Set(routes.keys())}
        movable={movable}
        {...(side ? { onTap: tap } : {})}
      >
        {mayRoll ? (
          <button type="button" className="btn btn--primary tavla__at" disabled={!canRoll || pressed === pub.n} onClick={rollNow}>
            Zar at
          </button>
        ) : complete && !mine.sent ? (
          <span className="tavla__bitir">
            <button type="button" className="btn masa-btn tavla__at tavla__at--geri" onClick={undo}>
              Geri al
            </button>
            <button type="button" className="btn btn--primary tavla__at" onClick={finish}>
              Hamleyi bitir
            </button>
          </span>
        ) : null}
      </TavlaBoard>
      <p className={`tavla__durum ${honest ? '' : 'tavla__durum--kotu'}`} role="status">
        {mayRoll && !canRoll ? 'Zarının sözü bu tarayıcıda yok; oyuna başladığın tarayıcıdan devam et.' : status}
      </p>
      {side && !pub.result ? (
        asking ? (
          <div className="btn-row justify-center">
            <span className="font-medium">Oyunu bırakıyor musun?</span>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => dispatch({ t: 'pes' })}>
              Evet, pes
            </button>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => setAsking(false)}>
              Vazgeç
            </button>
          </div>
        ) : (
          <div className="btn-row justify-center">
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => setAsking(true)}>
              Pes et
            </button>
            <button type="button" className="btn btn--secondary btn--sm" disabled={groups.length === 0 || mine.sent} onClick={undo}>
              Geri al
            </button>
            <button type="button" className="btn btn--primary btn--sm tavla__bitir-alt" disabled={!complete || mine.sent} onClick={finish}>
              Hamleyi bitir
            </button>
          </div>
        )
      ) : null}
    </div>
  );
}

export function TavlaStageScreen({ pub }: StageScreenProps<TavlaPublic>) {
  const dice = (pub.roll?.zar ?? []).map((value) => ({ value, used: 0 }));
  return <TavlaBoard pos={pub.pos} viewer="m" dice={dice} thrower={pub.turn} throwKey={`r${pub.roll?.n ?? 0}`} />;
}
