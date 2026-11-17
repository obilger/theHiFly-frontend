import { translations } from "../../i18n/translations";

describe("AccountMenu Subscription Logic & Translations", () => {
  const formatSubscriptionDate = (dateString) => {
    if (!dateString) return "";
    try {
      const dt = new Date(dateString);
      if (isNaN(dt.getTime())) return "";
      const day = dt.getDate();
      const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
      const month = months[dt.getMonth()];
      const year = dt.getFullYear();
      return `${day} ${month} ${year}`;
    } catch {
      return "";
    }
  };

  test("formatSubscriptionDate formats ISO string to 'D Month YYYY'", () => {
    expect(formatSubscriptionDate("2026-04-15T00:00:00Z")).toBe("15 April 2026");
    expect(formatSubscriptionDate("2027-01-01T12:00:00Z")).toBe("1 January 2027");
  });

  test("i18n subscription translation keys exist for en and fr", () => {
    expect(translations.en.subscription).toBeDefined();
    expect(translations.en.subscription.trialUntil).toBe("trial until {date}");
    expect(translations.en.subscription.pro).toBe("Pro");
    expect(translations.en.subscription.expires).toBe("expires {date}");
    expect(translations.en.subscription.trialExpired).toBe("trial expired");
    expect(translations.en.subscription.upgrade).toBe("Upgrade");
    expect(translations.en.subscription.nextRenewal).toBe("Next renewal on {date}");
    expect(translations.en.subscription.subscriptionEnds).toBe("Subscription ends on {date}");
    expect(translations.en.subscription.unsubscribe).toBe("Cancel subscription");
    expect(translations.en.subscription.reactivate).toBe("Resume subscription");
    expect(translations.en.subscription.confirmCancelTitle).toBe("Cancel Subscription");
    expect(translations.en.subscription.confirmCancelMessage).toContain("active until {date}");
    expect(translations.en.subscription.autoRenewNotice).toBe("Automatic renewal, cancel anytime");

    expect(translations.fr.subscription).toBeDefined();
    expect(translations.fr.subscription.upgrade).toBe("Upgrade");
    expect(translations.fr.subscription.nextRenewal).toBe("Renouvellement le {date}");
    expect(translations.fr.subscription.subscriptionEnds).toBe("Fin de l'abonnement le {date}");
    expect(translations.fr.subscription.unsubscribe).toBe("Se désabonner");
    expect(translations.fr.subscription.reactivate).toBe("Réactiver l'abonnement");
    expect(translations.fr.subscription.confirmCancelTitle).toBe("Résilier l'abonnement");
    expect(translations.fr.subscription.autoRenewNotice).toBe("Renouvellement automatique, résiliable à tout moment");
  });

  test("i18n pseudo translation keys exist for en and fr", () => {
    expect(translations.en.auth.pseudo).toBe("Username");
    expect(translations.en.auth.editPseudo).toBe("Change username");
    expect(translations.en.auth.savePseudo).toBe("Save username");
    expect(translations.en.auth.pseudoUpdated).toBe("Username updated successfully");

    expect(translations.fr.auth.pseudo).toBe("Pseudo");
    expect(translations.fr.auth.editPseudo).toBe("Modifier le pseudo");
    expect(translations.fr.auth.savePseudo).toBe("Enregistrer");
    expect(translations.fr.auth.pseudoUpdated).toBe("Pseudo mis à jour avec succès");
  });
});
