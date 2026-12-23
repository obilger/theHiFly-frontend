import { act } from "react";
import { createRoot } from "react-dom/client";
import { PineEditorPanel, TEMPLATES } from "./PineEditorPanel";
import { NEW_PANE_PINE_SCRIPT } from "./pineWorkspaceScripts";
import axios from "axios";

jest.mock("axios", () => ({ get: jest.fn() }));
jest.mock("../../i18n/LanguageContext", () => ({ useTranslation: () => ({ t: (key) => key }) }));
global.IS_REACT_ACT_ENVIRONMENT = true;

let host, root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  axios.get.mockResolvedValue({ data: { scripts: [] } });
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});
function find(id) {
  return host.querySelector(`[data-testid="${id}"]`);
}
async function render(props = {}) {
  const onRunScript = jest.fn();
  const onScriptChange = jest.fn();
  await act(async () => root.render(<PineEditorPanel isExpanded script={TEMPLATES.emaRibbon} onRunScript={onRunScript} onScriptChange={onScriptChange} {...props} />));
  return { onRunScript, onScriptChange };
}
test("a new desktop draft does not execute until explicitly added to a separate pane", async () => {
  const { onRunScript, onScriptChange } = await render({ desktopWeb: true, user: { user_id: "fixture" } });
  expect(find("pine-code-input").value).toBe(TEMPLATES.emaRibbon);
  act(() => find("pine-new-script").click());
  expect(find("pine-code-input").value).toBe(NEW_PANE_PINE_SCRIPT);
  expect(find("pine-editor-run-btn").textContent).toContain("pineEditor.addToNewPane");
  expect(onScriptChange).toHaveBeenCalledWith(NEW_PANE_PINE_SCRIPT);
  expect(onRunScript).not.toHaveBeenCalled();
  act(() => find("pine-editor-run-btn").click());
  expect(onRunScript).toHaveBeenCalledWith(NEW_PANE_PINE_SCRIPT);
});
test("anonymous users cannot run a new draft and the new action is desktop only", async () => {
  const onRequireAuth = jest.fn();
  const { onRunScript } = await render({ desktopWeb: true, onRequireAuth });
  act(() => find("pine-new-script").click());
  act(() => find("pine-editor-run-btn").click());
  expect(onRequireAuth).toHaveBeenCalledTimes(1);
  expect(onRunScript).not.toHaveBeenCalled();
  await render();
  expect(find("pine-new-script")).toBeNull();
});

test("ignores late private library results after account change, request failure and logout", async () => {
  let replyA, replyB;
  axios.get.mockImplementation((url) => {
    if (url.endsWith("/community-pinescripts")) return Promise.resolve({ data: {scripts: []} });
    return new Promise((resolve, reject) => {
      if (!replyA) replyA = resolve;
      else replyB = reject;
    });
  });
  await render({ desktopWeb: true, user: { user_id: "A" } });
  await render({ desktopWeb: true, user: { user_id: "B" } });
  await act(async () => {
    replyB(new Error("offline"));
    replyA({ data: { scripts: [{ id: "private-a", title: "Private A" }] } });
  });
  act(() => find("pine-tab-library").click());
  expect(host.textContent).not.toContain("Private A");
  expect(find("pine-tab-library").textContent).not.toMatch(/\(1\)/);
  await render({ desktopWeb: true });
  expect(host.textContent).not.toContain("Private A");
});
