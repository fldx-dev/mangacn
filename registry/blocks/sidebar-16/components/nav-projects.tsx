"use client";

import { FolderIcon, MoreHorizontalIcon, ShareIcon, Trash2Icon } from "lucide-react";
import type * as React from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Link } from "@/lib/link";

// Based on shadcn/ui sidebar-16 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// The studio's series, each with a menu of its own named by its series. Only the menu items and
// the More row given a handler are drawn, and no group without a series.

/** A project in the list. */
export interface NavProject {
  name: string;
  url: string;
  icon: React.ReactNode;
}

/** What a project's menu and the More row do; an item without its handler is not drawn. */
export interface NavProjectsActions {
  /** "View Series", with the project it was opened from. */
  onView?: (project: NavProject) => void;
  /** "Share Series", with the project it was opened from. */
  onShare?: (project: NavProject) => void;
  /** "Delete Series", with the project it was opened from. */
  onDelete?: (project: NavProject) => void;
  /** The "More" row under the list. */
  onMore?: () => void;
}

export interface NavProjectsProps extends NavProjectsActions {
  projects: NavProject[];
  /** The group's label. */
  label?: string;
}

export function NavProjects({
  projects,
  label = "Series",
  onView,
  onShare,
  onDelete,
  onMore,
}: NavProjectsProps) {
  const { isMobile } = useSidebar();
  if (projects.length === 0) {
    return null;
  }
  const hasMenu = Boolean(onView || onShare || onDelete);
  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarMenu>
        {projects.map((item) => (
          <SidebarMenuItem key={item.name}>
            <SidebarMenuButton render={<Link href={item.url} />}>
              {item.icon}
              <span>{item.name}</span>
            </SidebarMenuButton>
            {hasMenu ? (
              <DropdownMenu>
                <DropdownMenuTrigger render={<SidebarMenuAction showOnHover />}>
                  <MoreHorizontalIcon />
                  <span className="sr-only">More for {item.name}</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  className="w-48"
                  side={isMobile ? "bottom" : "right"}
                  align={isMobile ? "end" : "start"}
                >
                  {onView ? (
                    <DropdownMenuItem onClick={() => onView(item)}>
                      <FolderIcon className="text-muted-foreground" />
                      <span>View Series</span>
                    </DropdownMenuItem>
                  ) : null}
                  {onShare ? (
                    <DropdownMenuItem onClick={() => onShare(item)}>
                      <ShareIcon className="text-muted-foreground" />
                      <span>Share Series</span>
                    </DropdownMenuItem>
                  ) : null}
                  {(onView || onShare) && onDelete ? <DropdownMenuSeparator /> : null}
                  {onDelete ? (
                    <DropdownMenuItem onClick={() => onDelete(item)}>
                      <Trash2Icon className="text-muted-foreground" />
                      <span>Delete Series</span>
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </SidebarMenuItem>
        ))}
        {onMore ? (
          <SidebarMenuItem>
            <SidebarMenuButton onClick={onMore}>
              <MoreHorizontalIcon />
              <span>More</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ) : null}
      </SidebarMenu>
    </SidebarGroup>
  );
}
