"use client";

import { SearchIcon } from "lucide-react";
import { Label } from "@/components/ui/label";
import { SidebarInput } from "@/components/ui/sidebar";

// Based on shadcn/ui sidebar-16 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// The header's search: a named form around the sidebar's input, labelled for screen
// readers, the icon inside it. With `onSearch` the form hands it the query instead of submitting.
// Its props are sidebar-01/02/05's search form's, which installs to the same file.

export function SearchForm({
  label = "Search the studio",
  placeholder = "Search the studio...",
  onSearch,
  ...props
}: React.ComponentProps<"form"> & {
  /**
   * The form's name for screen readers.
   * @default "Search the studio"
   */
  label?: string;
  /**
   * The field's placeholder.
   * @default "Search the studio..."
   */
  placeholder?: string;
  /** Called with the query when the form is submitted, in place of the browser's submission. */
  onSearch?: (query: string) => void;
}) {
  return (
    <form
      aria-label={label}
      onSubmit={
        onSearch
          ? (event) => {
              event.preventDefault();
              const field = event.currentTarget.elements.namedItem("search");
              onSearch(field instanceof HTMLInputElement ? field.value : "");
            }
          : undefined
      }
      {...props}
    >
      <div className="relative">
        <Label htmlFor="search" className="sr-only">
          Search
        </Label>
        <SidebarInput id="search" placeholder={placeholder} className="h-8 pl-7" />
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 opacity-50 select-none" />
      </div>
    </form>
  );
}
