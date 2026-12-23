import { createAuthReplayBoundary } from "./authReplayBoundary";

test("a request stamped before a session change cannot be revived", () => {
  const boundary = createAuthReplayBoundary();
  const old = {};
  expect(boundary.stamp(old)).toBe(true);
  boundary.invalidate();
  expect(boundary.isCurrent(old)).toBe(false);
  expect(boundary.stamp(old)).toBe(false);
  expect(boundary.stamp({})).toBe(true);
});

test("cancelled requests are never current", () => {
  const boundary = createAuthReplayBoundary();
  const controller = new AbortController();
  const request = { signal: controller.signal };
  expect(boundary.stamp(request)).toBe(true);
  controller.abort();
  expect(boundary.isCurrent(request)).toBe(false);
});

test("an invalidated refresh is aborted and does not release a newer refresh", async () => {
  const boundary = createAuthReplayBoundary();
  let resolveFirst;
  let resolveSecond;
  let oldSignal;
  const first = boundary.refresh(signal => {
    oldSignal = signal;
    return new Promise(resolve => { resolveFirst = resolve; });
  });
  const queued = boundary.refresh(() => { throw Error("duplicate"); });
  expect(queued).toBe(first);
  await Promise.resolve();
  boundary.invalidate();
  expect(oldSignal.aborted).toBe(true);
  const second = boundary.refresh(() => new Promise(resolve => { resolveSecond = resolve; }));
  await Promise.resolve();
  resolveFirst(null);
  await first;
  expect(boundary.refresh(() => { throw Error("duplicate"); })).toBe(second);
  resolveSecond("fixture");
  expect(await second).toBe("fixture");
});
