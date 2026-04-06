import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatMonthYear } from "@/lib/format";

interface PeriodSelectorProps {
  anio: number;
  mes?: number;
  onChange: (anio: number, mes?: number) => void;
  showMes?: boolean;
}

export function PeriodSelector({ anio, mes, onChange, showMes = true }: PeriodSelectorProps) {
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  return (
    <div className="flex items-center gap-2">
      <Select
        value={anio.toString()}
        onValueChange={(val) => onChange(parseInt(val), mes)}
      >
        <SelectTrigger className="w-[120px]">
          <SelectValue placeholder="Año" />
        </SelectTrigger>
        <SelectContent>
          {years.map((y) => (
            <SelectItem key={y} value={y.toString()}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {showMes && (
        <Select
          value={mes ? mes.toString() : "all"}
          onValueChange={(val) => onChange(anio, val === "all" ? undefined : parseInt(val))}
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Mes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todo el año</SelectItem>
            {months.map((m) => (
              <SelectItem key={m} value={m.toString()}>
                {formatMonthYear(m, anio).split(" ")[0]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
