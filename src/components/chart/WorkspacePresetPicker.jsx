import { useId } from "react";
import { useTranslation } from "@/i18n/LanguageContext";
import { WORKSPACE_PRESETS } from "@/lib/workspacePresets";

export function WorkspacePresetPicker({ value, onChange, disabled }) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">{t("workspacePresets.label")}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled}
        data-testid="workspace-preset-select" className="h-10 w-full rounded border border-border bg-background px-2 text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
        <option value="">{t("workspacePresets.empty")}</option>
        {WORKSPACE_PRESETS.map(({ id }) => <option key={id} value={id}>{t(`workspacePresets.${id}`)}</option>)}
      </select>
      {value && <p className="mt-1 text-sm text-muted-foreground">{t(`workspacePresets.${value}Description`)}</p>}
    </div>
  );
}
