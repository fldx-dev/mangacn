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
import { NavActions } from "./components/nav-actions";
import Page from "./page";

const source = (file: string) => readFileSync(path.join(__dirname, file), "utf8");

const COMPONENTS = [
  "app-sidebar",
  "nav-actions",
  "nav-favorites",
  "nav-main",
  "nav-secondary",
  "nav-workspaces",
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

const sidebar = () => document.querySelector('[data-slot="sidebar"][data-state]') as HTMLElement;
const trigger = () => document.querySelector('[data-slot="sidebar-trigger"]') as HTMLElement;

describe("sidebar-10 page", () => {
  it("is a whole page: one main with one h1, the sidebar and the breadcrumb named navigation", () => {
    render(<Page />);
    const main = screen.getByRole("main");
    expect(main.getAttribute("data-slot")).toBe("sidebar-inset");
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(within(main).getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const navs = screen.getAllByRole("navigation").map((nav) => nav.getAttribute("aria-label"));
    expect(navs).toEqual(["Notebook", "breadcrumb"]);
  });

  it("collapses with Ctrl+B and with the trigger, and opens again", () => {
    render(<Page />);
    expect(sidebar().getAttribute("data-state")).toBe("expanded");
    act(() => {
      fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    });
    expect(sidebar().getAttribute("data-state")).toBe("collapsed");
    fireEvent.click(trigger());
    expect(sidebar().getAttribute("data-state")).toBe("expanded");
  });

  it("opens the page actions from their named button, not on load", async () => {
    render(<Page />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Page actions" }));
    const popup = await screen.findByRole("dialog");
    expect(within(popup).getByRole("button", { name: "Move to Trash" })).toBeTruthy();
    expect(popup.querySelectorAll('[data-slot="sidebar-separator"]')).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Add to favorites" })).toBeTruthy();
  });

  it("opens a workspace's pages from its named chevron, and names each add button", () => {
    render(<Page />);
    const chevron = screen.getByRole("button", { name: "Pages of Kitchen Spirits" });
    expect(chevron.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(chevron);
    expect(chevron.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: /Recipe of the Week/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add a page to Kitchen Spirits" })).toBeTruthy();
  });

  it("puts each workspace in a list item, so each list holds only items", () => {
    render(<Page />);
    const nav = screen.getByRole("navigation", { name: "Notebook" });
    for (const list of nav.querySelectorAll("ul")) {
      for (const child of list.children) expect(child.tagName).toBe("LI");
    }
  });

  it("names each favourite's menu by its note", () => {
    render(<Page />);
    expect(screen.getByRole("button", { name: "More for Anime Adaptation Notes" })).toBeTruthy();
  });

  it("switches the studio from the team menu", async () => {
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: /Inkpot Studio/ }));
    const menu = await screen.findByRole("menu");
    fireEvent.click(within(menu).getByRole("menuitem", { name: /Night Owl Press/ }));
    expect(await screen.findByRole("button", { name: /Night Owl Press/ })).toBeTruthy();
  });

  it("is a phone's sheet below 768 px, closed until the trigger opens it", async () => {
    stubViewport(360);
    render(<Page />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(trigger());
    const sheet = await screen.findByRole("dialog", { name: "Sidebar" });
    expect(within(sheet).getByRole("link", { name: "Home" })).toBeTruthy();
  });

  it("has no axe violations as a whole page", async () => {
    await expectNoA11yViolations(<Page />);
  });
});

describe("sidebar-10 data", () => {
  const teams = [
    { name: "Ink Club", logo: <span />, plan: "Free" },
    { name: "Tone Lab", logo: <span />, plan: "Pro" },
  ];
  const favorites = [
    { name: "Plot notes", url: "/notes/plot", emoji: "🗒️" },
    { name: "Cast list", url: "/notes/cast", emoji: "🎭" },
  ];
  const workspaces = [
    {
      name: "Comet Run",
      url: "/comet",
      emoji: "☄️",
      pages: [{ name: "Chapter 1", url: "/comet/1", emoji: "1️⃣" }],
    },
  ];
  const shell = (props: React.ComponentProps<typeof AppSidebar>) => (
    <SidebarProvider>
      <AppSidebar {...props} />
    </SidebarProvider>
  );
  const groupLabels = () =>
    [...document.querySelectorAll('[data-slot="sidebar-group-label"]')].map((l) => l.textContent);
  const menuItems = (menu: HTMLElement) =>
    within(menu)
      .getAllByRole("menuitem")
      .map((i) => i.textContent);

  it("draws the label, teams, links, favourites, workspaces and group labels it is given", () => {
    render(
      shell({
        label: "Notes",
        teams,
        navMain: [{ title: "Today", url: "/today", icon: <span />, isActive: true }],
        favorites,
        favoritesLabel: "Starred",
        workspaces,
        workspacesLabel: "Series",
        navSecondary: [{ title: "Help", url: "/help", icon: <span />, badge: "2" }],
      }),
    );
    expect(screen.getByRole("navigation", { name: "Notes" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Ink Club/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Today" }).getAttribute("data-active")).not.toBeNull();
    expect(screen.getByRole("link", { name: /Plot notes/ }).getAttribute("href")).toBe(
      "/notes/plot",
    );
    expect(screen.getByRole("link", { name: /Comet Run/ }).getAttribute("href")).toBe("/comet");
    fireEvent.click(screen.getByRole("button", { name: "Pages of Comet Run" }));
    expect(screen.getByRole("link", { name: /Chapter 1/ }).getAttribute("href")).toBe("/comet/1");
    expect(screen.getByRole("link", { name: "Help" }).getAttribute("href")).toBe("/help");
    expect(screen.getByText("2")).toBeTruthy();
    expect(groupLabels()).toEqual(["Starred", "Series"]);
  });

  it("hides each group whose array is empty", () => {
    render(shell({ navMain: [], favorites: [], workspaces: [], navSecondary: [] }));
    expect(groupLabels()).toEqual([]);
    expect(screen.queryByRole("link", { name: "Home" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Help" })).toBeNull();
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
  });

  it("draws the sample's menus whole by default: Add team, every favourite item, both More rows", async () => {
    render(<Page />);
    expect(screen.getAllByRole("button", { name: "More" })).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /Inkpot Studio/ }));
    let menu = await screen.findByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: "Add team" })).toBeTruthy();
    expect(menu.textContent).not.toContain("⌘");
    fireEvent.keyDown(menu, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "More for Anime Adaptation Notes" }));
    menu = await screen.findByRole("menu", {}, { timeout: 2000 });
    expect(menuItems(menu)).toEqual([
      "Remove from Favorites",
      "Copy Link",
      "Open in New Tab",
      "Delete",
    ]);
  });

  it("draws no menus, add buttons, More rows or Add team for your data without handlers", async () => {
    render(shell({ teams, favorites, workspaces }));
    expect(screen.queryByRole("button", { name: /More for/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Add a page to/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Ink Club/ }));
    const menu = await screen.findByRole("menu");
    expect(menuItems(menu)).toEqual(["Ink Club", "Tone Lab"]);
    expect(menu.querySelector('[data-slot="dropdown-menu-separator"]')).toBeNull();
  });

  it("runs each favourite action with its favourite, only those given, and More", async () => {
    const onCopyLink = vi.fn();
    const onDelete = vi.fn();
    const onMore = vi.fn();
    render(shell({ favorites, favoriteActions: { onCopyLink, onDelete, onMore }, workspaces: [] }));
    fireEvent.click(screen.getByRole("button", { name: "More for Cast list" }));
    const menu = await screen.findByRole("menu");
    expect(menuItems(menu)).toEqual(["Copy Link", "Delete"]);
    expect(menu.querySelectorAll('[data-slot="dropdown-menu-separator"]')).toHaveLength(1);
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledWith(favorites[1]);
    expect(onCopyLink).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it("runs Add a page with its workspace, and Add team", async () => {
    const onAddPage = vi.fn();
    const onAddTeam = vi.fn();
    render(shell({ teams, onAddTeam, favorites: [], workspaces, workspaceActions: { onAddPage } }));
    fireEvent.click(screen.getByRole("button", { name: "Add a page to Comet Run" }));
    expect(onAddPage).toHaveBeenCalledWith(workspaces[0]);
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Ink Club/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Add team" }));
    expect(onAddTeam).toHaveBeenCalledTimes(1);
  });

  it("keeps the chosen team while the teams change, else falls back to the first", async () => {
    const { rerender } = render(shell({ teams }));
    fireEvent.click(screen.getByRole("button", { name: /Ink Club/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Tone Lab/ }));
    expect(await screen.findByRole("button", { name: /Tone Lab/ })).toBeTruthy();
    rerender(shell({ teams: [{ name: "Sketch Co", logo: <span />, plan: "Free" }, ...teams] }));
    expect(screen.getByRole("button", { name: /Tone Lab/ })).toBeTruthy();
    rerender(shell({ teams: [{ name: "Sketch Co", logo: <span />, plan: "Free" }] }));
    expect(screen.getByRole("button", { name: /Sketch Co/ })).toBeTruthy();
    // An empty list draws no switcher; the chosen team is shown again once it is listed again.
    rerender(shell({ teams: [] }));
    expect(screen.queryByRole("button", { name: /Sketch Co/ })).toBeNull();
    rerender(shell({ teams }));
    expect(screen.getByRole("button", { name: /Tone Lab/ })).toBeTruthy();
  });

  it("draws the page actions it is given and runs them; no star or popover without them", async () => {
    const onClick = vi.fn();
    const onFavorite = vi.fn();
    render(
      <SidebarProvider>
        <NavActions
          lastEdited="Edited today"
          onFavorite={onFavorite}
          actions={[[{ label: "Rename", icon: <span />, onClick }], []]}
        />
      </SidebarProvider>,
    );
    expect(screen.getByText("Edited today")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add to favorites" }));
    expect(onFavorite).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Page actions" }));
    const popup = await screen.findByRole("dialog");
    expect(popup.querySelectorAll('[data-slot="sidebar-separator"]')).toHaveLength(0);
    fireEvent.click(within(popup).getByRole("button", { name: "Rename" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    cleanup();
    render(
      <SidebarProvider>
        <NavActions lastEdited={null} actions={[]} />
      </SidebarProvider>,
    );
    expect(screen.queryByText("Edit Oct 08")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("sidebar-10 files", () => {
  it("draws nothing of its own: no SVG, border, shadow or spot classes; only stock's two fills", () => {
    for (const file of ["page.tsx", ...COMPONENTS.map((name) => `components/${name}.tsx`)]) {
      // Stock's own two: the chevron's hover tone over the workspace emoji, and the popover's
      // sidebar letting the popover's paper through.
      const text = source(file)
        .replace("left-2 bg-sidebar-accent", "")
        .replace('className="bg-transparent"', "");
      expect(text, file).not.toMatch(/<svg|shadow-|border|bg-|text-spot|gradient/);
    }
  });

  it("keeps stock's client boundary: a server page, client components", () => {
    expect(hasUseClientDirective(source("page.tsx"))).toBe(false);
    for (const name of COMPONENTS) {
      expect(hasUseClientDirective(source(`components/${name}.tsx`)), name).toBe(true);
    }
  });

  it("imports its two components relatively, installed at their install paths", () => {
    const page = source("page.tsx");
    const installed = installedPageSource("sidebar-10");
    for (const name of ["app-sidebar", "nav-actions"]) {
      expect(page).toContain(`from "./components/${name}"`);
      expect(installed).toContain(`from "@/components/${name}"`);
    }
  });

  expectVariantsAccessible(import.meta.glob("./variants/*.tsx"));
});
