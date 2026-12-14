export function LimitationsBand({ narrow = false }: { narrow?: boolean }) {
  return (
    <section className="limits-band" aria-labelledby="limits-h">
      <div className={`${narrow ? "wrap-5xl" : "wrap"} inner`}>
        <h2 id="limits-h" className="h1" style={{ fontSize: "clamp(1.8rem, 1.2rem + 2.4vw, 2.9rem)" }}>
          Indicators, not verdicts.
        </h2>
        <p>
          TrustGuard reports textual indicators under a fixed policy. A result does not prove that a review is fake or authentic,
          that a purchase occurred, who wrote it, or that accounts are related.
        </p>
      </div>
    </section>
  );
}
