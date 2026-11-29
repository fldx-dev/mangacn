"use client";

import {
  BlocksIcon,
  CalendarIcon,
  HomeIcon,
  InboxIcon,
  LampDeskIcon,
  MessageCircleQuestionIcon,
  MoonStarIcon,
  PenToolIcon,
  SearchIcon,
  Settings2Icon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";
import type * as React from "react";
import { Sidebar, SidebarContent, SidebarHeader, SidebarRail } from "@/components/ui/sidebar";
import { type NavFavorite, NavFavorites, type NavFavoritesActions } from "./nav-favorites";
import { NavMain } from "./nav-main";
import { NavSecondary } from "./nav-secondary";
import { type NavWorkspace, NavWorkspaces, type NavWorkspacesActions } from "./nav-workspaces";
import { TeamSwitcher } from "./team-switcher";

// Based on shadcn/ui sidebar-10 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// Stock's notes-app sidebar with a manga studio's notebook in stock's shape: its circles, the
// main links, favourite notes, workspaces of pages and the secondary links at the foot. Every
// outline and menu is drawn by mangacn's items.

// This is sample data.
const data = {
  teams: [
    {
      name: "Inkpot Studio",
      logo: <PenToolIcon />,
      plan: "Weekly serial",
    },
    {
      name: "Night Owl Press",
      logo: <MoonStarIcon />,
      plan: "Monthly",
    },
    {
      name: "Paper Lantern",
      logo: <LampDeskIcon />,
      plan: "Doujin circle",
    },
  ],
  navMain: [
    {
      title: "Search",
      url: "#",
      icon: <SearchIcon />,
    },
    {
      title: "Ask AI",
      url: "#",
      icon: <SparklesIcon />,
    },
    {
      title: "Home",
      url: "#",
      icon: <HomeIcon />,
      isActive: true,
    },
    {
      title: "Inbox",
      url: "#",
      icon: <InboxIcon />,
      badge: "10",
    },
  ],
  navSecondary: [
    {
      title: "Calendar",
      url: "#",
      icon: <CalendarIcon />,
    },
    {
      title: "Settings",
      url: "#",
      icon: <Settings2Icon />,
    },
    {
      title: "Templates",
      url: "#",
      icon: <BlocksIcon />,
    },
    {
      title: "Trash",
      url: "#",
      icon: <Trash2Icon />,
    },
    {
      title: "Help",
      url: "#",
      icon: <MessageCircleQuestionIcon />,
    },
  ],
  favorites: [
    {
      name: "Chapter 12 Script & Storyboard",
      url: "#",
      emoji: "📝",
    },
    {
      name: "Character Sheets & Expressions",
      url: "#",
      emoji: "🎭",
    },
    {
      name: "Screentone & Texture Library",
      url: "#",
      emoji: "🔳",
    },
    {
      name: "Reading List & References",
      url: "#",
      emoji: "📚",
    },
    {
      name: "Background Photos by Location",
      url: "#",
      emoji: "📷",
    },
    {
      name: "Sound Effect Lettering Ideas",
      url: "#",
      emoji: "💥",
    },
    {
      name: "Convention Table & Print Run",
      url: "#",
      emoji: "🏮",
    },
    {
      name: "Royalties & Studio Budget",
      url: "#",
      emoji: "💰",
    },
    {
      name: "Anime Adaptation Notes",
      url: "#",
      emoji: "🎬",
    },
    {
      name: "Daily Page Count & Goals",
      url: "#",
      emoji: "✅",
    },
  ],
  workspaces: [
    {
      name: "Moonlit Ronin",
      url: "#workspaces",
      emoji: "⚔️",
      pages: [
        {
          name: "Volume 3 Chapter Plan",
          url: "#workspaces",
          emoji: "📔",
        },
        {
          name: "Sword Fight Choreography",
          url: "#workspaces",
          emoji: "🤺",
        },
        {
          name: "Ferry Arc Thumbnails",
          url: "#workspaces",
          emoji: "⛴️",
        },
      ],
    },
    {
      name: "Kitchen Spirits",
      url: "#workspaces",
      emoji: "🍳",
      pages: [
        {
          name: "Recipe of the Week",
          url: "#workspaces",
          emoji: "🍙",
        },
        {
          name: "Spirit Designs & Names",
          url: "#workspaces",
          emoji: "👻",
        },
        {
          name: "Reader Letters to Answer",
          url: "#workspaces",
          emoji: "✉️",
        },
      ],
    },
    {
      name: "Starboard Academy",
      url: "#workspaces",
      emoji: "⛵",
      pages: [
        {
          name: "Class Roster & Clubs",
          url: "#workspaces",
          emoji: "🎒",
        },
        {
          name: "School Map & Rooftop",
          url: "#workspaces",
          emoji: "🗺️",
        },
        {
          name: "Festival Arc Outline",
          url: "#workspaces",
          emoji: "🎆",
        },
      ],
    },
    {
      name: "Studio",
      url: "#workspaces",
      emoji: "🏡",
      pages: [
        {
          name: "Assistant Schedule",
          url: "#workspaces",
          emoji: "📅",
        },
        {
          name: "Supplies: Nibs, Ink & Paper",
          url: "#workspaces",
          emoji: "🖋️",
        },
        {
          name: "Scanner & Tablet Setup",
          url: "#workspaces",
          emoji: "🔧",
        },
      ],
    },
    {
      name: "One-shots",
      url: "#workspaces",
      emoji: "🌙",
      pages: [
        {
          name: "Lighthouse Cat",
          url: "#workspaces",
          emoji: "🐈",
        },
        {
          name: "Last Train Home",
          url: "#workspaces",
          emoji: "🚃",
        },
        {
          name: "Contest Entries & Deadlines",
          url: "#workspaces",
          emoji: "🏆",
        },
      ],
    },
  ],
};

/** A team in the header's switcher. */
export interface SidebarTeam {
  name: string;
  logo: React.ReactNode;
  plan: string;
}

/** A link of the main navigation, under the team switcher. */
export interface SidebarNavItem {
  title: string;
  url: string;
  icon: React.ReactNode;
  /** Marked as the open page. */
  isActive?: boolean;
}

/** A link at the foot of the sidebar, with an optional badge. */
export interface SidebarLink {
  title: string;
  url: string;
  icon: React.ReactNode;
  badge?: React.ReactNode;
}

// The sample's menus and buttons are drawn whole, as stock draws them, so they do nothing; once
// you pass your own teams, favorites or workspaces, only the items you give a handler are drawn.
const inert = () => {};
const sampleFavoriteActions: NavFavoritesActions = {
  onRemove: inert,
  onCopyLink: inert,
  onOpenInNewTab: inert,
  onDelete: inert,
  onMore: inert,
};
const sampleWorkspaceActions: NavWorkspacesActions = { onAddPage: inert, onMore: inert };

export interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  /**
   * The landmark's name.
   * @default "Notebook"
   */
  label?: string;
  /**
   * The teams in the header's switcher; the first is the current one.
   * @default the sample studios
   */
  teams?: SidebarTeam[];
  /**
   * What the team menu's "Add team" item does; it is drawn only with this handler.
   * @default an inert sample handler while `teams` is the sample, else none
   */
  onAddTeam?: () => void;
  /** The main links under the switcher. @default Search, Ask AI, Home and Inbox */
  navMain?: SidebarNavItem[];
  /** The favourite notes; the group is not drawn when empty. @default the sample notes */
  favorites?: NavFavorite[];
  /**
   * The favourites group's label.
   * @default "Favorites"
   */
  favoritesLabel?: string;
  /**
   * What the favourites' menu items and the More row do; only those given a handler are drawn.
   * @default inert sample handlers while `favorites` is the sample, else none
   */
  favoriteActions?: NavFavoritesActions;
  /**
   * The workspaces with their pages; the group is not drawn when empty.
   * @default the sample series
   */
  workspaces?: NavWorkspace[];
  /**
   * The workspaces group's label.
   * @default "Workspaces"
   */
  workspacesLabel?: string;
  /**
   * What each workspace's add button and the More row do; only those given a handler are drawn.
   * @default inert sample handlers while `workspaces` is the sample, else none
   */
  workspaceActions?: NavWorkspacesActions;
  /** The links at the foot. @default Calendar, Settings, Templates, Trash and Help */
  navSecondary?: SidebarLink[];
}

// The sidebar is the page's navigation landmark, named, so nothing on the page sits outside one
// (the inset beside it is the `main`); on a phone it is the sheet, a dialog named "Sidebar".
export function AppSidebar({
  label = "Notebook",
  teams,
  onAddTeam,
  navMain = data.navMain,
  favorites,
  favoritesLabel,
  favoriteActions,
  workspaces,
  workspacesLabel,
  workspaceActions,
  navSecondary = data.navSecondary,
  ...props
}: AppSidebarProps) {
  return (
    <Sidebar role="navigation" aria-label={label} {...props}>
      <SidebarHeader>
        <TeamSwitcher
          teams={teams ?? data.teams}
          onAddTeam={onAddTeam ?? (teams ? undefined : inert)}
        />
        <NavMain items={navMain} />
      </SidebarHeader>
      <SidebarContent>
        <NavFavorites
          favorites={favorites ?? data.favorites}
          label={favoritesLabel}
          {...(favoriteActions ?? (favorites ? undefined : sampleFavoriteActions))}
        />
        <NavWorkspaces
          workspaces={workspaces ?? data.workspaces}
          label={workspacesLabel}
          {...(workspaceActions ?? (workspaces ? undefined : sampleWorkspaceActions))}
        />
        <NavSecondary items={navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
