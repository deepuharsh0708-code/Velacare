import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BoundedTtlCache,
  ConcurrencyLimiter,
  executeResilientAi,
  isTransientUpstreamError,
  parseJsonSafely,
} from './resilience';

test('parseJsonSafely strips markdown code fences', () => {
  const parsed = parseJsonSafely<{ ok: boolean }>('```json\n{"ok":true}\n```');
  assert.equal(parsed.ok, true);
});

test('isTransientUpstreamError detects 503 high load demand errors', () => {
  assert.equal(
    isTransientUpstreamError(new Error('503 gemini-4-hydrogen is currently high load demand. services in demand are usually temporarily')),
    true,
  );
  assert.equal(isTransientUpstreamError(new Error('403 PERMISSION_DENIED')), false);
});

test('executeResilientAi retries 503 and falls back to secondary model cleanly', async () => {
  const tried: string[] = [];
  const result = await executeResilientAi({
    models: ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
    attemptsPerModel: 2,
    baseDelayMs: 1,
    sleepFn: async () => {},
    invokeModel: async (model) => {
      tried.push(model);
      if (model === 'gemini-4-hydrogen') {
        throw new Error('503 gemini-4-hydrogen is currently high load demand');
      }
      return { diagnosis: 'Resolved via fallback', model };
    },
  });

  assert.deepEqual(tried, [
    'gemini-4-hydrogen',
    'gemini-4-hydrogen',
    'gemini-3.5-flash-lite',
  ]);
  assert.equal(result.model, 'gemini-3.5-flash-lite');
});

test('executeResilientAi coalesces concurrent identical requests and serves TTL cache', async () => {
  let invocations = 0;
  const cache = new BoundedTtlCache<{ answer: number }>(10, 60_000);
  const inFlight = new Map<string, Promise<{ answer: number }>>();

  const makeCall = () =>
    executeResilientAi({
      cacheKey: 'same-rx-hash',
      cache,
      inFlight,
      sleepFn: async () => {},
      invokeModel: async () => {
        invocations += 1;
        await new Promise((r) => setTimeout(r, 10));
        return { answer: 42 };
      },
    });

  const [a, b, c] = await Promise.all([makeCall(), makeCall(), makeCall()]);
  assert.equal(invocations, 1);
  assert.equal(a.answer, 42);
  assert.equal(b.answer, 42);
  assert.equal(c.answer, 42);

  // Subsequent call hits cache without invoking upstream
  const d = await makeCall();
  assert.equal(invocations, 1);
  assert.equal(d.answer, 42);
});

test('ConcurrencyLimiter caps simultaneous executions without dropping queued requests', async () => {
  const limiter = new ConcurrencyLimiter(2, 10, 5000);
  let active = 0;
  let maxObserved = 0;

  await Promise.all(
    Array.from({ length: 6 }, () =>
      limiter.run(async () => {
        active += 1;
        maxObserved = Math.max(maxObserved, active);
        await new Promise((r) => setTimeout(r, 10));
        active -= 1;
      }),
    ),
  );

  assert.equal(maxObserved, 2);
});
