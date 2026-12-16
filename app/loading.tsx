// Dok se stranica učitava: mrlja boje koja se širi
export default function Loading() {
  return (
    <div className="blot-wrap" role="status" aria-label="Učitavam">
      <span className="blot">
        <span />
        <span />
        <span />
      </span>
    </div>
  );
}
