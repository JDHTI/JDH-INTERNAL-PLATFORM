"use client";

import { useId } from "react";

/** A checkbox with its label and one line saying what ticking it does. */
export default function CheckField({
  checked,
  onChange,
  label,
  hint,
  info,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint: string;
  /** An `InfoPopover` beside the label, for what does not fit in one line. */
  info?: React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-describedby={`${id}-hint`}
        className="mt-0.5 size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
      <div className="space-y-0.5">
        <div className="flex items-center gap-1">
          <label htmlFor={id} className="block cursor-pointer text-sm font-medium">
            {label}
          </label>
          {/* The negative margin keeps the icon's touch size from pushing the hint down. */}
          {info && <span className="-my-1 max-md:-my-3">{info}</span>}
        </div>
        <p id={`${id}-hint`} className="text-[13px] text-text-secondary">
          {hint}
        </p>
      </div>
    </div>
  );
}
