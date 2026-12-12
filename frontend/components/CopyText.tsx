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
    <span className="inline-flex items-center gap-2 align-middle">
      <span className="mono" title={value}>{display ?? value}</span>
      <button type="button" className="btn btn-quiet !min-h-0 !p-0 text-xs" onClick={copy} aria-label={`Copy ${label}`}>
        {done === "ok" ? "Copied" : done === "fail" ? "Copy failed" : "Copy"}
      </button>
    </span>
  );
}
