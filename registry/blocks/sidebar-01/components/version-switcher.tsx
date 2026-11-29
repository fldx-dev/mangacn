"use client";

import { BookOpenIcon, CheckIcon, ChevronsUpDownIcon } from "lucide-react";
import * as React from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";

// Based on shadcn/ui sidebar-01 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// The handbook's edition menu. Where stock fills a square for the mark, the book sits in an
// avatar's inked circle, so the avatar draws it. The chosen version is remembered, so a new
// `versions` list keeps it while it is listed, else shows `defaultVersion`, else the first.

export function VersionSwitcher({
  versions,
  defaultVersion,
  name = "Studio Handbook",
  logo = <BookOpenIcon className="size-4" />,
  onVersionChange,
}: {
  versions: string[];
  /** The version shown until one is chosen. @default the first */
  defaultVersion?: string;
  /** The handbook's name on the button. @default "Studio Handbook" */
  name?: string;
  /** The mark in the button's avatar. @default a book icon */
  logo?: React.ReactNode;
  /** Called with the version chosen from the menu. */
  onVersionChange?: (version: string) => void;
}) {
  const [chosenVersion, setChosenVersion] = React.useState<string>();
  const selectedVersion =
    [chosenVersion, defaultVersion].find(
      (version) => version !== undefined && versions.includes(version),
    ) ?? versions[0];
  if (selectedVersion === undefined) {
    return null;
  }
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
            <Avatar>
              <AvatarFallback>{logo}</AvatarFallback>
            </Avatar>
            <div className="flex flex-col gap-0.5 leading-none">
              <span className="font-medium">{name}</span>
              <span className="">v{selectedVersion}</span>
            </div>
            <ChevronsUpDownIcon className="ml-auto" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {versions.map((version) => (
              <DropdownMenuItem
                key={version}
                onClick={() => {
                  setChosenVersion(version);
                  onVersionChange?.(version);
                }}
              >
                v{version} {version === selectedVersion && <CheckIcon className="ml-auto" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
