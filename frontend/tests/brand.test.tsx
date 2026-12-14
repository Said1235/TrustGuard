import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ readContract: vi.fn() }));
vi.mock("@/lib/genlayer/WalletProvider", () => ({
  useWallet: () => ({ status: "disconnected", address: null, chainId: null, onStudio: false, error: null, connect: vi.fn(), switchNetwork: vi.fn(), disconnect: vi.fn() }),
}));
vi.mock("@/lib/genlayer/clients", () => ({ getReadClient: () => ({ readContract: h.readContract }), createWriteClient: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/policy", useRouter: () => ({ push: vi.fn() }), useParams: () => ({}) }));

import PolicyPage from "@/app/policy/page";
import Home from "@/app/page";
import { Shell } from "@/components/Shell";

const POLICY = {
  policy_version: "RG-POLICY-1", reason_codes: ["INTERNAL_CONTRADICTION", "PROMOTIONAL_CONTENT", "SPAM_LIKE_CONTENT", "OFF_TOPIC_CONTENT"],
  classifications: ["NO_CLEAR_SIGNAL", "SUSPICIOUS_INDICATORS", "INSUFFICIENT_CONTEXT"],
  max_review_chars: 2000, max_review_bytes: 4000, max_subject_chars: 120, max_nonce_chars: 64, max_findings: 4, min_quote_chars: 8, max_quote_chars: 200,
  notice: "Textual indicators under a fixed policy only.",
};
const renderQ = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

beforeEach(() => { localStorage.clear(); h.readContract.mockReset().mockImplementation(async (a: any) => (a.functionName === "get_policy" ? POLICY : { found: false, key: "k", notice: "n" })); });
afterEach(cleanup);

describe("BRAND: TrustGuard identity", () => {
  it("the shell shows the TrustGuard wordmark and the real network, never the old name", () => {
    renderQ(<Shell><p>x</p></Shell>);
    expect(screen.getByRole("link", { name: "TrustGuard home" })).toBeInTheDocument();
    expect(screen.getByText("Studio 61999")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/ReviewGuard/);
  });
  it("no user-facing source string uses the previous product name (contract references stay in lib/ and docs)", async () => {
    const fs = await import("node:fs");
    const files = ["app/page.tsx", "app/layout.tsx", "app/policy/page.tsx", ...fs.readdirSync("components").map((f) => `components/${f}`)];
    for (const f of files) {
      const code = fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
      expect(code, f).not.toMatch(/ReviewGuard/);
    }
  });
  it("the home page explains the three separate steps and keeps the limitation visible", () => {
    renderQ(<Home />);
    const steps = screen.getByRole("list", { name: "The three steps" });
    expect(within(steps).getByText("Register")).toBeInTheDocument();
    expect(within(steps).getByText("Evaluate")).toBeInTheDocument();
    expect(within(steps).getByText("Inspect")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Indicators, not verdicts." })).toBeInTheDocument();
    expect(screen.getByText(/does not prove that a review is fake or authentic/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "How an evaluation works" })).toBeInTheDocument();
  });
  it("never claims registration is AI-free or that the model runs in the browser", () => {
    renderQ(<Home />);
    expect(document.body.textContent).not.toMatch(/no model|uses no AI|no AI|deterministic/i);
  });
});

describe("POLICY: live policy library", () => {
  it("renders the version, the four categories with their exact codes, classifications and limits from the contract", async () => {
    renderQ(<PolicyPage />);
    expect(await screen.findByText("RG-POLICY-1")).toBeInTheDocument();
    for (const code of ["INTERNAL_CONTRADICTION", "PROMOTIONAL_CONTENT", "SPAM_LIKE_CONTENT", "OFF_TOPIC_CONTENT"]) expect(screen.getByText(code)).toBeInTheDocument();
    expect(screen.getByText("No clear signal")).toBeInTheDocument();
    expect(screen.getByText("Suspicious indicators")).toBeInTheDocument();
    expect(screen.getByText("Insufficient context")).toBeInTheDocument();
    const limits = screen.getByText("Characters per review").closest("div")!;
    expect(within(limits).getByText("2000")).toBeInTheDocument();
    expect(screen.getByText("Longest quote, in characters").closest("div")!).toHaveTextContent("200");
    expect(screen.getByRole("heading", { name: "Indicators, not verdicts." })).toBeInTheDocument();
  });
  it("values come from the contract read, not hard-coded", async () => {
    h.readContract.mockImplementation(async () => ({ ...POLICY, max_review_chars: 1234, policy_version: "RG-POLICY-9" }));
    renderQ(<PolicyPage />);
    expect(await screen.findByText("RG-POLICY-9")).toBeInTheDocument();
    expect(screen.getByText("1234")).toBeInTheDocument();
  });
  it("a failed policy read is an error with a retry, not an empty page", async () => {
    h.readContract.mockRejectedValue(new TypeError("Failed to fetch"));
    renderQ(<PolicyPage />);
    expect(await screen.findByText(/Could not read the policy/, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("RG-POLICY-1")).toBeNull());
  }, 12000);
});
