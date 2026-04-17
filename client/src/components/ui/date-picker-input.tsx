import { useState, useEffect } from "react";
import { format, parseISO, isValid } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface DatePickerInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  min?: string;
  max?: string;
  required?: boolean;
  className?: string;
  id?: string;
  showCurrentButton?: boolean;
}

export function DatePickerInput({
  value,
  onChange,
  placeholder = "Pick a date",
  min,
  max,
  className,
  id,
  showCurrentButton = false,
}: DatePickerInputProps) {
  const [open, setOpen] = useState(false);

  const parsed = value ? parseISO(value) : undefined;
  const selected = parsed && isValid(parsed) ? parsed : undefined;

  const minDate = min ? parseISO(min) : undefined;
  const maxDate = max ? parseISO(max) : undefined;

  const today = new Date();
  const todayStr = format(today, "yyyy-MM-dd");
  const todayDisabled =
    (minDate && isValid(minDate) && today < minDate) ||
    (maxDate && isValid(maxDate) && today > maxDate);

  const isCurrent = showCurrentButton && !value;

  // Initialise the viewed month:
  // • If a date is selected → show that date's month
  // • If "Still Onboard" (showCurrentButton and no date) → show today's month
  // • Otherwise fall back to minDate's month, then today
  function initialViewMonth(): Date {
    if (selected) return selected;
    if (showCurrentButton && !value) return today;
    if (minDate && isValid(minDate)) return minDate;
    return today;
  }

  const [viewMonth, setViewMonth] = useState<Date>(initialViewMonth);

  // When the selected date changes externally (e.g. parent resets the form),
  // sync the viewed month — but only if the month actually differs so that
  // manual month navigation is never overwritten mid-session.
  useEffect(() => {
    if (selected) {
      setViewMonth((prev) => {
        if (
          prev.getFullYear() !== selected.getFullYear() ||
          prev.getMonth() !== selected.getMonth()
        ) {
          return selected;
        }
        return prev;
      });
    }
  }, [selected]);

  // When the popover opens and there is no selected date (Still Onboard),
  // always jump to today's month so the user sees the current month.
  const handleOpenChange = (next: boolean) => {
    if (next && !selected && showCurrentButton) {
      setViewMonth(new Date());
    }
    setOpen(next);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          className={cn(
            "flex h-9 w-full items-center gap-2 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors",
            "text-left hover:bg-accent/40 focus:outline-none focus:ring-1 focus:ring-ring",
            !selected && !isCurrent && "text-muted-foreground",
            isCurrent && "border-green-500 text-green-600 dark:text-green-400",
            className
          )}
        >
          <CalendarIcon className={cn("h-3.5 w-3.5 shrink-0", isCurrent ? "text-green-500" : "text-muted-foreground")} />
          {isCurrent ? "Current (Still Onboard)" : selected ? format(selected, "d MMM yyyy") : placeholder}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start" onOpenAutoFocus={(e) => e.preventDefault()}>
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={viewMonth}
          fixedWeeks
          onSelect={(day) => {
            if (day) {
              onChange(format(day, "yyyy-MM-dd"));
              setOpen(false);
            }
          }}
          disabled={(day) => {
            if (minDate && isValid(minDate) && day < minDate) return true;
            if (maxDate && isValid(maxDate) && day > maxDate) return true;
            return false;
          }}
        />
        <div className="border-t p-2 flex items-center justify-between gap-2">
          <div className="flex gap-2">
            {!todayDisabled && (
              <button
                type="button"
                className="text-xs font-medium text-primary hover:text-primary/80 transition-colors px-2 py-1 rounded hover:bg-primary/10"
                onClick={() => { onChange(todayStr); setViewMonth(today); setOpen(false); }}
              >
                Today
              </button>
            )}
            {showCurrentButton && (
              <button
                type="button"
                className="text-xs font-medium text-green-600 hover:text-green-700 dark:text-green-400 transition-colors px-2 py-1 rounded hover:bg-green-500/10"
                onClick={() => { onChange(""); setViewMonth(new Date()); setOpen(false); }}
              >
                Current
              </button>
            )}
          </div>
          {value && (
            <button
              type="button"
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              onClick={() => { onChange(""); setViewMonth(new Date()); setOpen(false); }}
            >
              Clear
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
