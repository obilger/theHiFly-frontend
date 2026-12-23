import { act } from "react";
import { createRoot } from "react-dom/client";
import axios from "axios";
import { toast } from "sonner";
import { useAlerts } from "./useAlerts";
jest.mock("axios", () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), warning: jest.fn(), dismiss: jest.fn() } }));
global.IS_REACT_ACT_ENVIRONMENT = true;

let host, root, current;
const quotes = {};
function View({ owner, enabled }) { current = useAlerts(quotes, owner, enabled); return current.alerts.map(item => item.id).join(","); }
const render = (owner, enabled = true) => act(async () => root.render(<View owner={owner} enabled={enabled} />));
beforeEach(() => {
  jest.resetAllMocks();
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(() => act(() => root.unmount()));

test("hides private alerts and lets a guest refresh local alerts without HTTP", async () => {
  axios.get.mockResolvedValueOnce({data:[{id:"A", status:"triggered"}]});
  await render("A");
  expect(host.textContent).toBe("A");
  expect(current.triggeredCount).toBe(1);
  axios.get.mockRejectedValueOnce(new Error("offline"));
  await render("B");
  expect(host.textContent).toBe("");
  expect(current.triggeredCount).toBe(0);
  await render(undefined);
  expect(host.textContent).toBe("");
  let guest;
  await act(async () => {
    guest = await current.create({ symbol: "BTC-USD", price: 10 });
  });
  expect(host.textContent).toBe(guest.id);
  await act(async () => current.refresh());
  expect(host.textContent).toBe(guest.id);
  expect(current.alerts).toEqual([guest]);
  expect(axios.get).toHaveBeenCalledTimes(2);
  expect(axios.post).not.toHaveBeenCalled();

  axios.get.mockResolvedValueOnce({data:[{id:"B"}]});
  await render("B");
  expect(host.textContent).toBe("B");
  await render(undefined);
  expect(host.textContent).toBe("");
  expect(axios.get).toHaveBeenCalledTimes(3);
});

test("discards late A refresh and mutation, even when A is selected again", async () => {
  let reply, created;
  axios.get.mockImplementationOnce(() => new Promise(resolve => { reply = resolve; }))
    .mockResolvedValueOnce({data:[{id:"B"}]})
    .mockResolvedValueOnce({data:[{id:"new A"}]});
  axios.post.mockImplementationOnce(() => new Promise(resolve => { created = resolve; }));
  await render("A");
  const pending = current.create({});
  await render("B");
  expect(host.textContent).toBe("B");
  await render("A");
  await act(async () => {
    reply({data:[{id:"old A"}]});
    created({data:{id:"private old A"}});
    expect(await pending).toBeUndefined();
  });
  expect(host.textContent).toBe("new A");
  expect(toast.success).not.toHaveBeenCalled();
});

test("disabled chart never requests account alerts and resumed owners can create and edit", async () => {
  await render(undefined, false);
  await act(async () => {
    await current.refresh();
    await current.create({});
    await current.update("fixture", {});
    await current.remove("fixture");
    await current.reset("fixture");
  });
  expect(axios.get).not.toHaveBeenCalled();
  expect(axios.post).not.toHaveBeenCalled();
  expect(axios.put).not.toHaveBeenCalled();
  expect(axios.delete).not.toHaveBeenCalled();

  axios.get.mockResolvedValueOnce({data:[{id:"A"}]});
  await render("A");
  expect(host.textContent).toBe("A");
  axios.get.mockResolvedValueOnce({data:[{id:"B"}]});
  await render("B");
  axios.post.mockResolvedValueOnce({data:{id:"B-new", symbol:"BTC-USD", price:10}});
  await act(async () => current.create({}));
  expect(host.textContent).toBe("B-new,B");
  axios.put.mockResolvedValueOnce({data:{id:"B-edit"}});
  await act(async () => current.update("B-new", {}));
  expect(host.textContent).toBe("B-edit,B");
  axios.delete.mockResolvedValueOnce({data:{}});
  await act(async () => current.remove("B-edit"));
  expect(host.textContent).toBe("B");

  await render(undefined, false);
  expect(host.textContent).toBe("");
  expect(axios.get).toHaveBeenCalledTimes(2);
});
