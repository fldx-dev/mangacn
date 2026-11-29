"use client";

import type * as React from "react";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { Link } from "@/lib/link";

// Based on shadcn/ui sidebar-10 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// The notebook's main links under the studio switcher, the open one marked.

export function NavMain({
  items,
}: {
  /**
   * The group's label. Not drawn here (these links have no group label); it is accepted so the
   * AppSidebar of every sidebar block that installs this file compiles against it.
   */
  label?: string;
  items: {
    title: string;
    url: string;
    icon?: React.ReactNode;
    isActive?: boolean;
    /** Not drawn here: these links have no sub-links. */
    items?: {
      title: string;
      url: string;
    }[];
  }[];
}) {
  if (items.length === 0) {
    return null;
  }
  return (
    <SidebarMenu>
      {items.map((item) => (
        <SidebarMenuItem key={item.title}>
          <SidebarMenuButton isActive={item.isActive} render={<Link href={item.url} />}>
            {item.icon}
            <span>{item.title}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}
