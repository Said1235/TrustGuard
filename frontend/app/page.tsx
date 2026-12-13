import { HowItWorks } from "@/components/HowItWorks";
import { LimitationsBand } from "@/components/LimitationsBand";
import { LookupForm } from "@/components/LookupForm";
import { MyRecords } from "@/components/MyRecords";
import { SubmitForm } from "@/components/SubmitForm";

export default function Home() {
  return (
    <>
      <section className="band" aria-labelledby="hero-h">
        <div className="wrap hero">
          <div>
            <h1 id="hero-h" className="display">Understand reviews through evidence.</h1>
            <p className="lede muted-on" style={{ marginTop: "1.25rem" }}>
              Examine review text against a public policy. Read the literal quotes behind every finding and check the record’s integrity yourself.
            </p>
          </div>
          <ol className="steps" aria-label="The three steps">
            <li><strong>Register</strong><span>Record the exact text under your address and a nonce.</span></li>
            <li><strong>Evaluate</strong><span>Validators run the model-based examination against the policy.</span></li>
            <li><strong>Inspect</strong><span>Read the quotes, the classification and the integrity checks.</span></li>
          </ol>
        </div>
      </section>

      <div className="wrap overlap">
        <div className="workspace">
          <SubmitForm />
          <aside aria-label="Your records" className="aside-offset">
            <div className="aside-block"><MyRecords /></div>
            <div className="aside-block"><LookupForm /></div>
          </aside>
        </div>
      </div>

      <HowItWorks />
      <LimitationsBand />
    </>
  );
}
