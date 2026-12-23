"use client";

import { useId } from "react";

import { Dropdown, type DropdownOption } from "@/shared/components/ui/dropdown";

/** A dropdown of the master's filters, with its label above: the look of the pickers beside it. */
export default function FilterSelect({
  label,
  value,
  onValueChange,
  options,
  disabled,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: DropdownOption[];
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium">{label}</label>
      <Dropdown id={id} value={value} onValueChange={onValueChange} options={options} disabled={disabled} growPanel />
    </div>
  );
}
