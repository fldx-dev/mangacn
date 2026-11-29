"use client";

import { ChevronRightIcon, MoreHorizontalIcon, PlusIcon } from "lucide-react";
import type * as React from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { Link } from "@/lib/link";

// Based on shadcn/ui sidebar-15 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// The notebook's workspaces, each opening its pages. On hover, a chevron over the workspace's
// emoji opens it and a plus adds a page; both are named by their workspace, where stock leaves
// them unnamed. The collapsible renders the list item itself, so the list holds only items.
// The add button and the More row are drawn only with a handler, and no group without a workspace.

/** A page of a workspace. */
export interface NavWorkspacePage {
  name: string;
  url: string;
  emoji: React.ReactNode;
}

/** A workspace: a link of its own, with its pages under it. */
export interface NavWorkspace {
  name: string;
  url: string;
  emoji: React.ReactNode;
  pages: NavWorkspacePage[];
}

/** What a workspace's add button and the More row do; neither is drawn without its handler. */
export interface NavWorkspacesActions {
  /** The workspace's "Add a page" button, with its workspace. */
  onAddPage?: (workspace: NavWorkspace) => void;
  /** The "More" row under the list. */
  onMore?: () => void;
}

export interface NavWorkspacesProps extends NavWorkspacesActions {
  workspaces: NavWorkspace[];
  /** The group's label. */
  label?: string;
}

export function NavWorkspaces({
  workspaces,
  label = "Workspaces",
  onAddPage,
  onMore,
}: NavWorkspacesProps) {
  if (workspaces.length === 0) {
    return null;
  }
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {workspaces.map((workspace) => (
            <Collapsible key={workspace.name} render={<SidebarMenuItem />}>
              <SidebarMenuButton render={<Link href={workspace.url} />}>
                <span>{workspace.emoji}</span>
                <span>{workspace.name}</span>
              </SidebarMenuButton>
              <SidebarMenuAction
                render={<CollapsibleTrigger />}
                className="left-2 bg-sidebar-accent text-sidebar-accent-foreground data-open:rotate-90"
                showOnHover
              >
                <ChevronRightIcon />
                <span className="sr-only">Toggle {workspace.name}</span>
              </SidebarMenuAction>
              {onAddPage ? (
                <SidebarMenuAction showOnHover onClick={() => onAddPage(workspace)}>
                  <PlusIcon />
                  <span className="sr-only">Add a page to {workspace.name}</span>
                </SidebarMenuAction>
              ) : null}
              <CollapsibleContent>
                <SidebarMenuSub>
                  {workspace.pages.map((page) => (
                    <SidebarMenuSubItem key={page.name}>
                      <SidebarMenuSubButton render={<Link href={page.url} />}>
                        <span>{page.emoji}</span>
                        <span>{page.name}</span>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
              </CollapsibleContent>
            </Collapsible>
          ))}
          {onMore ? (
            <SidebarMenuItem>
              <SidebarMenuButton className="text-sidebar-foreground/70" onClick={onMore}>
                <MoreHorizontalIcon />
                <span>More</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : null}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
