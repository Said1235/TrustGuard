"use client";
import { useState } from "react";

export function CopyText({ value, display, label }: { value: string; display?: string; label: string }) {
  const [done, setDone] = useState<"idle" | "ok" | "fail">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setDone("ok");
    } catch {
      setDone("fail");
    }
    setTimeout(() => setDone("idle"), 1800);
  }
  return (
    <span style={{ display: "inline-flex", alignItems: "baseline", gap: ".6rem", flexWrap: "wrap" }}>
      <span className="mono" title={value}>{display ?? value}</span>
      <button type="button" className="link-btn small" onClick={copy} aria-label={`Copy ${label}`}>
        {done === "ok" ? "Copied" : done === "fail" ? "Copy failed" : "Copy"}
      </button>
    </span>
  );
}
