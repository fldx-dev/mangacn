"use client";

import {
  ArrowUpRightIcon,
  LinkIcon,
  MoreHorizontalIcon,
  StarOffIcon,
  Trash2Icon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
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

// Based on shadcn/ui sidebar-10 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// The favourite notes, each with a menu of its own named by its note. Only the menu items and the
// More row given a handler are drawn, and no group without a favourite.

/** A favourite note. */
export interface NavFavorite {
  name: string;
  url: string;
  emoji: string;
}

/** What a favourite's menu and the More row do; an item without its handler is not drawn. */
export interface NavFavoritesActions {
  /** "Remove from Favorites", with the favourite it was opened from. */
  onRemove?: (favorite: NavFavorite) => void;
  /** "Copy Link", with the favourite it was opened from. */
  onCopyLink?: (favorite: NavFavorite) => void;
  /** "Open in New Tab", with the favourite it was opened from. */
  onOpenInNewTab?: (favorite: NavFavorite) => void;
  /** "Delete", with the favourite it was opened from. */
  onDelete?: (favorite: NavFavorite) => void;
  /** The "More" row under the list. */
  onMore?: () => void;
}

export interface NavFavoritesProps extends NavFavoritesActions {
  favorites: NavFavorite[];
  /** The group's label. */
  label?: string;
}

export function NavFavorites({
  favorites,
  label = "Favorites",
  onRemove,
  onCopyLink,
  onOpenInNewTab,
  onDelete,
  onMore,
}: NavFavoritesProps) {
  const { isMobile } = useSidebar();
  if (favorites.length === 0) {
    return null;
  }
  const hasLinks = Boolean(onCopyLink || onOpenInNewTab);
  const hasMenu = Boolean(onRemove || hasLinks || onDelete);
  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarMenu>
        {favorites.map((item) => (
          <SidebarMenuItem key={item.name}>
            <SidebarMenuButton render={<Link href={item.url} title={item.name} />}>
              <span>{item.emoji}</span>
              <span>{item.name}</span>
            </SidebarMenuButton>
            {hasMenu ? (
              <DropdownMenu>
                <DropdownMenuTrigger render={<SidebarMenuAction showOnHover />}>
                  <MoreHorizontalIcon />
                  <span className="sr-only">More for {item.name}</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  className="w-56"
                  side={isMobile ? "bottom" : "right"}
                  align={isMobile ? "end" : "start"}
                >
                  {onRemove ? (
                    <DropdownMenuGroup>
                      <DropdownMenuItem onClick={() => onRemove(item)}>
                        <StarOffIcon />
                        <span>Remove from Favorites</span>
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  ) : null}
                  {onRemove && (hasLinks || onDelete) ? <DropdownMenuSeparator /> : null}
                  {hasLinks || onDelete ? (
                    <DropdownMenuGroup>
                      {onCopyLink ? (
                        <DropdownMenuItem onClick={() => onCopyLink(item)}>
                          <LinkIcon />
                          <span>Copy Link</span>
                        </DropdownMenuItem>
                      ) : null}
                      {onOpenInNewTab ? (
                        <DropdownMenuItem onClick={() => onOpenInNewTab(item)}>
                          <ArrowUpRightIcon />
                          <span>Open in New Tab</span>
                        </DropdownMenuItem>
                      ) : null}
                      {hasLinks && onDelete ? <DropdownMenuSeparator /> : null}
                      {onDelete ? (
                        <DropdownMenuItem onClick={() => onDelete(item)}>
                          <Trash2Icon />
                          <span>Delete</span>
                        </DropdownMenuItem>
                      ) : null}
                    </DropdownMenuGroup>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </SidebarMenuItem>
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
    </SidebarGroup>
  );
}
