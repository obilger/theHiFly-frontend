import { useCallback, useRef } from "react";
import { useTranslation } from "@/i18n/LanguageContext";

export const PaneSeparator = ({ onDrag, testId }) => {
  const { t } = useTranslation();
  const startY = useRef(0);

  const onMouseDown = useCallback(
    (e) => {
      e.preventDefault();
      startY.current = e.clientY;
      document.body.style.cursor = "row-resize";
      document.body.style.userSelect = "none";
      const move = (ev) => {
        const dy = ev.clientY - startY.current;
        if (!dy) return;
        startY.current = ev.clientY;
        onDrag(dy);
      };
      const up = () => {
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        window.removeEventListener("mousemove", move);
        window.removeEventListener("mouseup", up);
      };
      window.addEventListener("mousemove", move);
      window.addEventListener("mouseup", up);
    },
    [onDrag],
  );

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      data-testid={testId}
      onMouseDown={onMouseDown}
      title={t("chart.dragResizeBottom")}
      className="group relative h-[5px] -my-[2px] z-20 shrink-0 cursor-row-resize"
    >
      <div className="absolute inset-x-0 top-[2px] h-px bg-[#2a2e39] transition-colors group-hover:bg-[#2962ff] group-active:bg-[#2962ff]" />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-[3px] rounded-full bg-[#363a45] opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity" />
    </div>
  );
};
