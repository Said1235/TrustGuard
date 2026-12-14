export function HowItWorks() {
  const items = [
    { t: "A fixed policy.", d: "The rules live in the contract and are the same for every review. You can read them on the Policy page." },
    { t: "A model proposes quotes.", d: "When you request an evaluation, a language model is asked to point out literal quotes from your text that fit a policy category." },
    { t: "Validators repeat the work.", d: "Each validator runs the same examination on its own and must reach exactly the leader’s result before anything is accepted." },
    { t: "The contract has the last word.", d: "It finds each quote in your text, rejects anything that is not an exact match, and derives the classification itself." },
  ];
  return (
    <section className="wrap section" aria-labelledby="how-h">
      <div className="how-grid">
        <div>
          <h2 id="how-h" className="h1" style={{ fontSize: "clamp(1.8rem, 1.2rem + 2.4vw, 2.9rem)" }}>How an evaluation works</h2>
          <p className="lede muted" style={{ marginTop: "1rem" }}>
            Registering stores your text. Evaluating is a separate request, and it is the step that involves a model.
          </p>
        </div>
        <ul className="divide" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {items.map((i) => (
            <li key={i.t} style={{ paddingBlock: "1rem" }}>
              <p className="h3">{i.t}</p>
              <p className="muted measure" style={{ marginTop: ".2rem" }}>{i.d}</p>
            </li>
          ))}
          <li style={{ paddingBlock: "1rem" }}>
            <details className="disclosure" style={{ border: 0 }}>
              <summary style={{ paddingBlock: 0 }}>Technical details</summary>
              <div className="muted small measure" style={{ paddingTop: ".75rem" }}>
                <p>The leader and every validator receive the same frozen prompt. The model only proposes a reason code and a quote for each finding; the contract computes the positions and checks each quote against your text. Nothing is stored until validators agree, and the stored result carries a hash you can recompute.</p>
              </div>
            </details>
          </li>
        </ul>
      </div>
    </section>
  );
}
