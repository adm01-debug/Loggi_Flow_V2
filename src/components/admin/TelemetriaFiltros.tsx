import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon } from "lucide-react";

type SeverityFilter = "all" | "slow" | "very_slow" | "error";
type TimeFilter = "1h" | "6h" | "24h" | "7d" | "custom";

type Props = {
  severidade: SeverityFilter;
  onSeveridade: (v: string) => void;
  periodo: TimeFilter;
  onPeriodo: (v: string) => void;
  de: Date | undefined;
  ate: Date | undefined;
  onDe: (d: Date | undefined) => void;
  onAte: (d: Date | undefined) => void;
  total: number;
};

export function TelemetriaFiltros({
  severidade,
  onSeveridade,
  periodo,
  onPeriodo,
  de,
  ate,
  onDe,
  onAte,
  total,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Select
        value={severidade}
        onValueChange={onSeveridade}
      >
        <SelectTrigger className="w-44">
          <SelectValue placeholder="Severidade" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas</SelectItem>
          <SelectItem value="slow">🟡 Lentas</SelectItem>
          <SelectItem value="very_slow">🔴 Muito Lentas</SelectItem>
          <SelectItem value="error">❌ Erros</SelectItem>
        </SelectContent>
      </Select>
      <Select
        value={periodo}
        onValueChange={onPeriodo}
      >
        <SelectTrigger className="w-44">
          <SelectValue placeholder="Período" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="1h">Última hora</SelectItem>
          <SelectItem value="6h">Últimas 6h</SelectItem>
          <SelectItem value="24h">Últimas 24h</SelectItem>
          <SelectItem value="7d">Últimos 7 dias</SelectItem>
          <SelectItem value="custom">📅 Personalizado</SelectItem>
        </SelectContent>
      </Select>
      {periodo === "custom" && (
        <div className="flex items-center gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="text-xs">
                <CalendarIcon className="h-3.5 w-3.5 mr-1.5" />
                {de
                  ? format(de, "dd/MM/yyyy")
                  : "De"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={de}
                onSelect={onDe}
              />
            </PopoverContent>
          </Popover>
          <span className="text-xs text-muted-foreground">até</span>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="text-xs">
                <CalendarIcon className="h-3.5 w-3.5 mr-1.5" />
                {ate
                  ? format(ate, "dd/MM/yyyy")
                  : "Até"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={ate}
                onSelect={onAte}
              />
            </PopoverContent>
          </Popover>
        </div>
      )}
      <span className="text-xs text-muted-foreground ml-auto">
        {total} registros · auto-refresh 30s
      </span>
    </div>

  );
}
