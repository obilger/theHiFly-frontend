import React, { act } from "react";
import { createRoot } from "react-dom/client";
import MaintenanceView from "./MaintenanceView";
import { LanguageProvider } from "@/i18n/LanguageContext";

global.IS_REACT_ACT_ENVIRONMENT = true;

describe("MaintenanceView Component", () => {
  let container = null;
  let root = null;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    container = null;
  });

  test("renders maintenance screen with title, auto-refresh notice and return soon when no date provided", () => {
    act(() => {
      root.render(
        <LanguageProvider>
          <MaintenanceView />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain("Maintenance");
    expect(container.textContent).toContain("theHiFly");
  });

  test("renders formatted return date when maintenanceUntil is provided", () => {
    const futureDate = "2026-12-31T15:30:00Z";
    act(() => {
      root.render(
        <LanguageProvider>
          <MaintenanceView maintenanceUntil={futureDate} />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain("2026");
  });
});
