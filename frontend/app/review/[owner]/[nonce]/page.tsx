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
      <div className="space-y-3">
        <h1 className="text-3xl">Invalid link</h1>
        <p className="note note-bad">The owner address or the nonce has an invalid format.</p>
        <Link href="/">← Back</Link>
      </div>
    );
  }
  return <ReviewDossier owner={getAddress(owner)} nonce={nonce} />;
}
