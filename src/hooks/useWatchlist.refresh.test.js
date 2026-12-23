import React, { act } from "react";
import { createRoot } from "react-dom/client";
import axios from "axios";
import { useWatchlist } from "./useWatchlist";

jest.mock("axios", () => ({ get: jest.fn(), put: jest.fn() }));
jest.mock("@/lib/backendUrl", () => ({ BACKEND_URL: "https://example.test" }));
global.IS_REACT_ACT_ENVIRONMENT = true;

const result = (title, id = "main", activeId = id) => ({
  data: { state: { activeId, lists: [{ id, name: title, color: "#2962ff", sections: [{ title, symbols: ["AAPL"] }] }] } },
});
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
};
const userA = { user_id: "A" };
const userB = { user_id: "B" };

describe("mobile watchlist server refresh", () => {
  let root;
  let latest;
  function Fixture({ user }) {
    latest = useWatchlist(user);
    return React.createElement("span", null, latest.sections.map((s) => s.title).join(", "));
  }
  async function render(user) {
    await act(async () => root.render(React.createElement(Fixture, { user })));
  }
  async function refresh() {
    let outcome;
    await act(async () => { outcome = await latest.refresh(); });
    return outcome;
  }
  async function flushSave() {
    await act(async () => jest.advanceTimersByTime(900));
  }

  beforeEach(() => {
    jest.useFakeTimers();
    jest.resetAllMocks();
    localStorage.clear();
    root = createRoot(document.createElement("div"));
    axios.put.mockResolvedValue({});
  });
  afterEach(() => {
    act(() => root.unmount());
    jest.useRealTimers();
  });

  test("replaces a deleted remote section without issuing a PUT and caches the result", async () => {
    axios.get.mockResolvedValueOnce(result("Deleted on web")).mockResolvedValueOnce(result("Current server section"));
    await render(userA);
    expect(latest.sections[0].title).toBe("Deleted on web");
    expect(await refresh()).toBe(true);
    await flushSave();
    expect(latest.sections[0].title).toBe("Current server section");
    expect(axios.get).toHaveBeenCalledTimes(2);
    expect(axios.put).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem("tv-clone-watchlists-user-v1:A")).lists[0].sections[0].title)
      .toBe("Current server section");
  });

  test("preserves the selected list if it exists and falls back when it is deleted", async () => {
    const initial = result("List one");
    initial.data.state.lists.push(result("List two", "second").data.state.lists[0]);
    const server = result("List one updated");
    server.data.state.lists.push(result("List two updated", "second").data.state.lists[0]);
    axios.get.mockResolvedValueOnce(initial).mockResolvedValueOnce(server).mockResolvedValueOnce(result("Only remaining", "main", "second"));
    await render(userA);
    act(() => latest.setActive("second"));
    await flushSave();
    expect(await refresh()).toBe(true);
    expect(latest.active.id).toBe("second");
    expect(await refresh()).toBe(true);
    expect(latest.active.id).toBe("main");
    await flushSave();
    expect(axios.put).toHaveBeenCalledTimes(1);
  });

  test("does not fetch or discard while a local edit is pending or its write failed", async () => {
    axios.get.mockResolvedValueOnce(result("Initial"));
    axios.put.mockRejectedValueOnce(new Error("offline"));
    await render(userA);
    act(() => latest.renameSection("Initial", "Pending locally"));
    expect(await refresh()).toBe(false);
    await flushSave();
    expect(await refresh()).toBe(false);
    expect(latest.sections[0].title).toBe("Pending locally");
    expect(axios.get).toHaveBeenCalledTimes(1);
  });

  test("ignores an in-flight read if a new local edit wins", async () => {
    const read = deferred();
    axios.get.mockResolvedValueOnce(result("Initial")).mockReturnValueOnce(read.promise);
    await render(userA);
    let operation;
    act(() => { operation = latest.refresh(); });
    expect(await refresh()).toBe(null);
    act(() => latest.renameSection("Initial", "Edited during request"));
    await act(async () => read.resolve(result("Older response")));
    expect(await operation).toBe(null);
    await flushSave();
    expect(latest.sections[0].title).toBe("Edited during request");
    expect(axios.put).toHaveBeenCalledTimes(1);
  });

  test("ignores a late response from the previous account; no guest request", async () => {
    const read = deferred();
    axios.get.mockResolvedValueOnce(result("Account A")).mockReturnValueOnce(read.promise).mockResolvedValueOnce(result("Account B"));
    await render(userA);
    let operation;
    act(() => { operation = latest.refresh(); });
    const signal = axios.get.mock.calls[1][1].signal;
    await render(userB);
    expect(signal.aborted).toBe(true);
    await act(async () => read.resolve(result("Stale Account A")));
    expect(await operation).toBe(null);
    expect(latest.sections[0].title).toBe("Account B");
    await render(null);
    expect(await refresh()).toBe(null);
    await flushSave();
    expect(axios.get).toHaveBeenCalledTimes(3);
    expect(axios.put).not.toHaveBeenCalled();
  });

  test("keeps the existing list on an invalid response or connection failure, and allows retry", async () => {
    axios.get.mockResolvedValueOnce(result("Cached"))
      .mockResolvedValueOnce({ data: { state: { lists: "invalid" } } })
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(result("Later"));
    await render(userA);
    expect(await refresh()).toBe(false);
    expect(await refresh()).toBe(false);
    expect(latest.sections[0].title).toBe("Cached");
    expect(await refresh()).toBe(true);
    expect(latest.sections[0].title).toBe("Later");
    await flushSave();
    expect(axios.put).not.toHaveBeenCalled();
  });
});
