import { LookupForm } from "@/components/LookupForm";
import { MyRecords } from "@/components/MyRecords";
import { SubmitForm } from "@/components/SubmitForm";

export default function Home() {
  return (
    <div className="space-y-8">
      <header className="max-w-3xl">
        <h1 className="text-4xl sm:text-5xl">Evidence you can check, not a verdict on faith.</h1>
        <p className="mt-3 text-lg text-muted">
          You register a review in a GenLayer contract. Its validators examine it against a fixed policy and return literal
          quotes. Your browser re-verifies the SHA-256 fingerprints before showing them to you.
        </p>
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <SubmitForm />
        <aside className="space-y-9">
          <section aria-labelledby="how-h">
            <h2 id="how-h" className="text-xl">How it works</h2>
            <ol className="mt-3 space-y-3 text-sm">
              <li><strong>1. Register.</strong> The exact text is stored under your address and a nonce. It is deterministic and uses no AI.</li>
              <li><strong>2. Evaluate.</strong> Only you can request it. A model flags literal quotes under the policy and the validators must agree.</li>
              <li><strong>3. Read.</strong> The contract computes each quote&apos;s position and the classification. The result is immutable.</li>
            </ol>
            <p className="note mt-4 text-sm">Results are textual indicators. They do not prove a review is fake or authentic, nor who wrote it.</p>
          </section>
          <MyRecords />
          <LookupForm />
        </aside>
      </div>
    </div>
  );
}
