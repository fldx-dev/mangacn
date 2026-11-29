"use client";

import { BookOpenIcon } from "lucide-react";
import type * as React from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { Link } from "@/lib/link";
import { NavMain } from "./nav-main";
import { SidebarOptInForm } from "./sidebar-opt-in-form";

// Based on shadcn/ui sidebar-06 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// Stock's documentation sidebar with a manga studio's handbook in stock's shape: the sections as
// menus and the studio letter's sign-up at the foot. Where stock fills a square for the mark,
// the book sits in an avatar's inked circle, so the avatar draws it.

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

/** A section of the navigation: a button that opens its pages as a menu. */
export interface SidebarNavItem {
  title: string;
  url: string;
  items?: SidebarNavLink[];
}

/** The sign-up card's text; each field left out keeps the sample's. */
export interface SidebarOptIn {
  title?: string;
  description?: string;
  placeholder?: string;
  submitLabel?: string;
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
  /** The sign-up card's text at the foot. @default the sample studio letter's */
  optIn?: SidebarOptIn;
  /**
   * Called with the email when the sign-up form is submitted. The card is drawn only with this
   * handler, or while `navMain` is the sample.
   */
  onSubscribe?: (email: string) => void;
}

// The sidebar is the page's navigation landmark, named, so nothing on the page sits outside one
// (the inset beside it is the `main`); on a phone it is the sheet, a dialog named "Sidebar".
// The sample draws its sign-up card without a handler, as stock does; your own `navMain` draws
// it only with `onSubscribe`.
export function AppSidebar({
  label = "Handbook",
  brand = data.brand,
  navMain,
  optIn,
  onSubscribe,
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
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={sections} />
      </SidebarContent>
      {onSubscribe || !navMain ? (
        <SidebarFooter>
          <div className="p-1">
            <SidebarOptInForm {...optIn} onSubscribe={onSubscribe} />
          </div>
        </SidebarFooter>
      ) : null}
      <SidebarRail />
    </Sidebar>
  );
}
