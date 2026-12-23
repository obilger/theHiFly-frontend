import { act } from "react";
import { createRoot } from "react-dom/client";
import { useWorkspaceOwner } from "./useWorkspaceOwner";
global.IS_REACT_ACT_ENVIRONMENT = true;
const defaults = { symbol: "BTC-USD", velaState: null, workspaces: ["Default"] };
test.each(["desktop", "webview"])("%s starts with clean workspace on identity change and ignores old writes", async (layout) => {
  const node = document.createElement("div");
  const root = createRoot(node);
  let current;
  const seen = [];
  function View({id}) {
    current = useWorkspaceOwner(id, defaults);
    seen.push([id, current.values.velaState]);
    return <main data-layout={layout}>{current.values.symbol}:{current.values.workspaces.join(",")}</main>;
  }
  await act(async () => root.render(<View id="A" />));
  const A = current;
  act(() => { A.setters.velaState("private A"); A.setters.symbol("AAPL"); A.setters.workspaces(["A drawings"]); });
  expect(node.textContent).toBe("AAPL:A drawings");
  await act(async () => root.render(<View id="A" />));
  expect(current.values.velaState).toBe("private A");
  await act(async () => root.render(<View id="B" />));
  expect(seen.find(row => row[0] === "B")).toEqual(["B", null]);
  expect(node.textContent).toBe("BTC-USD:Default");
  const B = current;
  act(() => A.setters.velaState("late private A"));
  expect(current.values.velaState).toBeNull();
  await act(async () => root.render(<View />));
  act(() => B.setters.workspaces(["late B"]));
  expect(node.textContent).toBe("BTC-USD:Default");
  await act(async () => root.render(<View id="A" />));
  act(() => A.setters.velaState("late old A"));
  expect(current.values.velaState).toBeNull();
  act(() => root.unmount());
});
