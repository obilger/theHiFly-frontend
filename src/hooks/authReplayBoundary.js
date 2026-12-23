export function createAuthReplayBoundary() {
  let generation = 0;
  let flight = null;

  function invalidate() {
    generation += 1;
    const previous = flight;
    flight = null;
    previous?.controller.abort();
  }

  function isCurrent(request) {
    return request?.authReplayGeneration === generation && !request.signal?.aborted;
  }

  function stamp(request) {
    if (request.authReplayGeneration == null) request.authReplayGeneration = generation;
    return isCurrent(request);
  }

  function refresh(start) {
    if (flight) return flight.promise;
    const controller = new AbortController();
    const active = { controller, promise: null };
    flight = active;
    active.promise = Promise.resolve()
      .then(() => !controller.signal.aborted && start(controller.signal))
      .finally(() => { if (flight === active) flight = null; });
    return active.promise;
  }

  return { invalidate, isCurrent, stamp, refresh };
}
