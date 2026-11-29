"use client";

import { ChevronsUpDownIcon, PlusIcon } from "lucide-react";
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
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

// Based on shadcn/ui sidebar-07 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-12.
// The studio switcher. Where stock fills a square and boxes each logo, a team's logo sits in an
// avatar's inked circle, so the avatar draws it. Collapsed to icons, the team's name is the
// button's tooltip. Teams are keyed and remembered by name, so each needs a name of its own.
// "Add team" is drawn only with its handler; stock's ⌘1… labels are dropped, as no keys are bound.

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
  const { isMobile } = useSidebar();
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
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" tooltip={activeTeam.name} />}>
            <Avatar>
              <AvatarFallback>{activeTeam.logo}</AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{activeTeam.name}</span>
              <span className="truncate text-xs">{activeTeam.plan}</span>
            </div>
            <ChevronsUpDownIcon className="ml-auto" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-fit"
            align="start"
            side={isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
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
