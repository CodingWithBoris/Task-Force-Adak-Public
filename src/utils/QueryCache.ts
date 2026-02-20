/**
 * @file src/utils/QueryCache.ts
 * @description Provides reusable query cache utilities that centralize shared helper behavior used throughout TF-A features.
 */
import NodeCache from "node-cache";
import crypto from "crypto";
import logger from "./logger";

export class QueryCache {
  private cache: NodeCache;

    /**
 * @description Initializes QueryCache with dependencies required for shared utility behavior.
 * @param ttlSeconds - Input ttl seconds required to run this routine.
 */
constructor(ttlSeconds: number = 3600) {
    this.cache = new NodeCache({
      stdTTL: ttlSeconds,
      checkperiod: 120,
      useClones: false,
    });

    this.cache.on("expired", (key) => {
      logger.debug(`[Cache] Expired: ${key}`);
    });
  }

    /**
 * @description Generates key for shared utility behavior.
 * @param prefix - Input prefix required to generate output data.
 * @param inputs - Input inputs required to generate output data.
 * @returns Returns the computed result for this routine.
 */
private generateKey(prefix: string, ...inputs: any[]): string {
    const data = JSON.stringify(inputs);
    const hash = crypto.createHash("md5").update(data).digest("hex");
    return `${prefix}:${hash}`;
  }

    /**
 * @description Retrieves logic for shared utility behavior.
 * @param prefix - Input prefix required to retrieve the required data.
 * @param inputs - Input inputs required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
get<T>(prefix: string, ...inputs: any[]): T | undefined {
    const key = this.generateKey(prefix, ...inputs);
    const value = this.cache.get<T>(key);

    if (value !== undefined) {
      logger.debug(`[Cache] HIT: ${key}`);
    } else {
      logger.debug(`[Cache] MISS: ${key}`);
    }

    return value;
  }

    /**
 * @description Sets logic for shared utility behavior.
 * @param prefix - Input prefix required to apply state updates.
 * @param value - Input value required to apply state updates.
 * @param ttl - Input ttl required to apply state updates.
 * @param inputs - Input inputs required to apply state updates.
 * @returns True when the check passes; otherwise false.
 */
set<T>(prefix: string, value: T, ttl?: number, ...inputs: any[]): boolean {
    const key = this.generateKey(prefix, ...inputs);
    logger.debug(`[Cache] SET: ${key}`);
    return this.cache.set(key, value, ttl || 0);
  }

    /**
 * @description Handles logic for shared utility behavior.
 * @param prefix - Input prefix required to run this routine.
 * @param inputs - Input inputs required to run this routine.
 * @returns Returns the computed result for this routine.
 */
del(prefix: string, ...inputs: any[]): number {
    const key = this.generateKey(prefix, ...inputs);
    return this.cache.del(key);
  }

    /**
 * @description Handles logic for shared utility behavior.
 * @returns Completes after applying side effects for this routine.
 */
flush(): void {
    this.cache.flushAll();
    logger.info("[Cache] Flushed all entries");
  }

    /**
 * @description Retrieves stats for shared utility behavior.
 * @returns Returns the computed result for this routine.
 */
getStats() {
    return this.cache.getStats();
  }
}

export const aiQueryCache = new QueryCache(3600);
export const vectorSearchCache = new QueryCache(1800);
export const documentCache = new QueryCache(7200);
