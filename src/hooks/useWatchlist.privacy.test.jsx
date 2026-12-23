import { act } from "react";
import { createRoot } from "react-dom/client";
import axios from "axios";
import { useWatchlist } from "./useWatchlist";

jest.mock("axios", () => ({ get: jest.fn(), put: jest.fn() }));
global.IS_REACT_ACT_ENVIRONMENT = true;
const cacheKey = (id) => "tv-clone-watchlists-user-v1:" + id;
const fixture = (name) => ({ activeId: "main", lists: [{ id: "main", name, sections: [{ title: "", symbols: [name] }] }] });
let host, root, current, renders;
function View({ user }) {
  current = useWatchlist(user);
  renders.push([user?.user_id, current.active.name]);
  return <div>{current.active.name}:{current.allSymbols.join(",")}</div>;
}
const view = (user) => act(async () => root.render(<View user={user} />));
beforeEach(() => {
  jest.resetAllMocks();
  localStorage.clear();
  host = document.createElement("div");
  root = createRoot(host);
  renders = [];
});
afterEach(() => act(() => root.unmount()));

test("first B render and failure can only show B cache; old writes and guest are isolated", async () => {
  localStorage.setItem(cacheKey("A"), JSON.stringify(fixture("Private A")));
  localStorage.setItem(cacheKey("B"), JSON.stringify(fixture("Private B")));
  let finishA;
  axios.get.mockImplementationOnce(() => new Promise(resolve => { finishA = resolve; })).mockRejectedValueOnce(new Error("offline"));
  await view({user_id:"A"});
  const A = current;
  expect(host.textContent).toContain("Private A");
  await view({user_id:"B"});
  expect(renders.find(row => row[0] === "B")).toEqual(["B", "Private B"]);
  await act(async () => {
    A.add("stale edit");
    finishA({data:{state:fixture("late A")}});
  });
  expect(host.textContent).toBe("Private B:Private B");
  expect(axios.put).not.toHaveBeenCalled();
  expect(localStorage.getItem(cacheKey("A"))).not.toContain("late A");
  await view(null);
  expect(host.textContent).toContain("US Markets");
  expect(host.textContent).not.toContain("Private B");
});

test("late pull-to-refresh cannot restore A on B and B can refresh", async () => {
  let finishRefresh;
  axios.get.mockResolvedValueOnce({data:{state:fixture("A")}})
    .mockImplementationOnce(() => new Promise(resolve => { finishRefresh = resolve; }))
    .mockResolvedValueOnce({data:{state:fixture("B")}})
    .mockResolvedValueOnce({data:{state:fixture("B updated")}});
  await view({user_id:"A"});
  const pending = current.refresh();
  await view({user_id:"B"});
  await act(async () => {
    finishRefresh({data:{state:fixture("late A")}});
    expect(await pending).toBeNull();
    expect(await current.refresh()).toBe(true);
  });
  expect(host.textContent).toBe("B updated:B updated");
  expect(axios.put).not.toHaveBeenCalled();
});
