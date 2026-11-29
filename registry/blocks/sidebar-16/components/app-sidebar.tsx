"use client";

import {
  BookOpenIcon,
  BrushIcon,
  CookingPotIcon,
  LayersIcon,
  LifeBuoyIcon,
  PenToolIcon,
  SailboatIcon,
  SendIcon,
  Settings2Icon,
  SwordsIcon,
} from "lucide-react";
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
} from "@/components/ui/sidebar";
import { Link } from "@/lib/link";
import { NavMain } from "./nav-main";
import { NavProjects, type NavProjectsActions } from "./nav-projects";
import { NavSecondary } from "./nav-secondary";
import { NavUser, type NavUserActions } from "./nav-user";

// Based on shadcn/ui sidebar-16 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// Stock's sidebar under the site header, with a small manga studio's sample data in stock's
// shape. Where stock fills a square behind the studio's logo, the logo sits in an avatar's inked
// circle, so the avatar draws it.

/** The studio in the header: its mark, name and plan, linking home. */
export interface SidebarBrand {
  name: string;
  logo: React.ReactNode;
  plan: string;
  url: string;
}

/** The signed-in user in the footer. With `avatar` empty (`""`) the avatar shows their initials. */
export interface SidebarUser {
  name: string;
  email: string;
  avatar: string;
}

/** A section of the main navigation: a link, with a chevron that opens its pages when it has any. */
export interface SidebarNavItem {
  title: string;
  url: string;
  icon: React.ReactNode;
  /** Opened from the start. */
  isActive?: boolean;
  items?: { title: string; url: string }[];
}

/** A link of the secondary navigation, at the foot of the content. */
export interface SidebarLink {
  title: string;
  url: string;
  icon: React.ReactNode;
}

/** A project (here a series), each with a menu of its own. */
export interface SidebarProject {
  name: string;
  url: string;
  icon: React.ReactNode;
}

// This is sample data.
const data = {
  brand: {
    name: "Inkpot Studio",
    logo: <PenToolIcon className="size-4" />,
    plan: "Weekly serial",
    url: "/dashboard",
  },
  user: {
    name: "Hana Mori",
    email: "hana@example.com",
    // No photo: the avatar shows the fallback's initials. Put an image URL here.
    avatar: "",
  },
  navMain: [
    {
      title: "Series",
      url: "#",
      icon: <BookOpenIcon />,
      isActive: true,
      items: [
        {
          title: "Ongoing",
          url: "#",
        },
        {
          title: "Completed",
          url: "#",
        },
        {
          title: "On hiatus",
          url: "#",
        },
      ],
    },
    {
      title: "Chapters",
      url: "#",
      icon: <LayersIcon />,
      items: [
        {
          title: "Drafts",
          url: "#",
        },
        {
          title: "In review",
          url: "#",
        },
        {
          title: "Scheduled",
          url: "#",
        },
      ],
    },
    {
      title: "Pages",
      url: "#",
      icon: <BrushIcon />,
      items: [
        {
          title: "Storyboards",
          url: "#",
        },
        {
          title: "Inks",
          url: "#",
        },
        {
          title: "Tones",
          url: "#",
        },
        {
          title: "Lettering",
          url: "#",
        },
      ],
    },
    {
      title: "Settings",
      url: "#",
      icon: <Settings2Icon />,
      items: [
        {
          title: "General",
          url: "#",
        },
        {
          title: "Team",
          url: "#",
        },
        {
          title: "Billing",
          url: "#",
        },
        {
          title: "Print & export",
          url: "#",
        },
      ],
    },
  ],
  navSecondary: [
    {
      title: "Support",
      url: "#",
      icon: <LifeBuoyIcon />,
    },
    {
      title: "Feedback",
      url: "#",
      icon: <SendIcon />,
    },
  ],
  projects: [
    {
      name: "Moonlit Ronin",
      url: "#",
      icon: <SwordsIcon />,
    },
    {
      name: "Kitchen Spirits",
      url: "#",
      icon: <CookingPotIcon />,
    },
    {
      name: "Starboard Academy",
      url: "#",
      icon: <SailboatIcon />,
    },
  ],
};

// The sample's menus are drawn whole, as stock draws them, so their items do nothing; once you
// pass your own projects or user, only the items you give a handler are drawn.
const inert = () => {};
const sampleProjectActions: NavProjectsActions = {
  onView: inert,
  onShare: inert,
  onDelete: inert,
  onMore: inert,
};
const sampleUserActions: NavUserActions = {
  onUpgrade: inert,
  onAccount: inert,
  onBilling: inert,
  onNotifications: inert,
  onLogout: inert,
};

export interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  /**
   * The landmark's name.
   * @default "Studio"
   */
  label?: string;
  /** The studio in the header. @default the sample studio, linking to "/dashboard" */
  brand?: SidebarBrand;
  /** The main navigation's sections. @default the sample workflow */
  navMain?: SidebarNavItem[];
  /**
   * The main navigation group's label.
   * @default "Studio"
   */
  navMainLabel?: string;
  /** The projects; the group is not drawn when empty. @default the sample series */
  projects?: SidebarProject[];
  /**
   * The projects group's label.
   * @default "Series"
   */
  projectsLabel?: string;
  /**
   * What the projects' menu items and the More row do; only those given a handler are drawn.
   * @default inert sample handlers while `projects` is the sample, else none
   */
  projectActions?: NavProjectsActions;
  /** The secondary links at the foot of the content. @default Support and Feedback */
  navSecondary?: SidebarLink[];
  /** The signed-in user. @default the sample editor */
  user?: SidebarUser;
  /**
   * What the user menu's items do; only those given a handler are drawn.
   * @default inert sample handlers while `user` is the sample, else none
   */
  userActions?: NavUserActions;
}

// The sidebar is the page's navigation landmark, named; it starts under the site header (the
// banner) and, on a phone, is the sheet, a dialog named "Sidebar".
export function AppSidebar({
  label = "Studio",
  brand = data.brand,
  navMain = data.navMain,
  navMainLabel,
  projects,
  projectsLabel,
  projectActions,
  navSecondary = data.navSecondary,
  user,
  userActions,
  ...props
}: AppSidebarProps) {
  return (
    <Sidebar
      className="top-(--header-height) h-[calc(100svh-var(--header-height))]!"
      role="navigation"
      aria-label={label}
      {...props}
    >
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href={brand.url} />}>
              <Avatar>
                <AvatarFallback>{brand.logo}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{brand.name}</span>
                <span className="truncate text-xs">{brand.plan}</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navMain} label={navMainLabel} />
        <NavProjects
          projects={projects ?? data.projects}
          label={projectsLabel}
          {...(projectActions ?? (projects ? undefined : sampleProjectActions))}
        />
        <NavSecondary items={navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser
          user={user ?? data.user}
          {...(userActions ?? (user ? undefined : sampleUserActions))}
        />
      </SidebarFooter>
    </Sidebar>
  );
}
