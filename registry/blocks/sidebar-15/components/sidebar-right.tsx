"use client";

import { PlusIcon } from "lucide-react";
import type * as React from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { type CalendarGroup, type CalendarItem, Calendars } from "./calendars";
import { DatePicker } from "./date-picker";
import { NavUser, type NavUserActions } from "./nav-user";

// Based on shadcn/ui sidebar-15 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// The right sidebar: the editor, a month and the studio's calendars, sticky beside the page from
// lg up and hidden below, as in stock. Stock's never collapses; here it goes away with the left
// one (Ctrl/⌘+B or the trigger), so one shortcut clears the page. A sidebar separator draws the
// line under the header where stock has an edge line.

/** The signed-in user in the header. With `avatar` empty (`""`) the avatar shows their initials. */
export interface SidebarUser {
  name: string;
  email: string;
  avatar: string;
}

// This is sample data.
const data = {
  user: {
    name: "Hana Mori",
    email: "hana@example.com",
    // No photo: the avatar shows the fallback's initials. Put an image URL here.
    avatar: "",
  },
  calendars: [
    {
      name: "Studio",
      items: [
        { name: "Serial deadlines", checked: true },
        { name: "Inking", checked: true },
        { name: "Lettering" },
      ],
    },
    {
      name: "Favorites",
      items: [
        { name: "Release days", checked: true },
        { name: "Conventions", checked: true },
      ],
    },
    {
      name: "Other",
      items: [
        { name: "Signings", checked: true },
        { name: "Reminders", checked: true },
        { name: "Print runs" },
      ],
    },
  ],
};

// The sample's footer action is drawn, as stock draws it, and does nothing; once you pass your
// own calendars or user, only the actions you give a handler are drawn.
const inert = () => {};
const sampleUserActions: NavUserActions = {
  onUpgrade: inert,
  onAccount: inert,
  onBilling: inert,
  onNotifications: inert,
  onLogout: inert,
};

export interface SidebarRightProps extends React.ComponentProps<typeof Sidebar> {
  /**
   * The landmark's name.
   * @default "Schedule"
   */
  label?: string;
  /** The signed-in user. @default the sample editor */
  user?: SidebarUser;
  /**
   * What the user menu's items do; only those given a handler are drawn.
   * @default inert sample handlers while `user` is the sample, else none
   */
  userActions?: NavUserActions;
  /** The groups of calendars, the first open. @default the sample studio's calendars */
  calendars?: CalendarGroup[];
  /**
   * A calendar's row was clicked, with its group: flip its `checked` to show or hide it. Without
   * it your calendars are plain rows, not buttons.
   * @default an inert sample handler while `calendars` is the sample, else none
   */
  onCalendarToggle?: (calendar: CalendarGroup, item: CalendarItem) => void;
  /**
   * What the footer's "New Calendar" does; it is drawn only with this handler.
   * @default an inert sample handler while `calendars` is the sample, else none
   */
  onNewCalendar?: () => void;
  /** The month's underlined day, the month shown first and the first pick. @default 12 October 2026 */
  today?: Date;
  /** The picked day; pass it to control the pick, else the month keeps its own. */
  date?: Date;
  /** A day was picked, or the picked day unpicked (`undefined`). */
  onDateChange?: (date: Date | undefined) => void;
}

// A navigation landmark named apart from the left sidebar's.
export function SidebarRight({
  label = "Schedule",
  user,
  userActions,
  calendars,
  onCalendarToggle,
  onNewCalendar,
  today,
  date,
  onDateChange,
  ...props
}: SidebarRightProps) {
  const { state } = useSidebar();
  const groups = calendars ?? data.calendars;
  const newCalendar = onNewCalendar ?? (calendars ? undefined : inert);
  return (
    <Sidebar
      collapsible="none"
      className={
        state === "collapsed" ? "hidden" : "sticky top-0 hidden h-svh overflow-x-clip lg:flex"
      }
      role="navigation"
      aria-label={label}
      {...props}
    >
      <SidebarHeader className="h-16">
        <NavUser
          user={user ?? data.user}
          {...(userActions ?? (user ? undefined : sampleUserActions))}
        />
      </SidebarHeader>
      <SidebarSeparator className="mx-0" />
      <SidebarContent>
        <DatePicker today={today} date={date} onDateChange={onDateChange} />
        {groups.length > 0 ? <SidebarSeparator className="mx-0" /> : null}
        <Calendars
          calendars={groups}
          onToggle={onCalendarToggle ?? (calendars ? undefined : inert)}
        />
      </SidebarContent>
      {newCalendar ? (
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={newCalendar}>
                <PlusIcon />
                <span>New Calendar</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      ) : null}
    </Sidebar>
  );
}
