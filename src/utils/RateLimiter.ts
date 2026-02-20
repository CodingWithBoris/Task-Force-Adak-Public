/**
 * @file src/utils/RateLimiter.ts
 * @description Provides reusable rate limiter utilities that centralize shared helper behavior used throughout TF-A features.
 */
import logger from "./logger";

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

export class RateLimiter {
  private limits: Map<string, RateLimitEntry> = new Map();
  private config: RateLimitConfig;

    /**
 * @description Initializes RateLimiter with dependencies required for shared utility behavior.
 * @param config - Input config required to run this routine.
 */
constructor(config: RateLimitConfig) {
    this.config = config;

    setInterval(() => this.cleanup(), 60000);
  }

    /**
 * @description Checks limit for shared utility behavior.
 * @param userId - Input user id required to check the current state.
 * @param action - Input action required to check the current state.
 * @returns True when the check passes; otherwise false.
 */
async checkLimit(userId: string, action: string): Promise<boolean> {
    const key = `${userId}:${action}`;
    const now = Date.now();
    const entry = this.limits.get(key);

    if (!entry || now > entry.resetTime) {
      this.limits.set(key, {
        count: 1,
        resetTime: now + this.config.windowMs,
      });
      return true;
    }

    if (entry.count >= this.config.maxRequests) {
      logger.warn(`[RateLimit] User ${userId} exceeded limit for ${action}`);
      return false;
    }

    entry.count++;
    return true;
  }

    /**
 * @description Retrieves remaining time for shared utility behavior.
 * @param userId - Input user id required to retrieve the required data.
 * @param action - Input action required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
getRemainingTime(userId: string, action: string): number {
    const key = `${userId}:${action}`;
    const entry = this.limits.get(key);
    if (!entry) return 0;
    return Math.max(0, entry.resetTime - Date.now());
  }

    /**
 * @description Handles logic for shared utility behavior.
 * @returns Completes after applying side effects for this routine.
 */
private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.limits.entries()) {
      if (now > entry.resetTime) {
        this.limits.delete(key);
      }
    }
  }
}

export const aiChatLimiter = new RateLimiter({
  windowMs: 60000,
  maxRequests: 10,
});

export const aiImageLimiter = new RateLimiter({
  windowMs: 60000,
  maxRequests: 3,
});

export const examGradeLimiter = new RateLimiter({
  windowMs: 300000,
  maxRequests: 2,
});

export const eidGenerationLimiter = new RateLimiter({
  windowMs: 60000,
  maxRequests: 5,
});
