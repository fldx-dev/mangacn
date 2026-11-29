"use client";

import { SearchIcon } from "lucide-react";
import { Label } from "@/components/ui/label";
import { SidebarGroup, SidebarGroupContent, SidebarInput } from "@/components/ui/sidebar";

// Based on shadcn/ui sidebar-01 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// The handbook's search field, a form named for screen readers: the input draws its own ink
// outline, the label is for screen readers too, and the magnifier sits inside the field. With
// `onSearch` the form hands it the query instead of submitting.

export function SearchForm({
  label = "Search the handbook",
  placeholder = "Search the handbook...",
  onSearch,
  ...props
}: React.ComponentProps<"form"> & {
  /**
   * The form's name for screen readers.
   * @default "Search the handbook"
   */
  label?: string;
  /**
   * The field's placeholder.
   * @default "Search the handbook..."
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
      <SidebarGroup className="py-0">
        <SidebarGroupContent className="relative">
          <Label htmlFor="search" className="sr-only">
            Search
          </Label>
          <SidebarInput id="search" placeholder={placeholder} className="pl-8" />
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 opacity-50 select-none" />
        </SidebarGroupContent>
      </SidebarGroup>
    </form>
  );
}
