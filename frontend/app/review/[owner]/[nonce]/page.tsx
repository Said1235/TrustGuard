"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { getAddress, isAddress } from "viem";
import { ReviewDossier } from "@/components/ReviewDossier";

const NONCE_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** Malformed %-sequences in a hand-edited URL must show "invalid link", never crash the page. */
function safeDecode(v: string | undefined): string {
  try {
    return decodeURIComponent(v ?? "");
  } catch {
    return "";
  }
}

export default function ReviewPage() {
  const p = useParams<{ owner: string; nonce: string }>();
  const owner = safeDecode(p.owner);
  const nonce = safeDecode(p.nonce);
  if (!isAddress(owner, { strict: false }) || !NONCE_RE.test(nonce)) {
    return (
      <div className="wrap page-head">
        <h1 className="h1">Invalid link</h1>
        <p className="notice is-bad" style={{ marginTop: "1rem" }}>The owner address or the nonce has an invalid format.</p>
        <p style={{ marginTop: "1rem" }}><Link href="/">Back to Examine</Link></p>
      </div>
    );
  }
  return <ReviewDossier owner={getAddress(owner)} nonce={nonce} />;
}
