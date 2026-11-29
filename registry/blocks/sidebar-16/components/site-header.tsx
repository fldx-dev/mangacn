"use client";

import { PanelLeftIcon } from "lucide-react";
import * as React from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useSidebar } from "@/components/ui/sidebar";
import { Link } from "@/lib/link";
import { SearchForm } from "./search-form";

// Based on shadcn/ui sidebar-16 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// The site header above the shell: the sidebar's toggle, where the editor is, and the search.
// Sticky over the page, on the paper; where stock rules it off with an edge line, a separator
// draws the line. The toggle has a name of its own, which stock's icon button lacks.

/** A step of the header's breadcrumb; the last is the current page and is not a link. */
export interface SiteHeaderCrumb {
  title: string;
  /** Its link; the last crumb, the current page, has none. */
  url?: string;
}

export interface SiteHeaderProps {
  /**
   * Where the editor is, outermost first; none draws no breadcrumb.
   * @default the sample's Moonlit Ronin › Storyboards
   */
  breadcrumbs?: SiteHeaderCrumb[];
  /**
   * The search form's name for screen readers.
   * @default "Search the studio"
   */
  searchLabel?: string;
  /**
   * The search field's placeholder.
   * @default "Search the studio..."
   */
  searchPlaceholder?: string;
  /** Called with the query when the search is submitted, in place of the browser's submission. */
  onSearch?: (query: string) => void;
}

// This is sample data.
const sampleBreadcrumbs: SiteHeaderCrumb[] = [
  { title: "Moonlit Ronin", url: "#" },
  { title: "Storyboards" },
];

export function SiteHeader({
  breadcrumbs = sampleBreadcrumbs,
  searchLabel,
  searchPlaceholder,
  onSearch,
}: SiteHeaderProps) {
  const { toggleSidebar } = useSidebar();

  return (
    <header className="sticky top-0 z-50 flex w-full items-center overflow-x-clip bg-background">
      <div className="flex h-(--header-height) w-full items-center gap-2 px-4">
        <Button className="h-8 w-8" variant="ghost" size="icon" onClick={toggleSidebar}>
          <PanelLeftIcon />
          <span className="sr-only">Toggle Sidebar</span>
        </Button>
        <Separator
          orientation="vertical"
          className="mr-2 data-vertical:h-4 data-vertical:self-auto"
        />
        {breadcrumbs.length > 0 ? (
          <Breadcrumb className="hidden sm:block">
            <BreadcrumbList>
              {breadcrumbs.map((crumb, index) => (
                <React.Fragment key={`${crumb.url ?? ""} ${crumb.title}`}>
                  {index > 0 ? <BreadcrumbSeparator /> : null}
                  <BreadcrumbItem>
                    {index < breadcrumbs.length - 1 ? (
                      <BreadcrumbLink render={<Link href={crumb.url ?? "#"} />}>
                        {crumb.title}
                      </BreadcrumbLink>
                    ) : (
                      <BreadcrumbPage>{crumb.title}</BreadcrumbPage>
                    )}
                  </BreadcrumbItem>
                </React.Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
        ) : null}
        <SearchForm
          className="w-full sm:ml-auto sm:w-auto"
          label={searchLabel}
          placeholder={searchPlaceholder}
          onSearch={onSearch}
        />
      </div>
      <Separator className="absolute inset-x-0 bottom-0" />
    </header>
  );
}
