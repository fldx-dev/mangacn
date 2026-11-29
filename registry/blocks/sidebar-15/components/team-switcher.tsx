"use client";

import { ChevronDownIcon, PlusIcon } from "lucide-react";
import * as React from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";

// Based on shadcn/ui sidebar-15 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// The studio switcher, small, at the top of the left sidebar. Where stock fills a square and boxes
// each logo, a team's logo sits in an avatar's inked circle, so the avatar draws it. Teams are
// keyed and remembered by name, so each needs a name of its own. "Add team" is drawn only with
// its handler; stock's ⌘1… labels are dropped, as no keys are bound.

export function TeamSwitcher({
  teams,
  onAddTeam,
}: {
  teams: {
    name: string;
    logo: React.ReactNode;
    plan: string;
  }[];
  /** "Add team"; the item is not drawn without it. */
  onAddTeam?: () => void;
}) {
  // The chosen team by name, so a new `teams` list (loaded late, or changed) keeps a team that is
  // in it: the chosen one while it is listed, else the first.
  const [activeName, setActiveName] = React.useState(teams[0]?.name);
  const activeTeam = teams.find((team) => team.name === activeName) ?? teams[0];
  if (!activeTeam) {
    return null;
  }
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton className="w-fit px-1.5" />}>
            <Avatar size="sm">
              <AvatarFallback>{activeTeam.logo}</AvatarFallback>
            </Avatar>
            <span className="truncate font-medium">{activeTeam.name}</span>
            <ChevronDownIcon className="opacity-50" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64" align="start" side="bottom" sideOffset={4}>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">Teams</DropdownMenuLabel>
              {teams.map((team) => (
                <DropdownMenuItem
                  key={team.name}
                  onClick={() => setActiveName(team.name)}
                  className="gap-2 p-2"
                >
                  <Avatar size="sm">
                    <AvatarFallback>{team.logo}</AvatarFallback>
                  </Avatar>
                  {team.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            {onAddTeam ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem className="gap-2 p-2" onClick={onAddTeam}>
                    <Avatar size="sm">
                      <AvatarFallback>
                        <PlusIcon className="size-4" />
                      </AvatarFallback>
                    </Avatar>
                    <div className="font-medium text-muted-foreground">Add team</div>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
