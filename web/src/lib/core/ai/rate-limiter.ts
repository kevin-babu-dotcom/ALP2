/**
 * Token-bucket rate limiter for outgoing Groq calls (Step 1F).
 *
 * One shared bucket for the whole process — there's a single Groq API key
 * serving every student, so this caps total outbound RPM regardless of which
 * request triggered it. When the bucket is empty, `acquire()` waits instead
 * of rejecting; callers (the Groq call path) just get a slower await, not an
 * error, so submissions queue rather than fail.
 */

import { getAiProvider } from "./client";

const DEFAULT_RPM = 25;
/** Gemini free tier is 15 RPM; leave headroom. */
const DEFAULT_RPM_GEMINI = 12;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class TokenBucket {
  private readonly capacity: number;
  private readonly refillMsPerToken: number;
  private tokens: number;
  private lastRefill: number;

  constructor(requestsPerMinute: number) {
    this.capacity = requestsPerMinute;
    this.refillMsPerToken = 60_000 / requestsPerMinute;
    this.tokens = requestsPerMinute;
    this.lastRefill = Date.now();
  }

  private refill(): void {
    const now = Date.now();
    const elapsedMs = now - this.lastRefill;
    if (elapsedMs <= 0) return;

    const tokensToAdd = elapsedMs / this.refillMsPerToken;
    if (tokensToAdd > 0) {
      this.tokens = Math.min(this.capacity, this.tokens + tokensToAdd);
      this.lastRefill = now;
    }
  }

  /** Resolves once a token is available, consuming it. Waits rather than rejecting. */
  async acquire(): Promise<void> {
    for (;;) {
      this.refill();
      if (this.tokens >= 1) {
        this.tokens -= 1;
        return;
      }
      const msUntilNextToken = this.refillMsPerToken * (1 - this.tokens);
      await sleep(Math.max(10, Math.ceil(msUntilNextToken)));
    }
  }
}

function readRpmFromEnv(): number {
  const defaultRpm = getAiProvider() === "gemini" ? DEFAULT_RPM_GEMINI : DEFAULT_RPM;
  const raw = Number(process.env.LLM_RATE_LIMIT_RPM ?? defaultRpm);
  return Number.isFinite(raw) && raw > 0 ? raw : defaultRpm;
}

let sharedGroqBucket: TokenBucket | null = null;

/** The single bucket shared by all Groq calls across the whole app. */
export function getGroqRateLimiter(): TokenBucket {
  if (!sharedGroqBucket) {
    sharedGroqBucket = new TokenBucket(readRpmFromEnv());
  }
  return sharedGroqBucket;
}

/** Test-only: drop the singleton so the next getGroqRateLimiter() re-reads env/rpm. */
export function __resetGroqRateLimiterForTests(): void {
  sharedGroqBucket = null;
}
