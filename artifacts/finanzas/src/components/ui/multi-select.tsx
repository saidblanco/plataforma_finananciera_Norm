import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface MultiSelectOption {
  value: number | string;
  label: string;
}

interface MultiSelectProps {
  options: MultiSelectOption[];
  selected: (number | string)[];
  onChange: (values: (number | string)[]) => void;
  placeholder?: string;
  className?: string;
}

export function MultiSelect({ options, selected, onChange, placeholder = "Seleccionar...", className }: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const allSelected = options.length > 0 && selected.length === options.length;

  const toggleAll = () => {
    onChange(allSelected ? [] : options.map(o => o.value));
  };

  const toggle = (value: number | string) => {
    if (selected.includes(value)) {
      onChange(selected.filter(v => v !== value));
    } else {
      onChange([...selected, value]);
    }
  };

  const displayLabel =
    selected.length === 0
      ? placeholder
      : selected.length === options.length
      ? "Todos"
      : `${selected.length} seleccionado${selected.length !== 1 ? "s" : ""}`;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn("w-full justify-between font-normal h-9 text-sm", className)}
        >
          <span className="truncate">{displayLabel}</span>
          <ChevronDown className="h-4 w-4 ml-2 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[220px] p-2" align="start">
        <div className="space-y-0.5 max-h-60 overflow-y-auto">
          <div
            className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-accent cursor-pointer select-none"
            onClick={toggleAll}
          >
            <Checkbox
              checked={allSelected}
              onCheckedChange={toggleAll}
              onClick={e => e.stopPropagation()}
            />
            <span className="text-sm font-medium">Seleccionar todo</span>
          </div>
          <div className="my-1 border-t" />
          {options.map(opt => (
            <div
              key={opt.value}
              className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-accent cursor-pointer select-none"
              onClick={() => toggle(opt.value)}
            >
              <Checkbox
                checked={selected.includes(opt.value)}
                onCheckedChange={() => toggle(opt.value)}
                onClick={e => e.stopPropagation()}
              />
              <span className="text-sm">{opt.label}</span>
            </div>
          ))}
          {options.length === 0 && (
            <div className="px-2 py-2 text-sm text-muted-foreground">Sin opciones</div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
