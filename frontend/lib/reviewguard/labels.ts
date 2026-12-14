/** UI copy for contract vocabulary. Definitions paraphrase POLICY_TEXT in contracts/ReviewGuard.py. */
export const REASON_INFO: Record<string, { label: string; definition: string }> = {
  PROMOTIONAL_CONTENT: {
    label: "Promotional content",
    definition: "Contains a URL, a discount or promo code, a phone number, an email address, a social handle, or an explicit instruction to buy, order or visit something elsewhere. Enthusiasm or praise alone does not count.",
  },
  SPAM_LIKE_CONTENT: {
    label: "Spam-like content",
    definition: "Mechanically repeats the same word or phrase 3 or more times, or is stuffed with meaningless keywords or characters. Being short is not enough.",
  },
  INTERNAL_CONTRADICTION: {
    label: "Internal contradiction",
    definition: "Contains two factual statements about the same fact that cannot both be true. Opinions, mixed feelings or negative opinions are not contradictions.",
  },
  OFF_TOPIC_CONTENT: {
    label: "Off-topic content",
    definition: "Discusses only a clearly different subject and never mentions the given subject or its category.",
  },
};

export function reasonLabel(code: string): string {
  return REASON_INFO[code]?.label ?? `Unknown code (${code})`;
}

export const CLASSIFICATION_INFO: Record<string, { label: string; tone: "ok" | "warn" | "muted"; meaning: string }> = {
  NO_CLEAR_SIGNAL: {
    label: "No clear signal",
    tone: "ok",
    meaning: "The fixed policy found nothing clear. This is not a statement that the review is authentic.",
  },
  SUSPICIOUS_INDICATORS: {
    label: "Suspicious indicators",
    tone: "warn",
    meaning: "At least one textual indicator was found under the fixed policy. It does not prove the review is fake.",
  },
  INSUFFICIENT_CONTEXT: {
    label: "Insufficient context",
    tone: "muted",
    meaning: "The text has too little meaningful content to judge.",
  },
};

export const STATE_LABEL: Record<string, string> = {
  SUBMITTED: "Submitted, not evaluated",
  EVALUATED: "Evaluated",
};
