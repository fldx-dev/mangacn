"use client";

import { BookOpenIcon, MinusIcon, PlusIcon } from "lucide-react";
import type * as React from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { Link } from "@/lib/link";
import { SearchForm } from "./search-form";

// Based on shadcn/ui sidebar-05 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// Stock's documentation sidebar with a manga studio's handbook in stock's shape: a search field
// and the sections, each a button that opens and closes its pages (a plus while closed, a minus
// while open). Where stock fills a square for the mark, the book sits in an avatar's inked
// circle, so the avatar draws it. Each section's collapsible renders as its menu item, as in
// sidebar-07, so the menu's list holds only items.

/** The handbook at the top: its name, mark and version, linking to its home. */
export interface SidebarBrand {
  name: string;
  logo: React.ReactNode;
  /** The line under the name, as written ("v1.0.0"). */
  version: string;
  url: string;
}

/** A page link in a section. */
export interface SidebarNavLink {
  title: string;
  url: string;
  /** Marked as the current page. */
  isActive?: boolean;
}

/** A section of the navigation: a button that opens and closes its pages; the one holding the current page starts open. */
export interface SidebarNavItem {
  title: string;
  url: string;
  items?: SidebarNavLink[];
}

// This is sample data.
const data = {
  brand: {
    name: "Studio Handbook",
    logo: <BookOpenIcon className="size-4" />,
    version: "v1.0.0",
    url: "/dashboard",
  },
  navMain: [
    {
      title: "Getting started",
      url: "#",
      items: [
        {
          title: "Your desk",
          url: "#",
        },
        {
          title: "Studio layout",
          url: "#",
        },
      ],
    },
    {
      title: "Make a chapter",
      url: "#",
      items: [
        {
          title: "Script",
          url: "#",
        },
        {
          title: "Thumbnails",
          url: "#",
          isActive: true,
        },
        {
          title: "Pencils",
          url: "#",
        },
        {
          title: "Inks",
          url: "#",
        },
        {
          title: "Screentones",
          url: "#",
        },
        {
          title: "Lettering",
          url: "#",
        },
        {
          title: "Sound effects",
          url: "#",
        },
        {
          title: "Proofs",
          url: "#",
        },
        {
          title: "Editor review",
          url: "#",
        },
        {
          title: "Print files",
          url: "#",
        },
        {
          title: "Reprints",
          url: "#",
        },
        {
          title: "Sample pages",
          url: "#",
        },
      ],
    },
    {
      title: "Reference",
      url: "#",
      items: [
        {
          title: "Panel layouts",
          url: "#",
        },
        {
          title: "File naming",
          url: "#",
        },
        {
          title: "Brushes and pens",
          url: "#",
        },
        {
          title: "Page sizes and bleed",
          url: "#",
        },
        {
          title: "Export presets",
          url: "#",
        },
        {
          title: "Web serials",
          url: "#",
        },
      ],
    },
    {
      title: "The craft",
      url: "#",
      items: [
        {
          title: "Reading order",
          url: "#",
        },
        {
          title: "Speed lines",
          url: "#",
        },
        {
          title: "Halftone",
          url: "#",
        },
        {
          title: "Supported formats",
          url: "#",
        },
        {
          title: "Colour pages",
          url: "#",
        },
      ],
    },
    {
      title: "Community",
      url: "#",
      items: [
        {
          title: "Assistant guide",
          url: "#",
        },
      ],
    },
  ],
};

export interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  /**
   * The landmark's name.
   * @default "Handbook"
   */
  label?: string;
  /** The handbook at the top, a link to its home. @default the sample handbook, linking to "/dashboard" */
  brand?: SidebarBrand;
  /** The sections; with none, their group is not drawn. @default the sample handbook's */
  navMain?: SidebarNavItem[];
  /**
   * The search form's name for screen readers.
   * @default "Search the handbook"
   */
  searchLabel?: string;
  /**
   * The search field's placeholder.
   * @default "Search the handbook..."
   */
  searchPlaceholder?: string;
  /**
   * Called with the query when the search form is submitted. The field is drawn only with this
   * handler, or while `navMain` is the sample.
   */
  onSearch?: (query: string) => void;
}

// The sidebar is the page's navigation landmark, named, so nothing on the page sits outside one
// (the inset beside it is the `main`); on a phone it is the sheet, a dialog named "Sidebar".
// The sample draws its search field without a handler, as stock does; your own `navMain` draws
// it only with `onSearch`.
export function AppSidebar({
  label = "Handbook",
  brand = data.brand,
  navMain,
  searchLabel,
  searchPlaceholder,
  onSearch,
  ...props
}: AppSidebarProps) {
  const sections: SidebarNavItem[] = navMain ?? data.navMain;
  return (
    <Sidebar role="navigation" aria-label={label} {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href={brand.url} />}>
              <Avatar>
                <AvatarFallback>{brand.logo}</AvatarFallback>
              </Avatar>
              <div className="flex flex-col gap-0.5 leading-none">
                <span className="font-medium">{brand.name}</span>
                <span className="">{brand.version}</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {onSearch || !navMain ? (
          <SearchForm label={searchLabel} placeholder={searchPlaceholder} onSearch={onSearch} />
        ) : null}
      </SidebarHeader>
      <SidebarContent>
        {sections.length ? (
          <SidebarGroup>
            <SidebarMenu>
              {sections.map((item) => (
                <Collapsible
                  key={item.title}
                  defaultOpen={item.items?.some((page) => page.isActive)}
                  className="group/collapsible"
                  render={<SidebarMenuItem />}
                >
                  <SidebarMenuButton render={<CollapsibleTrigger />}>
                    {item.title}{" "}
                    <PlusIcon className="ml-auto group-aria-expanded/menu-button:hidden" />
                    <MinusIcon className="ml-auto hidden group-aria-expanded/menu-button:block" />
                  </SidebarMenuButton>
                  {item.items?.length ? (
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        {item.items.map((item) => (
                          <SidebarMenuSubItem key={item.title}>
                            <SidebarMenuSubButton
                              isActive={item.isActive}
                              render={<Link href={item.url} />}
                            >
                              {item.title}
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  ) : null}
                </Collapsible>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ) : null}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
