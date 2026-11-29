import * as React from "react";
import { Calendar } from "@/components/ui/calendar";
import { SidebarGroup, SidebarGroupContent } from "@/components/ui/sidebar";

// Based on shadcn/ui sidebar-15 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// mangacn's calendar in the right sidebar, a month with a day picked. Stock picks the 12th of the
// current month; the sample's fixed month keeps the page the same every day (`today` sets the
// underlined day and the month shown first): pass `today={new Date()}` for a live one.

const sampleDay = new Date(2026, 9, 12);

export interface DatePickerProps {
  /** The underlined day, the month shown first and the first pick. @default 12 October 2026 */
  today?: Date;
  /** The picked day; pass it to control the pick, else the picker keeps its own. */
  date?: Date;
  /** A day was picked, or the picked day unpicked (`undefined`). */
  onDateChange?: (date: Date | undefined) => void;
}

export function DatePicker({ today = sampleDay, date, onDateChange }: DatePickerProps) {
  const [picked, setPicked] = React.useState<Date | undefined>(today);
  return (
    <SidebarGroup className="px-0">
      <SidebarGroupContent>
        <Calendar
          mode="single"
          selected={date ?? picked}
          onSelect={(day) => {
            setPicked(day);
            onDateChange?.(day);
          }}
          today={today}
          defaultMonth={today}
          captionLayout="dropdown"
          className="bg-transparent [--cell-size:2.1rem]"
        />
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
