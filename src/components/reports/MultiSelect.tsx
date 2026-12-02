import { Check, ChevronsUpDown, X } from "lucide-react";
import { useState, type ComponentPropsWithoutRef } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type MultiOption = { value: string; label: string; meta?: string };

/**
 * Searchable multi-select: a trigger that summarises the choice ("All accounts", "3 accounts"),
 * a popover list with type-to-filter and checkmarks, and removable chips for what is selected.
 * Nothing selected means "all", which the trigger says in words.
 */
export function MultiSelect({
  options,
  selected,
  onChange,
  noun,
  ...triggerProps
}: {
  options: MultiOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  /** Plural noun, e.g. "accounts". */
  noun: string;
} & Omit<ComponentPropsWithoutRef<"button">, "onChange">) {
  const [open, setOpen] = useState(false);
  const byValue = new Map(options.map((o) => [o.value, o]));
  const toggle = (v: string) =>
    onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  const summary =
    selected.length === 0
      ? `All ${noun}`
      : selected.length === 1
        ? (byValue.get(selected[0])?.label ?? selected[0])
        : `${selected.length} ${noun} selected`;

  return (
    <div className="flex flex-col gap-2 min-w-0">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            role="combobox"
            aria-expanded={open}
            {...triggerProps}
            className="w-full h-10 px-3 rounded-lg border border-input bg-card text-base text-left flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand transition"
          >
            <span
              className={`flex-1 truncate ${selected.length === 0 ? "text-muted-foreground" : "text-foreground"}`}
            >
              {summary}
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[var(--radix-popover-trigger-width)] min-w-72 p-0"
        >
          <Command>
            <CommandInput placeholder={`Search ${noun}…`} />
            <CommandList className="max-h-72">
              <CommandEmpty>No {noun} found.</CommandEmpty>
              <CommandGroup>
                {options.map((o) => {
                  const on = selected.includes(o.value);
                  return (
                    <CommandItem
                      key={o.value}
                      value={o.value}
                      keywords={[o.label, o.meta ?? ""]}
                      onSelect={() => toggle(o.value)}
                      className="gap-2 py-2"
                    >
                      <span
                        className={`size-4 shrink-0 rounded border grid place-items-center ${on ? "bg-brand-strong border-brand-strong text-brand-foreground" : "border-input"}`}
                        aria-hidden
                      >
                        {on && <Check className="size-3" />}
                      </span>
                      <span className="flex-1 min-w-0 truncate">{o.label}</span>
                      {o.meta && (
                        <span className="text-xs text-muted-foreground tabular-nums">{o.meta}</span>
                      )}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
            {selected.length > 0 && (
              <div className="border-t border-border p-2 flex justify-between items-center">
                <span className="text-sm text-muted-foreground tabular-nums">
                  {selected.length} selected
                </span>
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="text-sm font-medium text-brand-strong hover:underline rounded px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  Clear selection
                </button>
              </div>
            )}
          </Command>
        </PopoverContent>
      </Popover>

      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={`Selected ${noun}`}>
          {selected.map((v) => {
            const label = byValue.get(v)?.label ?? v;
            return (
              <li key={v} className="min-w-0 max-w-full">
                <button
                  type="button"
                  onClick={() => toggle(v)}
                  aria-label={`Remove ${label}`}
                  title={label}
                  className="inline-flex items-center gap-1.5 max-w-full h-8 pl-3 pr-2 rounded-full border border-brand/30 bg-brand-soft text-sm text-brand-strong hover:bg-brand/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <span className="truncate">{label}</span>
                  <X className="size-3.5 shrink-0" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
