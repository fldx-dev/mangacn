"use client";

import {
  ArrowDownIcon,
  ArrowUpIcon,
  BellIcon,
  ChartLineIcon,
  CopyIcon,
  CornerUpLeftIcon,
  CornerUpRightIcon,
  FileTextIcon,
  GalleryVerticalEndIcon,
  LinkIcon,
  MoreHorizontalIcon,
  Settings2Icon,
  StarIcon,
  Trash2Icon,
  TrashIcon,
} from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";

// Based on shadcn/ui sidebar-10 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// The note's actions in the header: the last edit, a star and a popover of page actions in a
// sidebar's menus, groups parted by the sidebar's separator where stock rules them. Stock opens
// the popover as the page loads; here it opens from its button, so the page loads with focus
// where the reader left it. The two icon buttons are named. The star is drawn only with its
// handler and the popover only with an action; the sample's do nothing.

/** An action in the page actions' popover. */
export interface NavAction {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}

export interface NavActionsProps {
  /**
   * The note's last edit, beside the buttons from md up; `null` draws none.
   * @default "Edit Oct 08"
   */
  lastEdited?: React.ReactNode;
  /**
   * What the star ("Add to favorites") does; it is drawn only with this handler.
   * @default an inert sample handler while `actions` is the sample, else none
   */
  onFavorite?: () => void;
  /**
   * The popover's actions in groups, parted by a rule; empty groups are dropped, and with no
   * action the popover's button is not drawn.
   * @default the sample's four groups, each action inert
   */
  actions?: NavAction[][];
}

const inert = () => {};

// This is sample data.
const data: NavAction[][] = [
  [
    {
      label: "Customize Page",
      icon: <Settings2Icon />,
      onClick: inert,
    },
    {
      label: "Turn into wiki",
      icon: <FileTextIcon />,
      onClick: inert,
    },
  ],
  [
    {
      label: "Copy Link",
      icon: <LinkIcon />,
      onClick: inert,
    },
    {
      label: "Duplicate",
      icon: <CopyIcon />,
      onClick: inert,
    },
    {
      label: "Move to",
      icon: <CornerUpRightIcon />,
      onClick: inert,
    },
    {
      label: "Move to Trash",
      icon: <Trash2Icon />,
      onClick: inert,
    },
  ],
  [
    {
      label: "Undo",
      icon: <CornerUpLeftIcon />,
      onClick: inert,
    },
    {
      label: "View analytics",
      icon: <ChartLineIcon />,
      onClick: inert,
    },
    {
      label: "Version History",
      icon: <GalleryVerticalEndIcon />,
      onClick: inert,
    },
    {
      label: "Show delete pages",
      icon: <TrashIcon />,
      onClick: inert,
    },
    {
      label: "Notifications",
      icon: <BellIcon />,
      onClick: inert,
    },
  ],
  [
    {
      label: "Import",
      icon: <ArrowUpIcon />,
      onClick: inert,
    },
    {
      label: "Export",
      icon: <ArrowDownIcon />,
      onClick: inert,
    },
  ],
];

export function NavActions({ lastEdited = "Edit Oct 08", onFavorite, actions }: NavActionsProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const groups = (actions ?? data).filter((group) => group.length > 0);
  const favorite = onFavorite ?? (actions ? undefined : inert);
  return (
    <div className="flex items-center gap-2 text-sm">
      {lastEdited != null ? (
        <div className="hidden font-medium text-muted-foreground md:inline-block">{lastEdited}</div>
      ) : null}
      {favorite ? (
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={favorite}>
          <StarIcon />
          <span className="sr-only">Add to favorites</span>
        </Button>
      ) : null}
      {groups.length > 0 ? (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
          <PopoverTrigger render={<Button variant="ghost" size="icon" className="h-7 w-7" />}>
            <MoreHorizontalIcon />
            <span className="sr-only">Page actions</span>
          </PopoverTrigger>
          <PopoverContent className="w-56 overflow-hidden p-0" align="end">
            <Sidebar collapsible="none" className="bg-transparent">
              <SidebarContent>
                {groups.map((group, index) => (
                  <React.Fragment key={group[0]?.label}>
                    {index > 0 ? <SidebarSeparator className="mx-0" /> : null}
                    <SidebarGroup>
                      <SidebarGroupContent className="gap-0">
                        <SidebarMenu>
                          {group.map((item) => (
                            <SidebarMenuItem key={item.label}>
                              <SidebarMenuButton onClick={item.onClick}>
                                {item.icon} <span>{item.label}</span>
                              </SidebarMenuButton>
                            </SidebarMenuItem>
                          ))}
                        </SidebarMenu>
                      </SidebarGroupContent>
                    </SidebarGroup>
                  </React.Fragment>
                ))}
              </SidebarContent>
            </Sidebar>
          </PopoverContent>
        </Popover>
      ) : null}
    </div>
  );
}
