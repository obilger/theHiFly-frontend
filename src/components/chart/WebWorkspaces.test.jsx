import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { WebWorkspaceMenu } from "./WebWorkspaceMenu";
import { WebWorkspaceNameDialog } from "./WebWorkspaceNameDialog";
import { LanguageProvider } from "@/i18n/LanguageContext";

global.IS_REACT_ACT_ENVIRONMENT = true;

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

const item = (id) => document.querySelector(`[data-testid="${id}"]`);
const workspaceA = { id: "a", name: "Macro", updated_at: "2026-12-15T12:00:00Z", interval: "15m" };
const workspaceB = { id: "b", name: "Europe", interval: "1h" };

describe("workspace controls on the web", () => {
  let host;
  let root;

  beforeEach(() => {
    localStorage.setItem("app-language", "fr");
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    localStorage.removeItem("app-language");
  });

  test("focuses and announces the active item, and leaves a rejected activation retryable", async () => {
    const request = deferred();
    const onSelectWorkspace = jest.fn().mockReturnValueOnce(request.promise).mockResolvedValueOnce(true);
    const onClose = jest.fn();
    const restoreFocus = jest.fn();
    act(() => root.render(
      <LanguageProvider>
        <WebWorkspaceMenu
          open workspaces={[workspaceA, workspaceB]} activeWorkspaceId="a"
          onSelectWorkspace={onSelectWorkspace} onClose={onClose} restoreFocus={restoreFocus}
          onNewWorkspace={jest.fn()} onSaveAsWorkspace={jest.fn()} onRenameWorkspace={jest.fn()} onDeleteWorkspace={jest.fn()}
        />
      </LanguageProvider>
    ));
    const current = item("workspace-select-a");
    const next = item("workspace-select-b");
    expect(current.getAttribute("aria-current")).toBe("true");
    expect(current.getAttribute("aria-label")).toContain("Macro");
    expect(document.activeElement).toBe(current);
    expect(item("workspace-menu-popover").textContent).toContain("15/12/2026");
    expect(item("save-as-workspace-btn").textContent).not.toBe("Save As");
    expect(item("new-workspace-btn").textContent).not.toBe("New");

    act(() => { next.click(); next.click(); });
    expect(onSelectWorkspace).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => request.resolve(false));
    expect(item("workspace-menu-popover").querySelector('[role="alert"]')).not.toBeNull();
    expect(current.getAttribute("aria-current")).toBe("true");
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => next.click());
    expect(onSelectWorkspace).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(restoreFocus).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["copy", "save-as-name-input", "save-as-submit-btn"],
    ["new", "workspace-name-input", "create-workspace-submit-btn"],
  ])("retains the name when %s fails, then closes after successful retry", async (mode, inputId, submitId) => {
    const request = deferred();
    const onSubmit = jest.fn().mockReturnValueOnce(request.promise).mockResolvedValueOnce(true);
    const onOpenChange = jest.fn();
    act(() => root.render(
      <LanguageProvider>
        <WebWorkspaceNameDialog open mode={mode} currentName="Macro" onOpenChange={onOpenChange} onSubmit={onSubmit} restoreFocus={jest.fn()} />
      </LanguageProvider>
    ));
    const field = item(inputId);
    expect(field.labels).toHaveLength(1);
    expect(field.value).toBe(mode === "copy" ? "Macro (copie)" : "");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, "  Baromètre  ");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const button = item(submitId);
    act(() => { button.click(); button.click(); });
    expect(onSubmit.mock.calls).toEqual([["Baromètre"]]);
    expect(button.disabled).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();
    await act(async () => request.resolve(false));
    expect(document.querySelector('[role="alert"]')).not.toBeNull();
    expect(field.value).toBe("  Baromètre  ");
    expect(onOpenChange).not.toHaveBeenCalled();
    await act(async () => button.click());
    expect(onSubmit.mock.calls).toEqual([["Baromètre"], ["Baromètre"]]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
  test("selects a localized native template and submits its stable id", async () => {
    const onSubmit = jest.fn().mockResolvedValue(true);
    act(() => root.render(
      <LanguageProvider>
        <WebWorkspaceNameDialog open mode="new" onOpenChange={jest.fn()} onSubmit={onSubmit} restoreFocus={jest.fn()} />
      </LanguageProvider>
    ));
    const select = item("workspace-preset-select");
    act(() => {
      select.value = "trendFollowing";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(item("workspace-name-input").value).toBe("Suivi de tendance");
    await act(async () => item("create-workspace-submit-btn").click());
    expect(onSubmit).toHaveBeenCalledWith("Suivi de tendance", "trendFollowing");
  });

  test("guest menu permits activation but hides all workspace management actions", async () => {
    const onSelectWorkspace = jest.fn().mockResolvedValue(true);
    const onClose = jest.fn();
    act(() => root.render(
      <LanguageProvider>
        <WebWorkspaceMenu open readOnly workspaces={[workspaceA, workspaceB]} activeWorkspaceId="a"
          onSelectWorkspace={onSelectWorkspace} onClose={onClose} restoreFocus={jest.fn()} />
      </LanguageProvider>
    ));
    for (const id of ["new-workspace-btn", "save-as-workspace-btn", "rename-workspace-btn-a", "delete-workspace-btn-a"]) expect(item(id)).toBeNull();
    await act(async () => item("workspace-select-b").click());
    expect(onSelectWorkspace).toHaveBeenCalledWith(workspaceB);
    expect(onClose).toHaveBeenCalled();
  });

});
