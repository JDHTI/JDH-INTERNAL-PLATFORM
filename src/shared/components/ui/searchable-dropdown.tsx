"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import { Combobox } from "@base-ui/react/combobox";

import { cn } from "@/shared/lib/utils";

export interface SearchableDropdownOption {
  value: string;
  label: string;
  /** A quieter second line (a branch's city and seller). Not searched: the label is. */
  hint?: string;
}

interface SearchableDropdownProps {
  id: string;
  name?: string;
  value: string;
  options: SearchableDropdownOption[];
  onValueChange: (value: string) => void;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  placeholder?: string;
  emptyMessage?: string;
  clearLabel?: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
}

export function SearchableDropdown({
  id,
  name,
  value,
  options,
  onValueChange,
  onBlur,
  placeholder = "Escribe para buscar",
  emptyMessage = "No hay coincidencias.",
  clearLabel = "Limpiar selección",
  disabled = false,
  required = false,
  invalid = false,
  describedBy,
}: SearchableDropdownProps) {
  const selectedOption = options.find((option) => option.value === value) ?? null;
  /*
   * The text is held here. Typing over a chosen option clears the value, and an uncontrolled
   * input then took the empty value's label: the first letter typed was lost. `synced` is the
   * value and label the text last followed; a value the parent sets (a reset, another record) or
   * options that arrive after the value rewrite it.
   */
  const selectedLabel = selectedOption?.label ?? "";
  const key = `${value}\u0000${selectedLabel}`;
  const [inputValue, setInputValue] = React.useState(selectedLabel);
  const [synced, setSynced] = React.useState(key);
  if (key !== synced) {
    setSynced(key);
    setInputValue(selectedLabel);
  }

  return (
    <Combobox.Root
      items={options}
      value={selectedOption}
      inputValue={inputValue}
      // Closed without a pick, the text goes back to what is chosen: a half-typed word is not a value.
      onOpenChange={(open, details) => {
        if (!open && details.reason !== "item-press") setInputValue(selectedLabel);
      }}
      onValueChange={(nextOption) => {
        const next = nextOption?.value ?? "";
        setSynced(`${next}\u0000${nextOption?.label ?? ""}`);
        setInputValue(nextOption?.label ?? "");
        onValueChange(next);
      }}
      onInputValueChange={(nextInputValue, details) => {
        setInputValue(nextInputValue);
        if (
          details.reason === "input-change" &&
          selectedOption &&
          nextInputValue !== selectedOption.label
        ) {
          // The parent's empty value must not rewrite what is being typed.
          setSynced(`\u0000${options.find((option) => option.value === "")?.label ?? ""}`);
          onValueChange("");
        }
      }}
      itemToStringLabel={(option) => option?.label ?? ""}
      itemToStringValue={(option) => option?.value ?? ""}
      isItemEqualToValue={(option, selected) => option?.value === selected?.value}
      autoHighlight
      openOnInputClick
      disabled={disabled}
      required={required}
    >
      <Combobox.InputGroup
        className={cn(
          "relative flex h-11 w-full items-center rounded-md border border-border-control bg-transparent transition-colors sm:h-9",
          "focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring-control",
          invalid && "border-danger"
        )}
      >
        <Combobox.Input
          id={id}
          name={name}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onBlur={onBlur}
          className="min-w-0 flex-1 bg-transparent px-2.5 py-1 text-sm text-text-primary outline-none placeholder:text-text-secondary"
        />
        <div className="flex h-full shrink-0 items-center pr-1 text-text-secondary">
          <Combobox.Clear
            aria-label={clearLabel}
            className="flex size-7 items-center justify-center rounded-sm hover:bg-canvas-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring-control"
          >
            <span aria-hidden="true" className="text-base leading-none">
              ×
            </span>
          </Combobox.Clear>
          <Combobox.Trigger
            aria-label="Mostrar opciones"
            className="flex size-7 items-center justify-center rounded-sm hover:bg-canvas-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring-control"
          >
            <ChevronDown className="size-4" aria-hidden="true" />
          </Combobox.Trigger>
        </div>
      </Combobox.InputGroup>

      <Combobox.Portal>
        <Combobox.Positioner className="z-50 outline-none" sideOffset={4}>
          <Combobox.Popup className="w-(--anchor-width) max-w-(--available-width) overflow-hidden rounded-md border border-border-control bg-surface text-text-primary shadow-lg outline-none">
            <Combobox.Empty className="px-3 py-3 text-sm text-text-secondary">
              {emptyMessage}
            </Combobox.Empty>
            <Combobox.List className="max-h-60 overflow-y-auto p-1 outline-none">
              {(option: SearchableDropdownOption) => (
                <Combobox.Item
                  key={option.value}
                  value={option}
                  className={cn(
                    "grid min-h-8 cursor-default grid-cols-[1rem_1fr] items-center gap-2 rounded-sm px-2 text-sm outline-none select-none data-highlighted:bg-canvas-subtle",
                    // Two lines wrap instead of being cut; max-md keeps the 44px target.
                    option.hint && "py-1.5 max-md:min-h-11"
                  )}
                >
                  <Combobox.ItemIndicator className="col-start-1">
                    <Check className="size-4" aria-hidden="true" />
                  </Combobox.ItemIndicator>
                  {option.hint ? (
                    <span className="col-start-2 min-w-0 break-words">
                      <span className="block">{option.label}</span>
                      <span className="block text-[13px] text-text-secondary">{option.hint}</span>
                    </span>
                  ) : (
                    <span className="col-start-2 truncate">{option.label}</span>
                  )}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
