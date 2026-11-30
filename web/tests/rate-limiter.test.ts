import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  TokenBucket,
  getGroqRateLimiter,
  __resetGroqRateLimiterForTests,
} from "../src/lib/core/ai/rate-limiter";

describe("TokenBucket", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows up to `capacity` requests immediately, then makes the next one wait", async () => {
    const bucket = new TokenBucket(60); // 1 token/sec, easy to reason about

    for (let i = 0; i < 60; i++) {
      await bucket.acquire();
    }

    let resolved = false;
    bucket.acquire().then(() => {
      resolved = true;
    });

    await vi.advanceTimersByTimeAsync(500);
    expect(resolved).toBe(false);

    await vi.advanceTimersByTimeAsync(600);
    expect(resolved).toBe(true);
  });

  it("refills over time up to capacity", async () => {
    const bucket = new TokenBucket(60); // 1 token/sec

    for (let i = 0; i < 60; i++) {
      await bucket.acquire();
    }

    await vi.advanceTimersByTimeAsync(3000); // +3 tokens

    for (let i = 0; i < 3; i++) {
      await bucket.acquire();
    }

    let resolved = false;
    bucket.acquire().then(() => {
      resolved = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(resolved).toBe(false);
  });
});

describe("getGroqRateLimiter", () => {
  const ORIGINAL_ENV = process.env.LLM_RATE_LIMIT_RPM;

  afterEach(() => {
    process.env.LLM_RATE_LIMIT_RPM = ORIGINAL_ENV;
    __resetGroqRateLimiterForTests();
  });

  it("returns the same shared bucket instance across calls", () => {
    __resetGroqRateLimiterForTests();
    const a = getGroqRateLimiter();
    const b = getGroqRateLimiter();
    expect(a).toBe(b);
  });

  it("honors LLM_RATE_LIMIT_RPM when the singleton is first created", async () => {
    __resetGroqRateLimiterForTests();
    process.env.LLM_RATE_LIMIT_RPM = "2";
    vi.useFakeTimers();

    const bucket = getGroqRateLimiter();
    await bucket.acquire();
    await bucket.acquire();

    let resolved = false;
    bucket.acquire().then(() => {
      resolved = true;
    });
    await vi.advanceTimersByTimeAsync(100);
    expect(resolved).toBe(false);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(resolved).toBe(true);

    vi.useRealTimers();
  });
});
