"use client";

import { BRANCH_KEYS, BRANCHES, type WallFilter } from "@/config/branches";

/** Bronze segmented control across the top of the wall (signage language). */
export function BranchToggle({
  value,
  onChange,
  disabled,
}: {
  value: WallFilter;
  onChange: (f: WallFilter) => void;
  disabled?: boolean;
}) {
  return (
    <div className="seg" role="group" aria-label="Filter the wall by branch">
      <button
        aria-pressed={value === "ALL"}
        disabled={disabled}
        onClick={() => onChange("ALL")}
      >
        All
      </button>
      {BRANCH_KEYS.map((k) => (
        <button
          key={k}
          aria-pressed={value === k}
          disabled={disabled}
          onClick={() => onChange(k)}
        >
          {BRANCHES[k].shortName}
        </button>
      ))}
    </div>
  );
}
