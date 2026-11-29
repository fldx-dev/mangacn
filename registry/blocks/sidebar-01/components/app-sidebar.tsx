import { BookOpenIcon } from "lucide-react";
import type * as React from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { Link } from "@/lib/link";
import { SearchForm } from "./search-form";
import { VersionSwitcher } from "./version-switcher";

// Based on shadcn/ui sidebar-01 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// Stock's documentation sidebar with a manga studio's handbook in stock's shape: its editions,
// a search field and its sections as labelled groups of links. Every outline is the items'.

/** The handbook's name and mark on the edition menu's button. */
export interface SidebarBrand {
  name: string;
  logo: React.ReactNode;
}

/** A page link in a section. */
export interface SidebarNavLink {
  title: string;
  url: string;
  /** Marked as the current page. */
  isActive?: boolean;
}

/** A section of the navigation: a labelled group of page links. */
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
  },
  versions: ["1.0.1", "1.1.0-alpha", "2.0.0-beta1"],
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
  ],
};

export interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  /**
   * The landmark's name.
   * @default "Handbook"
   */
  label?: string;
  /** The handbook's name and mark on the edition menu. @default the sample handbook */
  brand?: SidebarBrand;
  /** The editions in the menu; with none, the menu is not drawn. @default the sample's three */
  versions?: string[];
  /** The edition shown until one is chosen. @default the first of `versions` */
  defaultVersion?: string;
  /** Called with the edition chosen from the menu. */
  onVersionChange?: (version: string) => void;
  /** The sections, each a labelled group of links. @default the sample handbook's */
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
// it only with `onSearch`. Nothing here creates a function: this is a server component.
export function AppSidebar({
  label = "Handbook",
  brand = data.brand,
  versions = data.versions,
  defaultVersion,
  onVersionChange,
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
        <VersionSwitcher
          versions={versions}
          defaultVersion={defaultVersion ?? versions[0]}
          name={brand.name}
          logo={brand.logo}
          onVersionChange={onVersionChange}
        />
        {onSearch || !navMain ? (
          <SearchForm label={searchLabel} placeholder={searchPlaceholder} onSearch={onSearch} />
        ) : null}
      </SidebarHeader>
      <SidebarContent>
        {sections.map((item) => (
          <SidebarGroup key={item.title}>
            <SidebarGroupLabel>{item.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {item.items?.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton isActive={item.isActive} render={<Link href={item.url} />}>
                      {item.title}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
