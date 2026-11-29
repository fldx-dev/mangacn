"use client";

import { ChevronRightIcon, SquareCheckIcon, SquareIcon } from "lucide-react";
import * as React from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";

// Based on shadcn/ui sidebar-15 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// The studio's calendars, one collapsible group each, the first open. Where stock draws a filled
// box with a check for the calendars shown, a ticked or empty square icon marks them.

/** A calendar in a group; `checked` ones are shown, with a ticked square. */
export interface CalendarItem {
  name: string;
  checked?: boolean;
}

/** A group of calendars, one collapsible section. */
export interface CalendarGroup {
  name: string;
  items: CalendarItem[];
}

export interface CalendarsProps {
  calendars: CalendarGroup[];
  /**
   * A calendar's row was clicked, with its group: show or hide it by flipping `checked`. Without
   * it the rows are plain, not buttons.
   */
  onToggle?: (calendar: CalendarGroup, item: CalendarItem) => void;
}

export function Calendars({ calendars, onToggle }: CalendarsProps) {
  return (
    <>
      {calendars.map((calendar, index) => (
        <React.Fragment key={calendar.name}>
          <SidebarGroup key={calendar.name}>
            <Collapsible defaultOpen={index === 0} className="group/collapsible">
              <SidebarGroupLabel
                className="group/label w-full text-sm text-sidebar-foreground"
                render={<CollapsibleTrigger />}
              >
                {calendar.name}{" "}
                <ChevronRightIcon className="ml-auto transition-transform group-data-open/collapsible:rotate-90" />
              </SidebarGroupLabel>
              <CollapsibleContent>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {calendar.items.map((item) => (
                      <SidebarMenuItem key={item.name}>
                        {onToggle ? (
                          <SidebarMenuButton onClick={() => onToggle(calendar, item)}>
                            {item.checked ? <SquareCheckIcon /> : <SquareIcon />}
                            {item.name}
                          </SidebarMenuButton>
                        ) : (
                          // Not a button: the menu button's layout without its hover and press.
                          <div className="flex h-8 w-full items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm [&_svg]:size-4 [&_svg]:shrink-0">
                            {item.checked ? <SquareCheckIcon /> : <SquareIcon />}
                            {item.name}
                          </div>
                        )}
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </CollapsibleContent>
            </Collapsible>
          </SidebarGroup>
          <SidebarSeparator className="mx-0" />
        </React.Fragment>
      ))}
    </>
  );
}
