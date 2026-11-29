import { readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasUseClientDirective } from "@/lib/registry/client";
import { installedPageSource } from "@/lib/registry/page-source";
import { expectNoA11yViolations, expectVariantsAccessible } from "@/lib/test/axe";
import { SidebarProvider } from "@/registry/ui/sidebar/sidebar";
import { SidebarLeft } from "./components/sidebar-left";
import { SidebarRight } from "./components/sidebar-right";
import Page from "./page";

const source = (file: string) => readFileSync(path.join(__dirname, file), "utf8");

const COMPONENTS = [
  "calendars",
  "date-picker",
  "nav-favorites",
  "nav-main",
  "nav-secondary",
  "nav-user",
  "nav-workspaces",
  "sidebar-left",
  "sidebar-right",
  "team-switcher",
];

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

const left = () =>
  screen
    .getByRole("navigation", { name: "Notebook" })
    .closest('[data-slot="sidebar"]') as HTMLElement;
const right = () => screen.getByRole("navigation", { name: "Schedule" });
const trigger = () => document.querySelector('[data-slot="sidebar-trigger"]') as HTMLElement;

describe("sidebar-15 page", () => {
  it("is a whole page: one main with one h1 between two named sidebars", () => {
    render(<Page />);
    const main = screen.getByRole("main");
    expect(main.getAttribute("data-slot")).toBe("sidebar-inset");
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(within(main).getByRole("heading", { level: 1 }).classList).toContain("font-display");
    // The calendar's month navigation is the library's own "Navigation bar".
    const navs = screen.getAllByRole("navigation").map((nav) => nav.getAttribute("aria-label"));
    expect(navs).toEqual(["Notebook", "breadcrumb", "Schedule", "Navigation bar"]);
    // Left, main, right, in document order.
    expect(left().compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(main.compareDocumentPosition(right()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("puts both sidebars away with Ctrl+B and with the trigger, and brings both back", () => {
    render(<Page />);
    expect(left().getAttribute("data-state")).toBe("expanded");
    expect(right().className).toContain("lg:flex");
    act(() => {
      fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    });
    expect(left().getAttribute("data-state")).toBe("collapsed");
    expect(right().className.split(" ")).toContain("hidden");
    expect(right().className).not.toContain("lg:flex");
    fireEvent.click(trigger());
    expect(left().getAttribute("data-state")).toBe("expanded");
    expect(right().className).toContain("lg:flex");
  });

  it("keeps the right sidebar out of the way under lg, as stock does", () => {
    render(<Page />);
    expect(right().className.split(" ")).toEqual(
      expect.arrayContaining(["hidden", "lg:flex", "sticky"]),
    );
  });

  it("is a phone's sheet on the left below 768 px; the right stays hidden", async () => {
    stubViewport(360);
    render(<Page />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(trigger());
    const sheet = await screen.findByRole("dialog", { name: "Sidebar" });
    expect(within(sheet).getByRole("button", { name: /Inkpot Studio/ })).toBeTruthy();
    expect(within(sheet).queryByRole("grid")).toBeNull();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  it("switches the studio from the team menu", async () => {
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: /Inkpot Studio/ }));
    const menu = await screen.findByRole("menu");
    fireEvent.click(within(menu).getByRole("menuitem", { name: /Night Owl Press/ }));
    expect(await screen.findByRole("button", { name: /Night Owl Press/ })).toBeTruthy();
  });

  it("names each favourite's menu and each workspace's actions by their row", () => {
    render(<Page />);
    expect(
      screen.getByRole("button", { name: "More for Moonlit Ronin: series bible" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Toggle Kitchen Spirits" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add a page to Kitchen Spirits" })).toBeTruthy();
  });

  it("opens a workspace's pages", () => {
    render(<Page />);
    const toggle = screen.getByRole("button", { name: "Toggle Moonlit Ronin" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: /Sword designs/ })).toBeTruthy();
  });

  it("shows the sample month with its day picked, and the editor's initials", () => {
    render(<Page />);
    expect(screen.getByRole("grid").getAttribute("aria-label")).toMatch(/October 2026/);
    const day = screen.getByRole("button", { name: /October 12, 2026/ });
    expect(day.dataset.selectedSingle).toBe("true");
    const user = screen.getByRole("button", { name: /Hana Mori/ });
    expect(user.querySelector('[data-slot="avatar-fallback"]')?.textContent).toBe("HM");
  });

  it("has no axe violations as a whole page", async () => {
    await expectNoA11yViolations(<Page />);
  });
});

describe("sidebar-15 data", () => {
  const teams = [
    { name: "Ink Club", logo: <span />, plan: "Free" },
    { name: "Tone Lab", logo: <span />, plan: "Pro" },
  ];
  const favorites = [{ name: "Plot notes", url: "/notes/plot", emoji: "N" }];
  const workspaces = [
    {
      name: "Comet Run",
      url: "/comet",
      emoji: "C",
      pages: [{ name: "Chapter 1", url: "/comet/1", emoji: "1" }],
    },
  ];
  const user = { name: "Sora Ito", email: "sora@example.com", avatar: "" };
  const calendars = [{ name: "Work", items: [{ name: "Deadlines", checked: true }] }];
  const leftShell = (props: React.ComponentProps<typeof SidebarLeft>) => (
    <SidebarProvider>
      <SidebarLeft {...props} />
    </SidebarProvider>
  );
  const rightShell = (props: React.ComponentProps<typeof SidebarRight>) => (
    <SidebarProvider>
      <SidebarRight {...props} />
    </SidebarProvider>
  );
  const groupLabels = () =>
    [...document.querySelectorAll('[data-slot="sidebar-group-label"]')].map((l) => l.textContent);
  const menuItems = (menu: HTMLElement) =>
    within(menu)
      .getAllByRole("menuitem")
      .map((i) => i.textContent);

  it("draws the left sidebar's label, teams, favourites and workspaces it is given", () => {
    render(
      leftShell({
        label: "Notes",
        teams,
        favorites,
        favoritesLabel: "Starred",
        workspaces,
        workspacesLabel: "Series",
      }),
    );
    expect(screen.getByRole("navigation", { name: "Notes" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Ink Club/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Plot notes/ }).getAttribute("href")).toBe(
      "/notes/plot",
    );
    expect(screen.getByRole("link", { name: /Comet Run/ }).getAttribute("href")).toBe("/comet");
    expect(groupLabels()).toEqual(["Starred", "Series"]);
    // Your data without handlers: no menus, add buttons or More rows.
    expect(screen.queryByRole("button", { name: /More for|Add a page to/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
  });

  it("hides the left sidebar's groups whose arrays are empty", () => {
    render(leftShell({ navMain: [], favorites: [], workspaces: [], navSecondary: [] }));
    expect(groupLabels()).toEqual([]);
    expect(screen.queryByRole("link", { name: "Home" })).toBeNull();
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
  });

  it("runs the favourite and workspace actions with their row, and Add team", async () => {
    const onRemove = vi.fn();
    const onAddPage = vi.fn();
    const onAddTeam = vi.fn();
    render(
      leftShell({
        teams,
        onAddTeam,
        favorites,
        favoriteActions: { onRemove },
        workspaces,
        workspaceActions: { onAddPage },
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "More for Plot notes" }));
    const menu = await screen.findByRole("menu");
    expect(menuItems(menu)).toEqual(["Remove from Favorites"]);
    expect(menu.querySelector('[data-slot="dropdown-menu-separator"]')).toBeNull();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Remove from Favorites" }));
    expect(onRemove).toHaveBeenCalledWith(favorites[0]);
    fireEvent.click(screen.getByRole("button", { name: "Add a page to Comet Run" }));
    expect(onAddPage).toHaveBeenCalledWith(workspaces[0]);
    fireEvent.click(screen.getByRole("button", { name: /Ink Club/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Add team" }));
    expect(onAddTeam).toHaveBeenCalledTimes(1);
  });

  it("keeps the chosen team while the teams change, else falls back to the first", async () => {
    const { rerender } = render(leftShell({ teams }));
    fireEvent.click(screen.getByRole("button", { name: /Ink Club/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Tone Lab/ }));
    expect(await screen.findByRole("button", { name: /Tone Lab/ })).toBeTruthy();
    rerender(leftShell({ teams: [teams[1], teams[0]] }));
    expect(screen.getByRole("button", { name: /Tone Lab/ })).toBeTruthy();
    rerender(leftShell({ teams: [{ name: "Sketch Co", logo: <span />, plan: "Free" }] }));
    expect(screen.getByRole("button", { name: /Sketch Co/ })).toBeTruthy();
  });

  it("draws the sample's menus whole by default: Add team without shortcut labels, New Calendar, the account menu", async () => {
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: /Inkpot Studio/ }));
    const teamMenu = await screen.findByRole("menu");
    expect(within(teamMenu).getByRole("menuitem", { name: "Add team" })).toBeTruthy();
    expect(teamMenu.querySelector('[data-slot="dropdown-menu-shortcut"]')).toBeNull();
    fireEvent.keyDown(teamMenu, { key: "Escape" });
    expect(screen.getByRole("button", { name: "New Calendar" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Hana Mori/ }));
    const userMenu = await screen.findByRole("menu", {}, { timeout: 2000 });
    expect(within(userMenu).getAllByRole("menuitem")).toHaveLength(5);
  });

  it("draws the right sidebar's label, user and calendars it is given, and runs their handlers", async () => {
    const onCalendarToggle = vi.fn();
    const onNewCalendar = vi.fn();
    const onLogout = vi.fn();
    render(
      rightShell({
        label: "Agenda",
        user,
        userActions: { onLogout },
        calendars,
        onCalendarToggle,
        onNewCalendar,
      }),
    );
    expect(screen.getByRole("navigation", { name: "Agenda" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Studio" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Deadlines" }));
    expect(onCalendarToggle).toHaveBeenCalledWith(calendars[0], calendars[0].items[0]);
    fireEvent.click(screen.getByRole("button", { name: "New Calendar" }));
    expect(onNewCalendar).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: /Sora Ito/ }));
    const menu = await screen.findByRole("menu");
    expect(menuItems(menu)).toEqual(["Log out"]);
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Log out" }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it("draws no New Calendar, account menu or calendar groups for your empty data without handlers", () => {
    render(rightShell({ user, calendars: [] }));
    expect(screen.queryByRole("button", { name: "New Calendar" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Sora Ito/ })).toBeNull();
    expect(screen.getByText("Sora Ito")).toBeTruthy();
    expect(groupLabels()).toEqual([]);
  });

  it("draws your calendars on the right as plain rows without onCalendarToggle", () => {
    render(rightShell({ calendars }));
    expect(screen.getByText("Deadlines")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Deadlines" })).toBeNull();
  });

  it("follows a changed date on the right and reports the picked day", () => {
    const onDateChange = vi.fn();
    const today = new Date(2027, 2, 3);
    const { rerender } = render(rightShell({ today, date: new Date(2027, 2, 10), onDateChange }));
    const march = (n: number) =>
      screen.getByRole("button", { name: new RegExp(`March ${n}, 2027`) });
    expect(march(10).dataset.selectedSingle).toBe("true");
    rerender(rightShell({ today, date: new Date(2027, 2, 15), onDateChange }));
    expect(march(15).dataset.selectedSingle).toBe("true");
    fireEvent.click(march(20));
    expect(onDateChange).toHaveBeenCalledWith(new Date(2027, 2, 20));
  });
});

describe("sidebar-15 files", () => {
  it("draws nothing of its own: no SVG, border, shadow or spot classes", () => {
    for (const file of ["page.tsx", ...COMPONENTS.map((name) => `components/${name}.tsx`)]) {
      expect(source(file), file).not.toMatch(/<svg|shadow-|border|text-spot|gradient/);
    }
  });

  it("keeps stock's client boundary: a server page, client components but date-picker", () => {
    expect(hasUseClientDirective(source("page.tsx"))).toBe(false);
    for (const name of COMPONENTS) {
      expect(hasUseClientDirective(source(`components/${name}.tsx`)), name).toBe(
        name !== "date-picker",
      );
    }
  });

  it("imports its sidebars relatively, installed at their install paths", () => {
    expect(source("page.tsx")).toContain('from "./components/sidebar-left"');
    expect(source("page.tsx")).toContain('from "./components/sidebar-right"');
    const installed = installedPageSource("sidebar-15");
    expect(installed).toContain('from "@/components/sidebar-left"');
    expect(installed).toContain('from "@/components/sidebar-right"');
    expect(source("components/sidebar-right.tsx")).toContain('from "./date-picker"');
  });

  expectVariantsAccessible(import.meta.glob("./variants/*.tsx"));
});
