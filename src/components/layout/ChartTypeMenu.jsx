import { BarChart2, CandlestickChart, Check, ChevronDown, Flame, LineChart } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useTranslation } from "@/i18n/LanguageContext";

export const ChartTypeMenu = ({ value, onChange }) => {
  const { t } = useTranslation();

  const CHART_TYPES = [
    { id: "candles", label: t("tools.candles"), Icon: CandlestickChart },
    { id: "bars", label: t("tools.bars"), Icon: BarChart2 },
    { id: "line", label: t("tools.line"), Icon: LineChart },
    { id: "heikin", label: t("tools.heikin"), Icon: Flame },
  ];

  const current = CHART_TYPES.find((t) => t.id === value) || CHART_TYPES[0];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" data-testid="chart-type-button" title={current.label} className="h-7 px-2 rounded flex items-center gap-1 text-[13px] font-medium text-[#d1d4dc] hover:bg-[#2a2e39] transition-colors">
          <current.Icon size={17} />
          <ChevronDown size={12} className="text-[#787b86]" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={6} className="w-48 bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc]" data-testid="chart-type-menu">
        {CHART_TYPES.map((typeItem) => (
          <DropdownMenuItem
            key={typeItem.id}
            data-testid={`chart-type-${typeItem.id}`}
            onSelect={() => onChange(typeItem.id)}
            className="flex items-center gap-2 text-[13px] focus:bg-[#2a2e39] focus:text-[#d1d4dc] cursor-pointer"
          >
            <typeItem.Icon size={15} className="text-[#b2b5be]" />
            <span className="flex-1">{typeItem.label}</span>
            {value === typeItem.id && <Check size={14} className="text-[#2962ff]" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
