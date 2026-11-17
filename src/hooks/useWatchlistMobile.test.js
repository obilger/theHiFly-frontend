import { translations } from "../i18n/translations";

describe("Mobile Watchlist Actions and Reordering Translations", () => {
  const requiredWatchlistKeys = [
    "addSymbol",
    "addSection",
    "remove",
    "addToAnotherList",
    "moveToAnotherList",
    "noOtherWatchlists",
  ];

  const requiredAlertsKeys = [
    "createAlertOn",
  ];

  const languages = ["en", "fr", "de", "es", "it"];

  test("all 5 supported languages have required mobile action keys defined with non-empty strings", () => {
    languages.forEach((lang) => {
      const langTrans = translations[lang];
      expect(langTrans).toBeDefined();
      expect(langTrans.watchlist).toBeDefined();
      expect(langTrans.alerts).toBeDefined();

      requiredWatchlistKeys.forEach((key) => {
        expect(langTrans.watchlist[key]).toBeDefined();
        expect(typeof langTrans.watchlist[key]).toBe("string");
        expect(langTrans.watchlist[key].trim().length).toBeGreaterThan(0);
      });

      requiredAlertsKeys.forEach((key) => {
        expect(langTrans.alerts[key]).toBeDefined();
        expect(typeof langTrans.alerts[key]).toBe("string");
        expect(langTrans.alerts[key].trim().length).toBeGreaterThan(0);
      });
    });
  });

  test("French localization corresponds to exact expected desktop wording", () => {
    expect(translations.fr.watchlist.addSymbol).toBe("Ajouter un symbole");
    expect(translations.fr.watchlist.addSection).toBe("Ajouter une section");
    expect(translations.fr.watchlist.remove).toBe("Supprimer");
    expect(translations.fr.watchlist.addToAnotherList).toBe("Ajouter à une autre liste");
    expect(translations.fr.watchlist.moveToAnotherList).toBe("Déplacer vers une autre liste");
    expect(translations.fr.alerts.createAlertOn).toBe("Créer une alerte sur");
  });
});
