import * as React from "react";
import { Search } from "lucide-react";

import { cn } from "@/shared/lib/utils";
import { Input } from "./input";

/**
 * A text filter: the input with the magnifier inside it. `type="search"` lets
 * Escape clear it in the browser and gives it the search role.
 */
function SearchInput({ className, wrapperClassName, ...props }: React.ComponentProps<"input"> & { wrapperClassName?: string }) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-text-secondary"
        aria-hidden="true"
      />
      <Input type="search" autoComplete="off" className={cn("pl-8 max-md:h-11", className)} {...props} />
    </div>
  );
}

export { SearchInput };
