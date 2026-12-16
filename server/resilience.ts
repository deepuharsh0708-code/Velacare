import crypto from 'crypto';

export const RESILIENT_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
] as const;

export function isTransientUpstreamError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('502') ||
    lower.includes('504') ||
    lower.includes('429') ||
    lower.includes('unavailable') ||
    lower.includes('high load') ||
    lower.includes('demand') ||
    lower.includes('overloaded') ||
    lower.includes('resource_exhausted') ||
    lower.includes('temporarily') ||
    lower.includes('timeout') ||
    lower.includes('etimedout') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed')
  );
}

export function isAuthOrConfigError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('403') ||
    raw.includes('401')
  );
}

export function parseJsonSafely<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(unfenced) as T;
}

export function hashRequestKey(parts: unknown[]): string {
  const hash = crypto.createHash('sha256');
  for (const part of parts) {
    hash.update(typeof part === 'string' ? part : JSON.stringify(part));
    hash.update('|');
  }
  return hash.digest('hex');
}

export class BoundedTtlCache<V> {
  private readonly store = new Map<string, { value: V; expiresAt: number }>();
  private readonly maxEntries: number;
  private readonly ttlMs: number;

  constructor(maxEntries = 150, ttlMs = 15 * 60 * 1000) {
    this.maxEntries = maxEntries;
    this.ttlMs = ttlMs;
  }

  get(key: string, now = Date.now()): V | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= now) {
      this.store.delete(key);
      return undefined;
    }
    // Refresh recency
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: string, value: V, now = Date.now()): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, { value, expiresAt: now + this.ttlMs });
  }
}

export class ConcurrencyLimiter {
  private active = 0;
  private readonly queue: Array<{
    resolve: () => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }> = [];
  private readonly maxConcurrent: number;
  private readonly maxQueueSize: number;
  private readonly queueTimeoutMs: number;

  constructor(maxConcurrent = 8, maxQueueSize = 48, queueTimeoutMs = 25000) {
    this.maxConcurrent = maxConcurrent;
    this.maxQueueSize = maxQueueSize;
    this.queueTimeoutMs = queueTimeoutMs;
  }

  async run<T>(fn: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await fn();
    } finally {
      this.release();
    }
  }

  private acquire(): Promise<void> {
    if (this.active < this.maxConcurrent) {
      this.active += 1;
      return Promise.resolve();
    }
    if (this.queue.length >= this.maxQueueSize) {
      return Promise.reject(
        new Error('503 Server is handling peak traffic right now. Please retry in a few seconds.'),
      );
    }
    return new Promise((resolve, reject) => {
      const waiter = {
        resolve: () => {
          clearTimeout(waiter.timer);
          resolve();
        },
        reject: (err: Error) => {
          clearTimeout(waiter.timer);
          reject(err);
        },
        timer: setTimeout(() => {
          const idx = this.queue.indexOf(waiter);
          if (idx >= 0) this.queue.splice(idx, 1);
          reject(new Error('503 Request timed out waiting for AI capacity. Please retry.'));
        }, this.queueTimeoutMs),
      };
      this.queue.push(waiter);
    });
  }

  private release(): void {
    const next = this.queue.shift();
    if (next) {
      next.resolve();
    } else {
      this.active = Math.max(0, this.active - 1);
    }
  }
}

export interface ResilientExecutorOptions<T> {
  cacheKey?: string;
  cache?: BoundedTtlCache<T>;
  inFlight?: Map<string, Promise<T>>;
  limiter?: ConcurrencyLimiter;
  models?: readonly string[];
  attemptsPerModel?: number;
  baseDelayMs?: number;
  sleepFn?: (ms: number) => Promise<void>;
  invokeModel: (model: string) => Promise<T>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function executeResilientAi<T>(opts: ResilientExecutorOptions<T>): Promise<T> {
  const {
    cacheKey,
    cache,
    inFlight,
    limiter,
    models = RESILIENT_MODELS,
    attemptsPerModel = 2,
    baseDelayMs = 350,
    sleepFn = defaultSleep,
    invokeModel,
  } = opts;

  if (cacheKey && cache) {
    const cached = cache.get(cacheKey);
    if (cached !== undefined) {
      return cached;
    }
  }

  if (cacheKey && inFlight) {
    const existing = inFlight.get(cacheKey);
    if (existing) {
      return existing;
    }
  }

  const runWork = async (): Promise<T> => {
    let lastError: unknown;

    for (let m = 0; m < models.length; m += 1) {
      const model = models[m];
      for (let attempt = 0; attempt < attemptsPerModel; attempt += 1) {
        try {
          const result = await invokeModel(model);
          if (cacheKey && cache) {
            cache.set(cacheKey, result);
          }
          return result;
        } catch (err) {
          lastError = err;
          if (isAuthOrConfigError(err)) {
            throw err;
          }
          const transient = isTransientUpstreamError(err);
          const hasAnotherAttempt = attempt + 1 < attemptsPerModel;
          if (transient && hasAnotherAttempt) {
            const jitter = Math.floor(Math.random() * 140);
            await sleepFn(baseDelayMs * Math.pow(2, attempt) + jitter);
            continue;
          }
          // If transient or model-specific failure and another model exists, break to fallback model
          if (transient && m + 1 < models.length) {
            break;
          }
          if (!transient) {
            throw err;
          }
        }
      }
    }

    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  };

  const promise = (limiter ? limiter.run(runWork) : runWork()).finally(() => {
    if (cacheKey && inFlight) {
      inFlight.delete(cacheKey);
    }
  });

  if (cacheKey && inFlight) {
    inFlight.set(cacheKey, promise);
  }

  return promise;
}
