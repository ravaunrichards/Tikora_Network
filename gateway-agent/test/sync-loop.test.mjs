import test from "node:test";
import assert from "node:assert/strict";
import { startTelemetrySyncLoop } from "../src/sync-loop.mjs";

const flush = () => new Promise(resolve => setImmediate(resolve));

test("starts immediately, repeats, and stops without further uploads", async () => {
  let scheduledTick;
  let cleared = false;
  let calls = 0;
  const successes = [];
  const stop = startTelemetrySyncLoop({
    intervalMs: 30_000,
    run: async () => ({ sequence: ++calls }),
    setIntervalImpl: callback => {
      scheduledTick = callback;
      return { unref() {} };
    },
    clearIntervalImpl: () => { cleared = true; },
    onSuccess: result => successes.push(result.sequence)
  });

  assert.equal(calls, 1, "first sync starts immediately");
  await flush();
  assert.deepEqual(successes, [1]);

  scheduledTick();
  await flush();
  assert.equal(calls, 2);
  assert.deepEqual(successes, [1, 2]);

  stop();
  assert.equal(cleared, true);
  scheduledTick();
  await flush();
  assert.equal(calls, 2, "stopped loop does not start another sync");
});

test("does not overlap uploads when a sync takes longer than the interval", async () => {
  let scheduledTick;
  let releaseFirst;
  let calls = 0;
  const first = new Promise(resolve => { releaseFirst = resolve; });
  const stop = startTelemetrySyncLoop({
    intervalMs: 30_000,
    run: async () => {
      calls += 1;
      if (calls === 1) return first;
      return { sequence: calls };
    },
    setIntervalImpl: callback => {
      scheduledTick = callback;
      return { unref() {} };
    },
    clearIntervalImpl: () => {}
  });

  assert.equal(calls, 1);
  scheduledTick();
  await flush();
  assert.equal(calls, 1, "a second run is skipped while the first is in flight");

  releaseFirst({ sequence: 1 });
  await flush();
  scheduledTick();
  await flush();
  assert.equal(calls, 2);

  stop();
});

test("reports failures and continues on the next interval", async () => {
  let scheduledTick;
  let calls = 0;
  const errors = [];
  const stop = startTelemetrySyncLoop({
    intervalMs: 30_000,
    run: async () => {
      calls += 1;
      if (calls === 1) throw new Error("temporary failure");
      return { ok: true };
    },
    setIntervalImpl: callback => {
      scheduledTick = callback;
      return { unref() {} };
    },
    clearIntervalImpl: () => {},
    onError: error => errors.push(error.message)
  });

  await flush();
  assert.deepEqual(errors, ["temporary failure"]);
  scheduledTick();
  await flush();
  assert.equal(calls, 2);

  stop();
});

test("rejects invalid sync intervals", () => {
  assert.throws(() => startTelemetrySyncLoop({ run: async () => {}, intervalMs: 999 }), /at least 1000 ms/);
  assert.throws(() => startTelemetrySyncLoop({ intervalMs: 1000 }), /run function is required/);
});
