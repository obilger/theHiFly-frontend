import { translations } from "../../i18n/translations";

describe("Workspace Management Translations & Data Logic", () => {
  const getIndicatorsSummary = (ws, noneText) => {
    const list = [];
    if (ws.indicators) {
      if (ws.indicators.ribbon) list.push("Ribbon");
      if (ws.indicators.volume) list.push("Volume");
      if (ws.indicators.volumeProfile) list.push("Volume Profile");
      if (ws.indicators.rsi) list.push("RSI");
      if (ws.indicators.macd) list.push("MACD");
      if (ws.indicators.stochasticRsi) list.push("Stoch RSI");
    }
    if (Array.isArray(ws.pinescripts)) {
      ws.pinescripts.forEach((p) => {
        if (p.title) list.push(p.title);
      });
    }
    if (list.length === 0) return noneText;
    if (list.length <= 3) return list.join(", ");
    return `${list.slice(0, 3).join(", ")} +${list.length - 3}`;
  };

  test("getIndicatorsSummary formats indicator list accurately", () => {
    const emptyWs = { indicators: { ribbon: false, volume: false }, pinescripts: [] };
    expect(getIndicatorsSummary(emptyWs, "None")).toBe("None");

    const twoIndWs = {
      indicators: { ribbon: true, volume: true, rsi: false },
      pinescripts: [],
    };
    expect(getIndicatorsSummary(twoIndWs, "None")).toBe("Ribbon, Volume");

    const manyIndWs = {
      indicators: { ribbon: true, volume: true, volumeProfile: true, rsi: true, macd: true },
      pinescripts: [{ title: "Pine 1" }],
    };
    expect(getIndicatorsSummary(manyIndWs, "None")).toBe("Ribbon, Volume, Volume Profile +3");
  });

  test("workspace translation keys exist in English and French", () => {
    expect(translations.en.workspaces).toBeDefined();
    expect(translations.en.workspaces.title).toBe("Workspaces");
    expect(translations.en.workspaces.newWorkspace).toBe("New Workspace");
    expect(translations.en.workspaces.saveAs).toBe("Save As");
    expect(translations.en.workspaces.saveAsTitle).toBe("Save workspace as...");
    expect(translations.en.workspaces.createTitle).toBe("Create new workspace");
    expect(translations.en.workspaces.namePlaceholder).toBe("Workspace name...");
    expect(translations.en.workspaces.create).toBe("Create");
    expect(translations.en.workspaces.deleteConfirmTitle).toBe("Delete workspace");
    expect(translations.en.workspaces.cannotDeleteLast).toBe("You must have at least one workspace.");
    expect(translations.en.workspaces.activeBadge).toBe("Active");

    expect(translations.fr.workspaces).toBeDefined();
    expect(translations.fr.workspaces.title).toBe("Espaces de travail");
    expect(translations.fr.workspaces.newWorkspace).toBe("Nouveau workspace");
    expect(translations.fr.workspaces.saveAs).toBe("Sauvegarder sous");
    expect(translations.fr.workspaces.saveAsTitle).toBe("Sauvegarder le workspace sous...");
    expect(translations.fr.workspaces.createTitle).toBe("Créer un nouvel espace de travail");
    expect(translations.fr.workspaces.namePlaceholder).toBe("Nom de l'espace de travail...");
    expect(translations.fr.workspaces.create).toBe("Créer");
    expect(translations.fr.workspaces.deleteConfirmTitle).toBe("Supprimer l'espace de travail");
    expect(translations.fr.workspaces.cannotDeleteLast).toBe("Vous devez conserver au moins un workspace.");
    expect(translations.fr.workspaces.activeBadge).toBe("Actif");
  });
});
