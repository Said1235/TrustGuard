import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { getAddress } from "viem";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fixtures from "./fixtures/pycanon.json";

const h = vi.hoisted(() => ({
  wallet: {} as any,
  records: new Map<string, any>(),
  txs: new Map<string, any>(),
  readContract: vi.fn(),
  getTransaction: vi.fn(),
  writeContract: vi.fn(),
}));
vi.mock("@/lib/genlayer/WalletProvider", () => ({ useWallet: () => h.wallet }));
vi.mock("@/lib/genlayer/clients", () => ({
  getReadClient: () => ({ readContract: h.readContract, getTransaction: h.getTransaction }),
  createWriteClient: () => ({ writeContract: h.writeContract, estimateTransactionFeesForWrite: vi.fn() }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: vi.fn() }), useParams: () => ({}) }));

import { EvidenceText } from "@/components/EvidenceText";
import { ReviewDossier } from "@/components/ReviewDossier";
import { Shell } from "@/components/Shell";
import { SubmitForm } from "@/components/SubmitForm";
import { TxStatusCard } from "@/components/TxStatusCard";
import { sha256Hex } from "@/lib/reviewguard/evidence";
import { ledger, type LedgerEntry } from "@/lib/storage/ledger";

const OWNER = getAddress("0xabc0000000000000000000000000000000000001");
const OTHER = getAddress("0xdef0000000000000000000000000000000000002");
const HASH = (c: string) => "0x" + c.repeat(64);
const POLICY = { policy_version: "RG-POLICY-1", reason_codes: ["PROMOTIONAL_CONTENT"], classifications: ["NO_CLEAR_SIGNAL"], max_review_chars: 2000, max_review_bytes: 4000, max_subject_chars: 120, max_nonce_chars: 64, max_findings: 4, min_quote_chars: 8, max_quote_chars: 200, notice: "n" };
const fx = fixtures[1];

const submittedRaw = (nonce: string, text: string, over = {}) => ({
  found: true, key: `${OWNER}:${nonce}`, owner: OWNER, nonce, subject: "Subject " + nonce, text, source_sha256: sha256Hex(text),
  policy_version: "RG-POLICY-1", state: "SUBMITTED", assessment_state: "", classification: "", findings: [], result_hash: "", notice: "CONTRACT NOTICE", ...over,
});
const evaluatedRaw = (over = {}) => submittedRaw("n1", fx.text, {
  subject: "Auriculares", state: "EVALUATED", assessment_state: "ASSESSABLE", classification: fx.classification, findings: fx.findings, result_hash: fx.result_hash, ...over,
});
const tx = (statusName: string, exec?: string, extra: Record<string, unknown> = {}) => ({ statusName, txExecutionResultName: exec, ...extra });

function wallet(over = {}) {
  h.wallet = { status: "connected", address: OWNER, chainId: 61999, onStudio: true, error: null, connect: vi.fn(), switchNetwork: vi.fn(), disconnect: vi.fn(), ...over };
}
function renderQ(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}
function seed(kind: "submit" | "evaluate", nonce: string, hash: string, extra: Partial<LedgerEntry> = {}) {
  const e = ledger.createIntent({ kind, owner: OWNER, nonce, ...extra });
  ledger.attachHash(e.id, hash);
  return ledger.getSnapshot().find((x) => x.id === e.id)!;
}

beforeEach(() => {
  localStorage.clear();
  ledger.getSnapshot().forEach((e) => ledger.remove(e.id));
  h.records.clear();
  h.txs.clear();
  wallet();
  h.readContract.mockReset().mockImplementation(async (a: any) => {
    if (a.functionName === "get_policy") return POLICY;
    const r = h.records.get(`${String(a.args[0]).toLowerCase()}:${a.args[1]}`);
    if (r instanceof Error) throw r;
    return r ?? { found: false, key: `${a.args[0]}:${a.args[1]}`, notice: "N" };
  });
  h.getTransaction.mockReset().mockImplementation(async ({ hash }: any) => {
    const t = h.txs.get(hash);
    if (t instanceof Error) throw t;
    if (!t) throw new Error("transaction not found");
    return t;
  });
  h.writeContract.mockReset();
});
afterEach(cleanup);

const specimenText = () => {
  const el = screen.getByTestId("specimen").cloneNode(true) as HTMLElement;
  el.querySelectorAll(".fn").forEach((n) => n.remove());
  return el.textContent;
};

describe("SEC: contract-returned text is untrusted and never rendered as HTML", () => {
  const evil = `<img src=x onerror="window.__pwned=1"> <script>window.__pwned=2</script> <b>negrita</b> [link](javascript:alert(1)) &lt;`;
  it("shows markup literally; no elements are created from it", () => {
    const { container } = render(<EvidenceText text={evil} findings={[{ reasonCode: "SPAM_LIKE_CONTENT", startOffset: 4, endOffset: 30, quote: evil.slice(4, 30) }]} />);
    expect(container.querySelector("img, script, b, a")).toBeNull();
    expect(specimenText()).toBe(evil);
    expect((window as any).__pwned).toBeUndefined();
  });
  it("an unknown reason code from the contract is rendered as text, not trusted as a class or HTML", () => {
    const { container } = render(<EvidenceText text="hola mundo cruel" findings={[{ reasonCode: `"><img src=x>`, startOffset: 0, endOffset: 4, quote: "hola" }]} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".mk-UNKNOWN")).not.toBeNull();
  });
  it("SEC: nothing here handles private keys or seed phrases", async () => {
    const fs = await import("node:fs");
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (["node_modules", ".next", "tests"].includes(e.name) ? [] : walk(`${d}/${e.name}`)) : [`${d}/${e.name}`]);
    const src = ["app", "components", "lib"].flatMap(walk).filter((f) => /\.(ts|tsx)$/.test(f)).map((f) => fs.readFileSync(f, "utf8")).join("\n")
      .replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1"); // code only, comments stripped
    expect(src).not.toMatch(/privateKey|private_key|mnemonic|seedPhrase|personal_sign|eth_sign\b|dangerouslySetInnerHTML|innerHTML|eval\(/i);
  });
});

describe("UI: evidence view", () => {
  it("marks exact quotes (code-point offsets, emoji before the quote) and numbers the footnotes", () => {
    const f = fixtures[2];
    const findings = f.findings.map((x: any) => ({ reasonCode: x.reason_code, startOffset: x.start_offset, endOffset: x.end_offset, quote: x.quote }));
    const { container } = render(<EvidenceText text={f.text} findings={findings} />);
    expect(specimenText()).toBe(f.text);
    const marked = [...container.querySelectorAll('[data-testid="specimen"] .mk')].map((n) => n.textContent);
    expect(marked).toEqual(["buy buy buy buy", "also this 𝒳 text"]);
    expect(container.querySelectorAll(".fn")).toHaveLength(2);
  });
  it("a finding that does not match the text is NOT highlighted and raises an alert", () => {
    render(<EvidenceText text="hola mundo cruel" findings={[{ reasonCode: "SPAM_LIKE_CONTENT", startOffset: 0, endOffset: 9, quote: "adios mun" }]} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/does not match/);
    expect(document.querySelector(".mk")).toBeNull();
  });
});

describe("TX/REC: transaction card shows real, distinct states", () => {
  it("ACCEPTED + FINISHED_WITH_RETURN is provisional, NOT 'finalized successfully'", async () => {
    const e = seed("submit", "n1", HASH("a"));
    h.txs.set(HASH("a"), tx("ACCEPTED", "FINISHED_WITH_RETURN"));
    renderQ(<TxStatusCard entry={e} />);
    expect(await screen.findByText("Accepted, awaiting finalization")).toBeInTheDocument();
    expect(screen.queryByText(/Finalized successfully/)).toBeNull();
    expect(screen.getByText(/still provisional/)).toBeInTheDocument();
    expect(ledger.getSnapshot()[0].outcome).toBeUndefined(); // not terminal: still blocks a resend
  });
  it("FINALIZED + FINISHED_WITH_RETURN is the only 'success' and releases the block", async () => {
    const e = seed("submit", "n1", HASH("a"));
    h.txs.set(HASH("a"), tx("FINALIZED", "FINISHED_WITH_RETURN"));
    renderQ(<TxStatusCard entry={e} />);
    expect(await screen.findByText("Finalized successfully")).toBeInTheDocument();
    await waitFor(() => expect(ledger.getSnapshot()[0].outcome).toBe("finalized_ok"));
  });
  it("accepted but contract reverted (NONCE_USED) is a FAILURE with the contract's reason, never success", async () => {
    const e = seed("submit", "n1", HASH("a"));
    h.txs.set(HASH("a"), tx("ACCEPTED", "FINISHED_WITH_ERROR", { consensus_data: { leader_receipt: [{ error: "UserError: [EXPECTED] NONCE_USED" }] } }));
    renderQ(<TxStatusCard entry={e} />);
    expect(await screen.findByText("Execution failed")).toBeInTheDocument();
    expect(screen.getByText(/That nonce already exists/)).toBeInTheDocument();
    expect(screen.queryByText(/successfully/)).toBeNull();
  });
  it("UNDETERMINED = consensus rejected for this attempt", async () => {
    const e = seed("evaluate", "n1", HASH("a"));
    h.txs.set(HASH("a"), tx("UNDETERMINED"));
    renderQ(<TxStatusCard entry={e} />);
    expect(await screen.findByText("No consensus (undetermined)")).toBeInTheDocument();
  });
  it("in-flight consensus is shown as processing and keeps polling", async () => {
    const e = seed("evaluate", "n1", HASH("a"));
    h.txs.set(HASH("a"), tx("COMMITTING"));
    renderQ(<TxStatusCard entry={e} />);
    expect(await screen.findByText("Consensus in progress")).toBeInTheDocument();
    expect(screen.getByText("checking…")).toBeInTheDocument();
  });
  it("status unavailable (RPC error) is shown as such, with a retry, never as success or failure", async () => {
    const e = seed("submit", "n1", HASH("a"));
    h.txs.set(HASH("a"), new TypeError("Failed to fetch"));
    renderQ(<TxStatusCard entry={e} />);
    expect(await screen.findByText("Status unavailable", {}, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry status check" })).toBeInTheDocument();
    expect(screen.queryByText(/successfully|failed/)).toBeNull();
  }, 15000);
  it("REC: after a reload the SAME hash is queried; no write is ever issued", async () => {
    seed("submit", "n1", HASH("b"));
    h.txs.set(HASH("b"), tx("PENDING"));
    const recovered = ledger.getSnapshot()[0]; // what a fresh page load reads back from storage
    renderQ(<TxStatusCard entry={recovered} />);
    await screen.findByText("Queued");
    expect(h.getTransaction).toHaveBeenCalledWith({ hash: HASH("b") });
    expect(h.writeContract).not.toHaveBeenCalled();
  });
  it("an attempt that never got a hash is shown honestly (no fake pending tx)", () => {
    const e = ledger.createIntent({ kind: "submit", owner: OWNER, nonce: "n1" });
    renderQ(<TxStatusCard entry={e} />);
    expect(screen.getByText(/no hash was saved/)).toBeInTheDocument();
    expect(h.getTransaction).not.toHaveBeenCalled();
  });
});

describe("LOG/CTR: dossier never presents someone else's/previous record as this transaction's result", () => {
  it("FALSE SUCCESS GUARD: tx failed (NONCE_USED) while the nonce holds ANOTHER text -> warned, never 'confirmed'", async () => {
    seed("submit", "n1", HASH("a"), { textSha256: sha256Hex("MI TEXTO NUEVO") });
    h.txs.set(HASH("a"), tx("ACCEPTED", "FINISHED_WITH_ERROR", { consensus_data: { leader_receipt: [{ error: "[EXPECTED] NONCE_USED" }] } }));
    h.records.set(`${OWNER.toLowerCase()}:n1`, submittedRaw("n1", "TEXT FROM AN EARLIER SUBMISSION"));
    renderQ(<ReviewDossier owner={OWNER} nonce="n1" />);
    expect(await screen.findByText(/was not created by this transaction/)).toBeInTheDocument();
    expect(screen.queryByText(/Review registered/)).toBeNull();
  });
  it("tx succeeded and the stored text hash equals what this browser sent -> confirmed", async () => {
    seed("submit", "n1", HASH("a"), { textSha256: sha256Hex("MI TEXTO") });
    h.txs.set(HASH("a"), tx("FINALIZED", "FINISHED_WITH_RETURN"));
    h.records.set(`${OWNER.toLowerCase()}:n1`, submittedRaw("n1", "MI TEXTO"));
    renderQ(<ReviewDossier owner={OWNER} nonce="n1" />);
    expect(await screen.findByText(/Review registered/)).toBeInTheDocument();
  });
  it("tx succeeded but the stored text differs -> loud warning", async () => {
    seed("submit", "n1", HASH("a"), { textSha256: sha256Hex("MI TEXTO") });
    h.txs.set(HASH("a"), tx("ACCEPTED", "FINISHED_WITH_RETURN"));
    h.records.set(`${OWNER.toLowerCase()}:n1`, submittedRaw("n1", "OTRO TEXTO"));
    renderQ(<ReviewDossier owner={OWNER} nonce="n1" />);
    expect(await screen.findByText(/does NOT match the text you submitted/)).toBeInTheDocument();
  });
  it("CONCURRENCY: two records of the same owner are read and shown by their exact (owner, nonce), independently", async () => {
    seed("submit", "n1", HASH("a"), { textSha256: sha256Hex("texto uno") });
    seed("submit", "n2", HASH("b"), { textSha256: sha256Hex("texto dos") });
    h.txs.set(HASH("a"), tx("FINALIZED", "FINISHED_WITH_RETURN"));
    h.txs.set(HASH("b"), tx("ACCEPTED", "FINISHED_WITH_ERROR"));
    h.records.set(`${OWNER.toLowerCase()}:n1`, submittedRaw("n1", "texto uno"));
    h.records.set(`${OWNER.toLowerCase()}:n2`, submittedRaw("n2", "texto dos"));
    const a = renderQ(<ReviewDossier owner={OWNER} nonce="n1" />);
    expect(await screen.findByText("Subject n1")).toBeInTheDocument();
    expect(await screen.findByText(/Review registered/)).toBeInTheDocument();
    expect(screen.queryByText("Subject n2")).toBeNull();
    a.unmount();
    renderQ(<ReviewDossier owner={OWNER} nonce="n2" />);
    expect(await screen.findByText("Subject n2")).toBeInTheDocument();
    expect(screen.queryByText(/Review registered/)).toBeNull(); // n2's tx failed; n1's success is not borrowed
    const calls = h.readContract.mock.calls.map((c) => c[0]).filter((a) => a.functionName === "get_review");
    expect(new Set(calls.map((c) => c.args.join("|")))).toEqual(new Set([`${OWNER}|n1`, `${OWNER}|n2`]));
  });
  it("record not found is 'not yet', and a read error is an ERROR (never an empty successful state)", async () => {
    renderQ(<ReviewDossier owner={OWNER} nonce="nope" />);
    expect(await screen.findByText(/No record exists \(yet\)/)).toBeInTheDocument();
    cleanup();
    h.records.set(`${OWNER.toLowerCase()}:boom`, new TypeError("Failed to fetch"));
    renderQ(<ReviewDossier owner={OWNER} nonce="boom" />);
    expect(await screen.findByText(/Could not read the record/, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByText(/No existe/)).toBeNull();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  }, 12000);
});

describe("UI: verdict and local verification", () => {
  it("evaluated record: text, findings, classification, notice and four ✓ checks", async () => {
    h.records.set(`${OWNER.toLowerCase()}:n1`, evaluatedRaw());
    renderQ(<ReviewDossier owner={OWNER} nonce="n1" />);
    expect(await screen.findByText("Suspicious indicators")).toBeInTheDocument();
    expect(specimenText()).toBe(fx.text);
    expect(screen.getByText("CONTRACT NOTICE")).toBeInTheDocument();
    const summary = screen.getByText("Integrity checks").closest("summary")!;
    expect(within(summary).getByText("4 of 4 passed")).toBeInTheDocument();
    const section = summary.closest("details")!;
    expect(section.querySelectorAll("li.check")).toHaveLength(4);
    expect(within(section).queryByText(/\(failed\)/)).toBeNull();
    expect(screen.getAllByText(/Promotional content/).length).toBeGreaterThan(0);
  });
  it("tampered result hash / altered text are flagged, not silently shown as verified", async () => {
    h.records.set(`${OWNER.toLowerCase()}:n1`, evaluatedRaw({ result_hash: "0".repeat(64) }));
    renderQ(<ReviewDossier owner={OWNER} nonce="n1" />);
    expect(await screen.findByText(/At least one check does not match/)).toBeInTheDocument();
    cleanup();
    h.records.set(`${OWNER.toLowerCase()}:n1`, evaluatedRaw({ text: fx.text + " extra" }));
    renderQ(<ReviewDossier owner={OWNER} nonce="n1" />);
    expect(await screen.findByText(/At least one check does not match/)).toBeInTheDocument();
  });
  it("the badge says Finalized only when both snapshots agree; otherwise Provisional", async () => {
    h.records.set(`${OWNER.toLowerCase()}:n1`, evaluatedRaw());
    renderQ(<ReviewDossier owner={OWNER} nonce="n1" />);
    expect(await screen.findByText("Finalized")).toBeInTheDocument();
    cleanup();
    h.readContract.mockImplementation(async (a: any) => {
      if (a.transactionHashVariant === "latest-final") return { found: false, key: "k", notice: "n" };
      return evaluatedRaw();
    });
    renderQ(<ReviewDossier owner={OWNER} nonce="n1" />);
    expect(await screen.findByText("Provisional")).toBeInTheDocument();
  });
  it("Evaluate action: owner sees it; another account gets an explanation; disconnected gets a connect button", async () => {
    h.records.set(`${OWNER.toLowerCase()}:n1`, submittedRaw("n1", "texto"));
    renderQ(<ReviewDossier owner={OWNER} nonce="n1" />);
    expect(await screen.findByRole("button", { name: "Evaluate review" })).toBeEnabled();
    cleanup();
    wallet({ address: OTHER });
    renderQ(<ReviewDossier owner={OWNER} nonce="n1" />);
    expect(await screen.findByText(/Only the owner/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Evaluate review" })).toBeNull();
    cleanup();
    wallet({ status: "disconnected", address: null, chainId: null, onStudio: false });
    renderQ(<ReviewDossier owner={OWNER} nonce="n1" />);
    expect((await screen.findAllByRole("button", { name: "Connect wallet" })).length).toBeGreaterThan(0);
  });
  it("an evaluated record has no evaluate button (immutable)", async () => {
    h.records.set(`${OWNER.toLowerCase()}:n1`, evaluatedRaw());
    renderQ(<ReviewDossier owner={OWNER} nonce="n1" />);
    await screen.findByText("Suspicious indicators");
    expect(screen.queryByRole("button", { name: /Evaluate/ })).toBeNull();
  });
});

describe("UI: submit form validation, states and no premature writes", () => {
  it("invalid input shows field errors and triggers NO read/estimate/write", async () => {
    renderQ(<SubmitForm />);
    await userEvent.type(screen.getByLabelText("Review subject"), "ab");
    await userEvent.clear(screen.getByLabelText("Nonce"));
    await userEvent.type(screen.getByLabelText("Nonce"), "no valido!");
    h.readContract.mockClear();
    await userEvent.click(screen.getByRole("button", { name: "Register review" }));
    expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(3);
    expect(h.readContract.mock.calls.filter((c) => c[0].functionName === "get_review")).toHaveLength(0);
    expect(h.writeContract).not.toHaveBeenCalled();
  });
  it("counts characters as code points and bytes as UTF-8", async () => {
    renderQ(<SubmitForm />);
    await userEvent.type(screen.getByLabelText("Review text"), "😀é");
    expect(screen.getByText("2 / 2000 characters")).toBeInTheDocument();
    expect(screen.getByText("6 / 4000 UTF-8 bytes")).toBeInTheDocument();
  });
  it("an already used nonce is caught before asking the wallet", async () => {
    h.records.set(`${OWNER.toLowerCase()}:usado`, submittedRaw("usado", "x"));
    renderQ(<SubmitForm />);
    await userEvent.type(screen.getByLabelText("Review subject"), "Good product");
    await userEvent.type(screen.getByLabelText("Review text"), "Works well and arrived on time.");
    await userEvent.clear(screen.getByLabelText("Nonce"));
    await userEvent.type(screen.getByLabelText("Nonce"), "usado");
    await userEvent.click(screen.getByRole("button", { name: "Register review" }));
    expect(await screen.findByText(/You already have a record with this nonce/)).toBeInTheDocument();
    expect(h.writeContract).not.toHaveBeenCalled();
  });
  it("without a wallet the primary action is to connect; on the wrong network it is to switch", () => {
    wallet({ status: "disconnected", address: null, chainId: null, onStudio: false });
    const a = renderQ(<SubmitForm />);
    expect(screen.getByRole("button", { name: "Connect your wallet to register" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Register review" })).toBeNull();
    a.unmount();
    wallet({ chainId: 4221, onStudio: false });
    renderQ(<SubmitForm />);
    expect(screen.getByRole("button", { name: /Switch your wallet to GenLayer Studio/ })).toBeInTheDocument();
  });
  it("no wallet installed is explained, not a dead button", () => {
    wallet({ status: "unavailable", address: null, chainId: null, onStudio: false });
    renderQ(<SubmitForm />);
    expect(screen.getByRole("button", { name: /Install a wallet/ })).toBeDisabled();
  });
});

describe("NET/UI: shell", () => {
  it("shows a blocking-style network warning with a switch action when the wallet is on another chain", async () => {
    wallet({ chainId: 4221, onStudio: false });
    renderQ(<Shell><p>contenido</p></Shell>);
    expect(screen.getByRole("alert")).toHaveTextContent(/Your wallet is on a different network/);
    expect(screen.getByRole("alert")).toHaveTextContent(/chain 4221/);
    await userEvent.click(screen.getByRole("button", { name: /Switch to GenLayer Studio/ }));
    expect(h.wallet.switchNetwork).toHaveBeenCalled();
  });
  it("no warning on Studio; footer carries the contract-linked explorer URL and the disclaimer", () => {
    renderQ(<Shell><p>contenido</p></Shell>);
    expect(screen.queryByText(/Your wallet is on a different network/)).toBeNull();
    expect(screen.getByRole("link", { name: /Contract 0x4D0B…4C09/ })).toHaveAttribute("href", "https://explorer-studio.genlayer.com/address/0x4D0B31a274A3B2Aa24D6C9618372dE2d8Be84C09");
  });
});
