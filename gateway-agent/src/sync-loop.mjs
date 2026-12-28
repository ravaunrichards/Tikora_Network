export function startTelemetrySyncLoop({
  run,
  intervalMs = 60_000,
  setIntervalImpl = setInterval,
  clearIntervalImpl = clearInterval,
  onSuccess = () => {},
  onError = () => {}
} = {}) {
  if (typeof run !== "function") {
    throw new TypeError("A telemetry sync run function is required.");
  }
  if (!Number.isSafeInteger(intervalMs) || intervalMs < 1_000) {
    throw new RangeError("Telemetry sync interval must be at least 1000 ms.");
  }

  let stopped = false;
  let inFlight = false;

  const reportError = error => {
    try { onError(error); } catch { /* Logging callbacks must not stop the loop. */ }
  };

  const tick = async () => {
    if (stopped || inFlight) return;
    inFlight = true;
    try {
      const result = await run();
      if (!stopped) {
        try { onSuccess(result); } catch (error) { reportError(error); }
      }
    } catch (error) {
      if (!stopped) reportError(error);
    } finally {
      inFlight = false;
    }
  };

  const timer = setIntervalImpl(() => { void tick(); }, intervalMs);
  if (timer && typeof timer.unref === "function") timer.unref();
  void tick();

  return () => {
    if (stopped) return;
    stopped = true;
    clearIntervalImpl(timer);
  };
}
