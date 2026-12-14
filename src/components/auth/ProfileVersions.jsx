import { useProfileVersions } from "@/hooks/useProfileVersions";
import { useTranslation } from "@/i18n/LanguageContext";

export function ProfileVersions({ webVersionTestId }) {
  const { t } = useTranslation();
  const { isNative, nativeInfo, webVersion } = useProfileVersions();
  const unavailable = t("profileVersions.unavailable");

  return (
    <dl className="space-y-1 text-muted-foreground">
      {isNative && (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <dt>{t("profileVersions.appVersion")}</dt>
            <dd className="break-all tabular-nums" data-testid="native-app-version">
              {nativeInfo?.appVersion ?? unavailable}
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <dt>{t("profileVersions.build")}</dt>
            <dd className="break-all tabular-nums" data-testid="native-build-version">
              {nativeInfo?.buildVersion ?? unavailable}
            </dd>
          </div>
        </>
      )}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <dt>{t("profileVersions.webVersion")}</dt>
        <dd className="break-all tabular-nums" data-testid={webVersionTestId}>{webVersion}</dd>
      </div>
    </dl>
  );
}
