import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAddress } from "viem";
import { WalletProvider, useWallet } from "@/lib/genlayer/WalletProvider";

const ACCOUNT = "0xabc0000000000000000000000000000000000001";
const CHECKSUM = getAddress(ACCOUNT);

function Probe() {
  const w = useWallet();
  return (
    <div>
      <span data-testid="status">{w.status}</span>
      <span data-testid="addr">{w.address ?? ""}</span>
      <span data-testid="studio">{String(w.onStudio)}</span>
      <span data-testid="chain">{String(w.chainId)}</span>
      <span data-testid="err">{w.error?.kind ?? ""}</span>
      <button onClick={w.connect}>connect</button>
      <button onClick={w.switchNetwork}>switch</button>
      <button onClick={w.disconnect}>disc</button>
    </div>
  );
}

function fakeWallet(opts: { authorized?: string[]; chain?: string; reject?: boolean; unknownChain?: boolean } = {}) {
  const handlers: Record<string, ((...a: any[]) => void)[]> = {};
  const state = { authorized: opts.authorized ?? [], chain: opts.chain ?? "0xf22f", added: false };
  const request = vi.fn(async ({ method, params }: any) => {
    switch (method) {
      case "eth_accounts": return state.authorized;
      case "eth_chainId": return state.chain;
      case "eth_requestAccounts":
        if (opts.reject) throw Object.assign(new Error("User rejected the request."), { code: 4001 });
        state.authorized = [ACCOUNT];
        return state.authorized;
      case "wallet_switchEthereumChain":
        if (opts.unknownChain && !state.added) throw Object.assign(new Error("Unrecognized chain ID"), { code: 4902 });
        state.chain = params[0].chainId;
        return null;
      case "wallet_addEthereumChain": state.added = true; return null;
      default: throw new Error("unexpected " + method);
    }
  });
  const provider = {
    request,
    on: (e: string, h: any) => { (handlers[e] ||= []).push(h); },
    removeListener: (e: string, h: any) => { handlers[e] = (handlers[e] || []).filter((x) => x !== h); },
  };
  const emit = (e: string, ...a: any[]) => act(() => { (handlers[e] || []).forEach((h) => h(...a)); });
  return { provider, request, emit, state };
}

const mount = () => render(<WalletProvider><Probe /></WalletProvider>);
const text = (id: string) => screen.getByTestId(id).textContent;

describe("WAL: wallet integration", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => { delete (window as any).ethereum; });

  it("no wallet installed -> 'unavailable', nothing throws", async () => {
    mount();
    await waitFor(() => expect(text("status")).toBe("unavailable"));
  });

  it("wallet present but not authorized -> 'disconnected' and NEVER prompts on load", async () => {
    const w = fakeWallet();
    (window as any).ethereum = w.provider;
    mount();
    await waitFor(() => expect(text("status")).toBe("disconnected"));
    expect(w.request.mock.calls.map((c) => c[0].method)).not.toContain("eth_requestAccounts");
  });

  it("already authorized wallet is picked up silently, address in EIP-55 form", async () => {
    const w = fakeWallet({ authorized: [ACCOUNT] });
    (window as any).ethereum = w.provider;
    mount();
    await waitFor(() => expect(text("status")).toBe("connected"));
    expect(text("addr")).toBe(CHECKSUM);
    expect(text("studio")).toBe("true");
  });

  it("successful connection after the user clicks", async () => {
    const w = fakeWallet();
    (window as any).ethereum = w.provider;
    mount();
    await waitFor(() => expect(text("status")).toBe("disconnected"));
    await userEvent.click(screen.getByText("connect"));
    await waitFor(() => expect(text("status")).toBe("connected"));
    expect(text("addr")).toBe(CHECKSUM);
  });

  it("user rejects the connection -> stays disconnected with a 'user_rejected' error", async () => {
    const w = fakeWallet({ reject: true });
    (window as any).ethereum = w.provider;
    mount();
    await waitFor(() => expect(text("status")).toBe("disconnected"));
    await userEvent.click(screen.getByText("connect"));
    await waitFor(() => expect(text("err")).toBe("user_rejected"));
    expect(text("status")).toBe("disconnected");
    expect(text("addr")).toBe("");
  });

  it("wrong network (Bradbury 4221) is detected; switching asks the wallet for Studio 0xf22f", async () => {
    const w = fakeWallet({ authorized: [ACCOUNT], chain: "0x107d" });
    (window as any).ethereum = w.provider;
    mount();
    await waitFor(() => expect(text("status")).toBe("connected"));
    expect(text("studio")).toBe("false");
    expect(text("chain")).toBe("4221");
    await userEvent.click(screen.getByText("switch"));
    await waitFor(() => expect(text("studio")).toBe("true"));
    expect(w.request).toHaveBeenCalledWith({ method: "wallet_switchEthereumChain", params: [{ chainId: "0xf22f" }] });
  });

  it("unknown network (4902) -> adds Studio with the official RPC/explorer, then switches", async () => {
    const w = fakeWallet({ authorized: [ACCOUNT], chain: "0x1", unknownChain: true });
    (window as any).ethereum = w.provider;
    mount();
    await waitFor(() => expect(text("status")).toBe("connected"));
    await userEvent.click(screen.getByText("switch"));
    await waitFor(() => expect(text("studio")).toBe("true"));
    const add = w.request.mock.calls.find((c) => c[0].method === "wallet_addEthereumChain")![0].params[0];
    expect(add).toMatchObject({ chainId: "0xf22f", rpcUrls: ["https://studio.genlayer.com/api"], blockExplorerUrls: ["https://explorer-studio.genlayer.com"], nativeCurrency: { symbol: "GEN", decimals: 18 } });
  });

  it("accountsChanged switches account; an empty list disconnects", async () => {
    const w = fakeWallet({ authorized: [ACCOUNT] });
    (window as any).ethereum = w.provider;
    mount();
    await waitFor(() => expect(text("status")).toBe("connected"));
    await w.emit("accountsChanged", ["0xdef0000000000000000000000000000000000002"]);
    expect(text("addr").toLowerCase()).toBe("0xdef0000000000000000000000000000000000002");
    await w.emit("accountsChanged", []);
    expect(text("status")).toBe("disconnected");
    expect(text("addr")).toBe("");
  });

  it("chainChanged toggles onStudio live", async () => {
    const w = fakeWallet({ authorized: [ACCOUNT] });
    (window as any).ethereum = w.provider;
    mount();
    await waitFor(() => expect(text("studio")).toBe("true"));
    await w.emit("chainChanged", "0x1");
    expect(text("studio")).toBe("false");
    await w.emit("chainChanged", "0xf22f");
    expect(text("studio")).toBe("true");
  });

  it("provider 'disconnect' event is handled", async () => {
    const w = fakeWallet({ authorized: [ACCOUNT] });
    (window as any).ethereum = w.provider;
    mount();
    await waitFor(() => expect(text("status")).toBe("connected"));
    await w.emit("disconnect");
    expect(text("status")).toBe("disconnected");
  });

  it("in-app disconnect is remembered across reloads (no silent reconnect)", async () => {
    const w = fakeWallet({ authorized: [ACCOUNT] });
    (window as any).ethereum = w.provider;
    const first = mount();
    await waitFor(() => expect(text("status")).toBe("connected"));
    await userEvent.click(screen.getByText("disc"));
    expect(text("status")).toBe("disconnected");
    first.unmount();
    mount();
    await waitFor(() => expect(text("status")).toBe("disconnected"));
  });
});
