"use client";

import { ChevronRightIcon, FileIcon, FolderIcon } from "lucide-react";
import type * as React from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarRail,
} from "@/components/ui/sidebar";

// Based on shadcn/ui sidebar-11 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// Stock's file tree with a manga chapter's working files in stock's shape: the changed files with
// their state, then the folders, the open page marked active. Each file is a list item (stock
// leaves the tree's files bare in the list), and each folder's chevron turns as it opens (stock's
// selector reads Radix's data-state; Base UI's trigger says aria-expanded).

/** A changed file: its path and its state's letter (M, U, …). */
export interface SidebarChange {
  file: string;
  state: string;
}

/**
 * A file (its name) or a folder (`[name, ...children]`) of the tree. A file's or folder's path is
 * the names from the tree's root down, joined by `/` (`chapter-12/pages/p02.clip`); names must be
 * unique among their siblings.
 */
export type TreeItem = string | TreeItem[];

// This is sample data.
const data: { changes: SidebarChange[]; tree: TreeItem[] } = {
  changes: [
    {
      file: "script.md",
      state: "M",
    },
    {
      file: "pages/p07.clip",
      state: "U",
    },
    {
      file: "lettering/sfx.txt",
      state: "M",
    },
  ],
  tree: [
    [
      "chapter-12",
      ["pages", ["roughs", ["p01.png"]], "p01.clip", "p02.clip", ["inks", ["p01.png"]]],
      "script.md",
      "thumbnails.pdf",
    ],
    ["lettering", ["fonts", "anime-ace.otf", "wild-words.otf"], "dialogue.txt", "sfx.txt"],
    ["tones", ["halftone-60.png"]],
    ["covers", "volume-03.psd", "colour.psd"],
    "series-bible.md",
    "characters.md",
    "style-guide.pdf",
    "schedule.csv",
    "contract.pdf",
    "README.md",
  ],
};

export interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  /**
   * The landmark's name.
   * @default "Chapter files"
   */
  label?: string;
  /**
   * The changed files with their state; the group is not drawn when empty.
   * @default the sample's three
   */
  changes?: SidebarChange[];
  /**
   * The changes group's label.
   * @default "Changes"
   */
  changesLabel?: string;
  /** The file tree; the group is not drawn when empty. @default the sample chapter's files */
  tree?: TreeItem[];
  /**
   * The tree group's label.
   * @default "Files"
   */
  filesLabel?: string;
  /**
   * The path of the open file, marked active.
   * @default "chapter-12/pages/p02.clip"
   */
  activeFile?: string;
  /**
   * The paths of the folders open from the start.
   * @default ["chapter-12", "chapter-12/pages"]
   */
  openFolders?: string[];
  /** A file was clicked, in the tree (with its path) or in the changes (with its `file`). */
  onSelectFile?: (path: string) => void;
}

const sampleActiveFile = "chapter-12/pages/p02.clip";
const sampleOpenFolders = ["chapter-12", "chapter-12/pages"];

// The sidebar is the page's navigation landmark, named, so nothing on the page sits outside one
// (the inset beside it is the `main`); on a phone it is the sheet, a dialog named "Sidebar".
export function AppSidebar({
  label = "Chapter files",
  changes = data.changes,
  changesLabel = "Changes",
  tree = data.tree,
  filesLabel = "Files",
  activeFile = sampleActiveFile,
  openFolders = sampleOpenFolders,
  onSelectFile,
  ...props
}: AppSidebarProps) {
  return (
    <Sidebar role="navigation" aria-label={label} {...props}>
      <SidebarContent>
        {changes.length > 0 ? (
          <SidebarGroup>
            <SidebarGroupLabel>{changesLabel}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {changes.map((item) => (
                  <SidebarMenuItem key={item.file}>
                    <SidebarMenuButton onClick={() => onSelectFile?.(item.file)}>
                      <FileIcon />
                      {item.file}
                    </SidebarMenuButton>
                    <SidebarMenuBadge>{item.state}</SidebarMenuBadge>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
        {tree.length > 0 ? (
          <SidebarGroup>
            <SidebarGroupLabel>{filesLabel}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {tree.map((item) => (
                  <Tree
                    key={treeKey(item)}
                    item={item}
                    parent=""
                    activeFile={activeFile}
                    openFolders={openFolders}
                    onSelectFile={onSelectFile}
                  />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}

/** A file's or folder's name, unique among its siblings, as its key. */
function treeKey(item: TreeItem): string {
  const [name] = Array.isArray(item) ? item : [item];
  return typeof name === "string" ? name : "";
}

function Tree({
  item,
  parent,
  activeFile,
  openFolders,
  onSelectFile,
}: {
  item: TreeItem;
  /** The path of the folder it is in; "" at the root. */
  parent: string;
  activeFile: string;
  openFolders: string[];
  onSelectFile?: (path: string) => void;
}) {
  const [name, ...items] = Array.isArray(item) ? item : [item];
  const path = parent ? `${parent}/${treeKey(item)}` : treeKey(item);
  if (!items.length) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton isActive={path === activeFile} onClick={() => onSelectFile?.(path)}>
          <FileIcon />
          {name}
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }
  return (
    <SidebarMenuItem>
      <Collapsible
        className="group/collapsible [&>button[aria-expanded=true]>svg:first-child]:rotate-90"
        defaultOpen={openFolders.includes(path)}
      >
        <SidebarMenuButton render={<CollapsibleTrigger />}>
          <ChevronRightIcon className="transition-transform" />
          <FolderIcon />
          {name}
        </SidebarMenuButton>
        <CollapsibleContent>
          <SidebarMenuSub>
            {items.map((subItem) => (
              <Tree
                key={treeKey(subItem)}
                item={subItem}
                parent={path}
                activeFile={activeFile}
                openFolders={openFolders}
                onSelectFile={onSelectFile}
              />
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </Collapsible>
    </SidebarMenuItem>
  );
}
