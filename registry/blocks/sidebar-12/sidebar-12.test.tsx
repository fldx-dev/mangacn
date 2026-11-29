import { readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasUseClientDirective } from "@/lib/registry/client";
import { installedPageSource } from "@/lib/registry/page-source";
import { expectNoA11yViolations, expectVariantsAccessible } from "@/lib/test/axe";
import { SidebarProvider } from "@/registry/ui/sidebar/sidebar";
import { AppSidebar } from "./components/app-sidebar";
import Page from "./page";

const source = (file: string) => readFileSync(path.join(__dirname, file), "utf8");

const COMPONENTS = ["app-sidebar", "calendars", "date-picker", "nav-user"];
/** Stock's client files; date-picker has no directive in stock and runs inside app-sidebar's. */
const CLIENT = ["app-sidebar", "calendars", "nav-user"];

// jsdom has no matchMedia, and the sidebar's useIsMobile reads window.innerWidth against it (as
// in registry/ui/sidebar/sidebar.test.tsx).
function stubViewport(width: number) {
  vi.stubGlobal("innerWidth", width);
  vi.stubGlobal("matchMedia", (query: string) => ({
    media: query,
    matches: width < 768,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

beforeEach(() => {
  stubViewport(1280);
  // biome-ignore lint/suspicious/noDocumentCookie: clears the cookie the sidebar writes, between tests.
  document.cookie = "sidebar_state=; path=/; max-age=0";
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const sidebar = () => document.querySelector('[data-slot="sidebar"]') as HTMLElement;
/** The day button for `day` of the sample month, by its accessible name ("October 12, 2026"). */
const day = (n: number) => screen.getByRole("button", { name: new RegExp(`October ${n}, 2026`) });
/** The header's trigger; the rail on the sidebar's edge shares its name but not the tab order. */
const trigger = () => document.querySelector('[data-slot="sidebar-trigger"]') as HTMLElement;

describe("sidebar-12 page", () => {
  it("is a whole page: one main with one h1, the sidebar and the breadcrumb named navigation", () => {
    render(<Page />);
    const main = screen.getByRole("main");
    expect(main.getAttribute("data-slot")).toBe("sidebar-inset");
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(within(main).getByRole("heading", { level: 1 }).classList).toContain("font-display");
    const navs = screen.getAllByRole("navigation").map((nav) => nav.getAttribute("aria-label"));
    // The calendar's month navigation is the library's own "Navigation bar".
    expect(navs).toEqual(["Schedule", "Navigation bar", "breadcrumb"]);
  });

  it("slides away with Ctrl+B and with the trigger, and opens again", () => {
    render(<Page />);
    expect(sidebar().getAttribute("data-state")).toBe("expanded");
    act(() => {
      fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    });
    expect(sidebar().getAttribute("data-state")).toBe("collapsed");
    expect(sidebar().getAttribute("data-collapsible")).toBe("offcanvas");
    fireEvent.click(trigger());
    expect(sidebar().getAttribute("data-state")).toBe("expanded");
  });

  it("shows the sample month with its day picked, the same every day", () => {
    render(<Page />);
    expect(screen.getByRole("grid").getAttribute("aria-label")).toMatch(/October 2026/);
    expect(day(12).dataset.selectedSingle).toBe("true");
  });

  it("picks another day", () => {
    render(<Page />);
    fireEvent.click(day(20));
    expect(day(20).dataset.selectedSingle).toBe("true");
    expect(day(12).dataset.selectedSingle).not.toBe("true");
  });

  it("opens and closes a calendar group: Studio open from the start, Favorites closed", () => {
    render(<Page />);
    const studio = screen.getByRole("button", { name: "Studio" });
    const favorites = screen.getByRole("button", { name: "Favorites" });
    expect(studio.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("button", { name: "Serial deadlines" })).toBeTruthy();
    expect(favorites.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(favorites);
    expect(favorites.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("button", { name: "Release days" })).toBeTruthy();
  });

  it("shows the editor's initials while there is no photo", () => {
    render(<Page />);
    const user = screen.getByRole("button", { name: /Hana Mori/ });
    expect(user.querySelector('[data-slot="avatar-fallback"]')?.textContent).toBe("HM");
    expect(user.querySelector("img")).toBeNull();
  });

  it("is a phone's sheet below 768 px, closed until the trigger opens it", async () => {
    stubViewport(360);
    render(<Page />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(trigger());
    const sheet = await screen.findByRole("dialog", { name: "Sidebar" });
    expect(within(sheet).getByRole("button", { name: /Hana Mori/ })).toBeTruthy();
  });

  it("has no axe violations as a whole page", async () => {
    await expectNoA11yViolations(<Page />);
  });
});

describe("sidebar-12 data", () => {
  const user = { name: "Sora Ito", email: "sora@example.com", avatar: "" };
  const calendars = [
    { name: "Work", items: [{ name: "Deadlines", checked: true }, { name: "Meetings" }] },
    { name: "Home", items: [{ name: "Birthdays" }] },
  ];
  const shell = (props: React.ComponentProps<typeof AppSidebar>) => (
    <SidebarProvider>
      <AppSidebar {...props} />
    </SidebarProvider>
  );
  const ticked = (name: string) =>
    screen.getByText(name).closest("li")?.querySelector("svg")?.getAttribute("class");

  it("draws the label, user and calendars it is given, ticking the checked ones", () => {
    render(shell({ label: "Agenda", user, calendars }));
    expect(screen.getByRole("navigation", { name: "Agenda" })).toBeTruthy();
    expect(screen.getByText("Sora Ito")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Work" }).getAttribute("aria-expanded")).toBe("true");
    expect(ticked("Deadlines")).toContain("lucide-square-check");
    expect(ticked("Meetings")).not.toContain("lucide-square-check");
    expect(screen.queryByRole("button", { name: "Studio" })).toBeNull();
  });

  it("draws your calendars as plain rows without onCalendarToggle, buttons with it; the sample's as buttons", async () => {
    render(shell({ calendars }));
    expect(screen.queryByRole("button", { name: "Deadlines" })).toBeNull();
    expect(screen.getByText("Deadlines").closest("li > div")?.className).not.toMatch(/hover:/);
    cleanup();
    await expectNoA11yViolations(shell({ calendars }));
    cleanup();
    render(shell({ calendars, onCalendarToggle: vi.fn() }));
    expect(screen.getByRole("button", { name: "Deadlines" })).toBeTruthy();
    cleanup();
    render(<Page />);
    expect(screen.getByRole("button", { name: "Serial deadlines" })).toBeTruthy();
  });

  it("draws New Calendar and the whole account menu for the sample, not for yours without handlers", async () => {
    render(<Page />);
    expect(screen.getByRole("button", { name: "New Calendar" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Hana Mori/ }));
    const menu = await screen.findByRole("menu", {}, { timeout: 2000 });
    expect(within(menu).getAllByRole("menuitem")).toHaveLength(5);
    cleanup();
    render(shell({ user, calendars }));
    expect(screen.queryByRole("button", { name: "New Calendar" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Sora Ito/ })).toBeNull();
  });

  it("hides the calendar groups, and the rule above them, when calendars is empty", () => {
    render(shell({ calendars: [] }));
    expect(screen.queryByRole("button", { name: "Studio" })).toBeNull();
    const content = document.querySelector('[data-slot="sidebar-content"]') as HTMLElement;
    expect(content.querySelector('[data-slot="sidebar-separator"]')).toBeNull();
  });

  it("runs onCalendarToggle with the group and the calendar, and onNewCalendar", () => {
    const onCalendarToggle = vi.fn();
    const onNewCalendar = vi.fn();
    render(shell({ calendars, onCalendarToggle, onNewCalendar }));
    fireEvent.click(screen.getByRole("button", { name: "Meetings" }));
    expect(onCalendarToggle).toHaveBeenCalledWith(calendars[0], calendars[0].items[1]);
    fireEvent.click(screen.getByRole("button", { name: "New Calendar" }));
    expect(onNewCalendar).toHaveBeenCalledTimes(1);
  });

  it("draws only the account items given a handler, and runs them", async () => {
    const onLogout = vi.fn();
    render(shell({ user, userActions: { onLogout } }));
    fireEvent.click(screen.getByRole("button", { name: /Sora Ito/ }));
    const menu = await screen.findByRole("menu");
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((i) => i.textContent),
    ).toEqual(["Log out"]);
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Log out" }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it("follows a changed date, reports the picked day and opens on today's month", () => {
    const onDateChange = vi.fn();
    const today = new Date(2027, 2, 3);
    const { rerender } = render(shell({ today, date: new Date(2027, 2, 10), onDateChange }));
    expect(screen.getByRole("grid").getAttribute("aria-label")).toMatch(/March 2027/);
    const march = (n: number) =>
      screen.getByRole("button", { name: new RegExp(`March ${n}, 2027`) });
    expect(march(10).dataset.selectedSingle).toBe("true");
    rerender(shell({ today, date: new Date(2027, 2, 15), onDateChange }));
    expect(march(15).dataset.selectedSingle).toBe("true");
    expect(march(10).dataset.selectedSingle).not.toBe("true");
    fireEvent.click(march(20));
    expect(onDateChange).toHaveBeenCalledWith(new Date(2027, 2, 20));
  });
});

describe("sidebar-12 files", () => {
  it("draws nothing of its own: no SVG, border, shadow or spot classes", () => {
    for (const file of ["page.tsx", ...COMPONENTS.map((name) => `components/${name}.tsx`)]) {
      expect(source(file), file).not.toMatch(/<svg|shadow-|border|text-spot|gradient/);
    }
  });

  it("keeps stock's client boundary: a server page, client components but date-picker", () => {
    expect(hasUseClientDirective(source("page.tsx"))).toBe(false);
    for (const name of COMPONENTS) {
      expect(hasUseClientDirective(source(`components/${name}.tsx`)), name).toBe(
        CLIENT.includes(name),
      );
    }
  });

  it("imports app-sidebar relatively, installed at its install path; the parts relatively", () => {
    expect(source("page.tsx")).toContain('from "./components/app-sidebar"');
    expect(installedPageSource("sidebar-12")).toContain('from "@/components/app-sidebar"');
    const appSidebar = source("components/app-sidebar.tsx");
    for (const name of COMPONENTS.slice(1)) {
      expect(appSidebar).toMatch(new RegExp(`from "\\./${name}"`));
    }
  });

  expectVariantsAccessible(import.meta.glob("./variants/*.tsx"));
});
