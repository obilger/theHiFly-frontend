import { Crosshair, EyeOff, Lock, Magnet, MousePointer2, Ruler, Slash, Smile, Spline, Trash2, Type, ZoomIn } from "lucide-react";
import { useTranslation } from "@/i18n/LanguageContext";

export const LeftToolbar = ({ tool, onTool }) => {
  const { t } = useTranslation();

  const TOOLS = [
    { id: "cursor", Icon: Crosshair, label: t("tools.cursor") },
    { id: "trend", Icon: Slash, label: t("tools.trend") },
    { id: "fib", Icon: Spline, label: t("tools.fib") },
    { id: "text", Icon: Type, label: t("tools.text") },
    { id: "emoji", Icon: Smile, label: t("tools.emoji") },
    { id: "measure", Icon: Ruler, label: t("tools.measure") },
    { id: "zoom", Icon: ZoomIn, label: t("tools.zoom") },
    { id: "magnet", Icon: Magnet, label: t("tools.magnet") },
    { id: "lock", Icon: Lock, label: t("tools.lock") },
    { id: "hide", Icon: EyeOff, label: t("tools.hide") },
    { id: "trash", Icon: Trash2, label: t("tools.trash") },
  ];

  return (
    <aside className="w-[46px] shrink-0 border-r border-[#2a2e39] bg-[#131722] flex flex-col items-center py-1 gap-0.5" data-testid="left-toolbar">
      <button
        type="button"
        title={t("tools.pointer")}
        data-testid="tool-pointer"
        onClick={() => onTool("pointer")}
        className={`w-9 h-9 rounded grid place-items-center transition-colors ${tool === "pointer" ? "text-[#2962ff] bg-[#2962ff]/10" : "text-[#d1d4dc] hover:bg-[#2a2e39]"}`}
      >
        <MousePointer2 size={18} />
      </button>
      {TOOLS.map(({ id, Icon, label }, i) => (
        <div key={id} className="contents">
          {(i === 1 || i === 5 || i === 7) && <div className="w-6 h-px bg-[#2a2e39] my-1" />}
          <button
            type="button"
            title={label}
            data-testid={`tool-${id}`}
            onClick={() => onTool(id)}
            className={`w-9 h-9 rounded grid place-items-center transition-colors ${tool === id ? "text-[#2962ff] bg-[#2962ff]/10" : "text-[#d1d4dc] hover:bg-[#2a2e39]"}`}
          >
            <Icon size={18} />
          </button>
        </div>
      ))}
    </aside>
  );
};
