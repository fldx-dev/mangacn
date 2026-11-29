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
import { SiteHeader } from "./components/site-header";
import Page from "./page";

const source = (file: string) => readFileSync(path.join(__dirname, file), "utf8");

const COMPONENTS = [
  "app-sidebar",
  "nav-main",
  "nav-projects",
  "nav-secondary",
  "nav-user",
  "search-form",
  "site-header",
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

const sidebar = () => document.querySelector('[data-slot="sidebar"]') as HTMLElement;
const toggle = () => screen.getByRole("button", { name: "Toggle Sidebar" });

describe("sidebar-16 page", () => {
  it("is a whole page: one banner above the shell, one main with one h1, named navigation", () => {
    render(<Page />);
    const banner = screen.getByRole("banner");
    expect(screen.getAllByRole("banner")).toHaveLength(1);
    const search = within(banner).getByRole("form", { name: "Search the studio" });
    expect(within(search).getByRole("textbox", { name: "Search" })).toBeTruthy();
    const main = screen.getByRole("main");
    expect(main.getAttribute("data-slot")).toBe("sidebar-inset");
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(within(main).getByRole("heading", { level: 1 }).classList).toContain("font-display");
    // The header comes first in the document, before the sidebar and the main beside it.
    expect(banner.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const navs = screen.getAllByRole("navigation").map((nav) => nav.getAttribute("aria-label"));
    expect(navs).toEqual(["breadcrumb", "Studio"]);
  });

  it("starts the sidebar under the header", () => {
    render(<Page />);
    const container = document.querySelector('[data-slot="sidebar-container"]') as HTMLElement;
    expect(container.className).toContain("top-(--header-height)");
  });

  it("slides the sidebar away with Ctrl+B and with the header's toggle, and opens it again", () => {
    render(<Page />);
    expect(sidebar().getAttribute("data-state")).toBe("expanded");
    act(() => {
      fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    });
    expect(sidebar().getAttribute("data-state")).toBe("collapsed");
    expect(sidebar().getAttribute("data-collapsible")).toBe("offcanvas");
    fireEvent.click(toggle());
    expect(sidebar().getAttribute("data-state")).toBe("expanded");
  });

  it("opens and closes a section by its own chevron: Series open from the start", () => {
    render(<Page />);
    const series = screen.getByRole("button", { name: "Toggle Series" });
    const chapters = screen.getByRole("button", { name: "Toggle Chapters" });
    expect(series.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: "Ongoing" })).toBeTruthy();
    expect(chapters.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(chapters);
    expect(chapters.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: "Drafts" })).toBeTruthy();
    // The section's own name stays a link.
    expect(screen.getByRole("link", { name: "Series" })).toBeTruthy();
  });

  it("names each series' menu by its series", () => {
    render(<Page />);
    for (const series of ["Moonlit Ronin", "Kitchen Spirits", "Starboard Academy"]) {
      expect(screen.getByRole("button", { name: `More for ${series}` })).toBeTruthy();
    }
  });

  it("shows the editor's initials while there is no photo", () => {
    render(<Page />);
    const user = screen.getByRole("button", { name: /Hana Mori/ });
    expect(user.querySelector('[data-slot="avatar-fallback"]')?.textContent).toBe("HM");
    expect(user.querySelector("img")).toBeNull();
  });

  it("is a phone's sheet below 768 px, closed until the header's toggle opens it", async () => {
    stubViewport(360);
    render(<Page />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(toggle());
    const sheet = await screen.findByRole("dialog", { name: "Sidebar" });
    expect(within(sheet).getByRole("link", { name: /Inkpot Studio/ })).toBeTruthy();
  });

  it("has no axe violations as a whole page", async () => {
    await expectNoA11yViolations(<Page />);
  });
});

describe("sidebar-16 data", () => {
  const projects = [
    { name: "Comet Run", url: "/comet", icon: <span /> },
    { name: "Tide Line", url: "/tide", icon: <span /> },
  ];
  const user = { name: "Sora Ito", email: "sora@example.com", avatar: "" };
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

  it("draws the brand, label, sections, series, links and user it is given", () => {
    render(
      shell({
        label: "Workspace",
        brand: { name: "Comet Works", logo: <span />, plan: "Free", url: "/home" },
        navMain: [{ title: "Boards", url: "/boards", icon: <span />, items: [] }],
        navMainLabel: "Work",
        projects,
        projectsLabel: "Projects",
        navSecondary: [{ title: "Help", url: "/help", icon: <span /> }],
        user,
      }),
    );
    expect(screen.getByRole("navigation", { name: "Workspace" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Comet Works/ }).getAttribute("href")).toBe("/home");
    expect(screen.getByRole("link", { name: "Boards" }).getAttribute("href")).toBe("/boards");
    expect(screen.queryByRole("button", { name: "Toggle Boards" })).toBeNull();
    expect(screen.getByRole("link", { name: "Tide Line" }).getAttribute("href")).toBe("/tide");
    expect(screen.getByRole("link", { name: "Help" }).getAttribute("href")).toBe("/help");
    expect(screen.getByText("Sora Ito")).toBeTruthy();
    expect(groupLabels()).toEqual(["Work", "Projects"]);
    expect(screen.queryByText("Moonlit Ronin")).toBeNull();
  });

  it("draws the sample's menus whole by default: every series item, More, every account item", async () => {
    render(<Page />);
    expect(groupLabels()).toEqual(["Studio", "Series"]);
    expect(screen.getByRole("button", { name: "More" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "More for Moonlit Ronin" }));
    const projectMenu = await screen.findByRole("menu");
    expect(menuItems(projectMenu)).toEqual(["View Series", "Share Series", "Delete Series"]);
    fireEvent.keyDown(projectMenu, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: /Hana Mori/ }));
    const userMenu = await screen.findByRole("menu", {}, { timeout: 2000 });
    expect(menuItems(userMenu)).toEqual([
      "Upgrade to Pro",
      "Account",
      "Billing",
      "Notifications",
      "Log out",
    ]);
  });

  it("hides the series group and the secondary links when their arrays are empty", () => {
    render(shell({ projects: [], navSecondary: [] }));
    expect(groupLabels()).toEqual(["Studio"]);
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Support" })).toBeNull();
  });

  it("draws no series menu and no More row for your projects without handlers", () => {
    render(shell({ projects }));
    expect(screen.getByRole("link", { name: "Comet Run" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /More for/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
  });

  it("runs View, Share and Delete each with the project its menu was opened from, and More", async () => {
    const onView = vi.fn();
    const onShare = vi.fn();
    const onDelete = vi.fn();
    const onMore = vi.fn();
    render(shell({ projects, projectActions: { onView, onShare, onDelete, onMore } }));
    const cases = [
      [onView, "View Series", projects[0]],
      [onShare, "Share Series", projects[1]],
      [onDelete, "Delete Series", projects[0]],
    ] as const;
    for (const [handler, name, project] of cases) {
      fireEvent.click(screen.getByRole("button", { name: `More for ${project.name}` }));
      fireEvent.click(await screen.findByRole("menuitem", { name }));
      expect(handler, name).toHaveBeenCalledTimes(1);
      expect(handler, name).toHaveBeenCalledWith(project);
    }
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it("draws only the series items given a handler, the separator only before Delete", async () => {
    render(shell({ projects, projectActions: { onShare: vi.fn() } }));
    fireEvent.click(screen.getByRole("button", { name: "More for Comet Run" }));
    const menu = await screen.findByRole("menu");
    expect(menuItems(menu)).toEqual(["Share Series"]);
    expect(menu.querySelector('[data-slot="dropdown-menu-separator"]')).toBeNull();
  });

  it("draws only the account items given a handler, and runs them", async () => {
    const onAccount = vi.fn();
    const onLogout = vi.fn();
    render(shell({ user, userActions: { onAccount, onLogout } }));
    fireEvent.click(screen.getByRole("button", { name: /Sora Ito/ }));
    const menu = await screen.findByRole("menu");
    expect(menuItems(menu)).toEqual(["Account", "Log out"]);
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Log out" }));
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(onAccount).not.toHaveBeenCalled();
  });

  it("shows your user as a plain row without a menu when no account item has a handler", async () => {
    render(shell({ user }));
    expect(screen.getByText("Sora Ito")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Sora Ito/ })).toBeNull();
    cleanup();
    await expectNoA11yViolations(shell({ user }));
  });

  it("follows changed projects, user and breadcrumbs", () => {
    const { rerender } = render(shell({ projects, user }));
    rerender(
      shell({
        projects: [{ name: "Night Bus", url: "/bus", icon: <span /> }],
        user: { ...user, name: "Mio Hara" },
      }),
    );
    expect(screen.getByRole("link", { name: "Night Bus" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Comet Run" })).toBeNull();
    expect(screen.getByText("Mio Hara")).toBeTruthy();
    const header = (breadcrumbs: React.ComponentProps<typeof SiteHeader>["breadcrumbs"]) => (
      <SidebarProvider>
        <SiteHeader breadcrumbs={breadcrumbs} />
      </SidebarProvider>
    );
    cleanup();
    const view = render(header([{ title: "Inks" }]));
    view.rerender(header([{ title: "Tones" }]));
    const crumbs = screen.getByRole("navigation", { name: "breadcrumb" });
    expect(within(crumbs).getByText("Tones").getAttribute("aria-current")).toBe("page");
    expect(within(crumbs).queryByText("Inks")).toBeNull();
  });

  it("names the search and hands onSearch the query instead of submitting", () => {
    const onSearch = vi.fn();
    render(
      <SidebarProvider>
        <SiteHeader searchLabel="Search files" searchPlaceholder="Find…" onSearch={onSearch} />
      </SidebarProvider>,
    );
    const form = screen.getByRole("form", { name: "Search files" });
    const field = within(form).getByRole("textbox", { name: "Search" });
    expect(field.getAttribute("placeholder")).toBe("Find…");
    fireEvent.change(field, { target: { value: "ronin" } });
    fireEvent.submit(form);
    expect(onSearch).toHaveBeenCalledWith("ronin");
  });

  it("draws the breadcrumb it is given, the last crumb the page, and none for an empty one", () => {
    const header = (breadcrumbs: React.ComponentProps<typeof SiteHeader>["breadcrumbs"]) => (
      <SidebarProvider>
        <SiteHeader breadcrumbs={breadcrumbs} />
      </SidebarProvider>
    );
    render(
      header([
        { title: "Comet Run", url: "/comet" },
        { title: "Chapter 2", url: "/comet/2" },
        { title: "Inks" },
      ]),
    );
    const crumbs = screen.getByRole("navigation", { name: "breadcrumb" });
    // The page is stock's disabled `role="link"` span, so only the steps before it have an href.
    expect([...crumbs.querySelectorAll("a[href]")].map((l) => l.getAttribute("href"))).toEqual([
      "/comet",
      "/comet/2",
    ]);
    expect(within(crumbs).getByText("Inks").getAttribute("aria-current")).toBe("page");
    cleanup();
    render(header([]));
    expect(screen.queryByRole("navigation", { name: "breadcrumb" })).toBeNull();
  });
});

describe("sidebar-16 files", () => {
  it("draws nothing of its own: no SVG, border, shadow or spot classes", () => {
    for (const file of ["page.tsx", ...COMPONENTS.map((name) => `components/${name}.tsx`)]) {
      expect(source(file), file).not.toMatch(/<svg|shadow-|border|text-spot|gradient/);
    }
  });

  it("keeps stock's client boundary and exports: a server page, client components", () => {
    expect(hasUseClientDirective(source("page.tsx"))).toBe(false);
    expect(source("page.tsx")).toContain('export const iframeHeight = "800px"');
    for (const name of COMPONENTS) {
      expect(hasUseClientDirective(source(`components/${name}.tsx`)), name).toBe(true);
    }
  });

  it("imports its components relatively, installed at their install paths", () => {
    expect(source("page.tsx")).toContain('from "./components/app-sidebar"');
    expect(source("page.tsx")).toContain('from "./components/site-header"');
    const installed = installedPageSource("sidebar-16");
    expect(installed).toContain('from "@/components/app-sidebar"');
    expect(installed).toContain('from "@/components/site-header"');
    expect(source("components/site-header.tsx")).toContain('from "./search-form"');
  });

  expectVariantsAccessible(import.meta.glob("./variants/*.tsx"));
});
