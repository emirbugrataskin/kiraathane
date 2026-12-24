import { Kart } from './Kart';

/** While the deck goes round: three cards riffling, and whose hands it is in. */
export function Kariliyor({ text }: { text: string }) {
  return (
    <div className="kariliyor" role="status">
      <span className="kariliyor__deste" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} style={{ animationDelay: `${i * 130}ms` }}>
            <Kart card={null} />
          </span>
        ))}
      </span>
      <span className="font-bold">{text}</span>
    </div>
  );
}
