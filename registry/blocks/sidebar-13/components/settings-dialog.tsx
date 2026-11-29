"use client";

import {
  BellIcon,
  BookOpenIcon,
  CheckIcon,
  DownloadIcon,
  GlobeIcon,
  HomeIcon,
  KeyboardIcon,
  LibraryIcon,
  LinkIcon,
  LockIcon,
  PaintbrushIcon,
  SettingsIcon,
} from "lucide-react";
import * as React from "react";
import { Panel } from "@/components/panel";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar";

// Based on shadcn/ui sidebar-13 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// A manga reader's settings in a dialog, with stock's sections in a sidebar that does not
// collapse and shows from md up, as stock's does. Three changes for one page, one `main`: the
// dialog opens from the page's button rather than on load, its content column is a <div> where
// stock nests a second <main>, and the sidebar is a navigation landmark named for the settings.
// The sidebar lets the dialog's paper through, so its ink frame shows all round; where stock
// leaves grey boxes, the section is blank manga panels.

/** A section of the settings, in the dialog's sidebar. */
export interface SettingsSection {
  name: string;
  icon: React.ReactNode;
}

export interface SettingsDialogProps {
  /**
   * The section sidebar's landmark name.
   * @default "Settings sections"
   */
  label?: string;
  /**
   * The sections in the dialog's sidebar; with none, the sidebar is not drawn.
   * @default the reader's twelve sections
   */
  sections?: SettingsSection[];
  /**
   * The name of the open section: marked in the sidebar and named in the breadcrumb.
   * @default "Reading & pages"
   */
  activeSection?: string;
  /** A section was clicked in the sidebar, with the section: open it via `activeSection`. */
  onSectionChange?: (section: SettingsSection) => void;
  /**
   * The dialog's title (for screen readers) and the breadcrumb's first step.
   * @default "Settings"
   */
  title?: string;
  /**
   * The dialog's description, for screen readers.
   * @default "Customize your settings here."
   */
  description?: string;
  /**
   * The button that opens the dialog.
   * @default "Open Dialog"
   */
  triggerLabel?: React.ReactNode;
  /** The open section's content. @default ten blank manga panels */
  children?: React.ReactNode;
}

// This is sample data.
const data = {
  nav: [
    { name: "Notifications", icon: <BellIcon /> },
    { name: "Library", icon: <LibraryIcon /> },
    { name: "Home", icon: <HomeIcon /> },
    { name: "Appearance", icon: <PaintbrushIcon /> },
    { name: "Reading & pages", icon: <BookOpenIcon /> },
    { name: "Language & region", icon: <GlobeIcon /> },
    { name: "Accessibility", icon: <KeyboardIcon /> },
    { name: "Mark as read", icon: <CheckIcon /> },
    { name: "Downloads", icon: <DownloadIcon /> },
    { name: "Connected accounts", icon: <LinkIcon /> },
    { name: "Privacy & visibility", icon: <LockIcon /> },
    { name: "Advanced", icon: <SettingsIcon /> },
  ],
};

const TONES = ["halftone", "lines", "cross", "none"] as const;

export function SettingsDialog({
  label = "Settings sections",
  sections = data.nav,
  activeSection = "Reading & pages",
  onSectionChange,
  title = "Settings",
  description = "Customize your settings here.",
  triggerLabel = "Open Dialog",
  children,
}: SettingsDialogProps) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" />}>{triggerLabel}</DialogTrigger>
      <DialogContent className="overflow-hidden p-0 md:max-h-[500px] md:max-w-[700px] lg:max-w-[800px]">
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <DialogDescription className="sr-only">{description}</DialogDescription>
        <SidebarProvider className="items-start">
          {sections.length > 0 ? (
            <Sidebar
              collapsible="none"
              role="navigation"
              aria-label={label}
              className="hidden bg-transparent md:flex"
            >
              <SidebarContent>
                <SidebarGroup>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {sections.map((item) => (
                        <SidebarMenuItem key={item.name}>
                          <SidebarMenuButton
                            isActive={item.name === activeSection}
                            render={<a href="#settings" />}
                            onClick={() => onSectionChange?.(item)}
                          >
                            {item.icon}
                            <span>{item.name}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </SidebarContent>
            </Sidebar>
          ) : null}
          <div className="flex h-[480px] flex-1 flex-col overflow-hidden">
            <header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
              <div className="flex items-center gap-2 px-4">
                <Breadcrumb>
                  <BreadcrumbList>
                    <BreadcrumbItem className="hidden md:block">
                      <BreadcrumbLink href="#settings">{title}</BreadcrumbLink>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator className="hidden md:block" />
                    <BreadcrumbItem>
                      <BreadcrumbPage>{activeSection}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </BreadcrumbList>
                </Breadcrumb>
              </div>
            </header>
            <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 pt-0">
              {children ??
                Array.from({ length: 10 }, (_, i) => (
                  <Panel
                    // biome-ignore lint/suspicious/noArrayIndexKey: ten blank panels, never reordered.
                    key={i}
                    as="div"
                    tone={TONES[i % TONES.length]}
                    className="aspect-video max-w-3xl"
                  />
                ))}
            </div>
          </div>
        </SidebarProvider>
      </DialogContent>
    </Dialog>
  );
}
