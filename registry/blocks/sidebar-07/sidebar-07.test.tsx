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
import { NavProjects } from "./components/nav-projects";
import { NavUser } from "./components/nav-user";
import Page from "./page";

const source = (file: string) => readFileSync(path.join(__dirname, file), "utf8");

const COMPONENTS = ["app-sidebar", "nav-main", "nav-projects", "nav-user", "team-switcher"];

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
/** The header's trigger; the rail on the sidebar's edge shares its name but not the tab order. */
const trigger = () => document.querySelector('[data-slot="sidebar-trigger"]') as HTMLElement;

describe("sidebar-07 page", () => {
  it("is a whole page: one main with one h1, the sidebar and the breadcrumb named navigation", () => {
    render(<Page />);
    const main = screen.getByRole("main");
    expect(main.getAttribute("data-slot")).toBe("sidebar-inset");
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(within(main).getByRole("heading", { level: 1 }).classList).toContain("font-display");
    const navs = screen.getAllByRole("navigation").map((nav) => nav.getAttribute("aria-label"));
    expect(navs).toEqual(["Studio", "breadcrumb"]);
  });

  it("collapses to icons with Ctrl+B and with the trigger, and opens again", () => {
    render(<Page />);
    expect(sidebar().getAttribute("data-state")).toBe("expanded");
    act(() => {
      fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    });
    expect(sidebar().getAttribute("data-state")).toBe("collapsed");
    expect(sidebar().getAttribute("data-collapsible")).toBe("icon");
    fireEvent.click(trigger());
    expect(sidebar().getAttribute("data-state")).toBe("expanded");
  });

  it("opens and closes a section: Series open from the start, Chapters closed", () => {
    render(<Page />);
    const series = screen.getByRole("button", { name: "Series" });
    const chapters = screen.getByRole("button", { name: "Chapters" });
    expect(series.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: "Ongoing" })).toBeTruthy();
    expect(chapters.getAttribute("aria-expanded")).toBe("false");
    // The current section is marked active, not only opened; the others are not.
    expect(series.hasAttribute("data-active")).toBe(true);
    expect(chapters.hasAttribute("data-active")).toBe(false);
    fireEvent.click(chapters);
    expect(chapters.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: "Drafts" })).toBeTruthy();
    fireEvent.click(series);
    expect(series.getAttribute("aria-expanded")).toBe("false");
  });

  it("switches the studio from the team menu", async () => {
    render(<Page />);
    const trigger = screen.getByRole("button", { name: /Inkpot Studio/ });
    fireEvent.click(trigger);
    const menu = await screen.findByRole("menu");
    fireEvent.click(within(menu).getByRole("menuitem", { name: /Night Owl Press/ }));
    expect(await screen.findByRole("button", { name: /Night Owl Press/ })).toBeTruthy();
  });

  it("shows the editor's initials while there is no photo", () => {
    render(<Page />);
    const user = screen.getByRole("button", { name: /Hana Mori/ });
    expect(user.querySelector('[data-slot="avatar-fallback"]')?.textContent).toBe("HM");
    expect(user.querySelector("img")).toBeNull();
  });

  it("names each series' menu by its series", () => {
    render(<Page />);
    for (const series of ["Moonlit Ronin", "Kitchen Spirits", "Starboard Academy"]) {
      expect(screen.getByRole("button", { name: `More for ${series}` })).toBeTruthy();
    }
  });

  it("is a phone's sheet below 768 px, closed until the trigger opens it", async () => {
    stubViewport(360);
    render(<Page />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(trigger());
    const sheet = await screen.findByRole("dialog", { name: "Sidebar" });
    expect(within(sheet).getByRole("button", { name: /Inkpot Studio/ })).toBeTruthy();
  });

  it("has no axe violations as a whole page", async () => {
    await expectNoA11yViolations(<Page />);
  });
});

describe("sidebar-07 AppSidebar props", () => {
  it("draws the teams, sections, projects, user and label it is given", () => {
    render(
      <SidebarProvider>
        <AppSidebar
          label="Workspace"
          teams={[{ name: "Ink Club", logo: <span />, plan: "Free" }]}
          navMain={[{ title: "Boards", url: "/boards", items: [{ title: "Week", url: "/w" }] }]}
          projects={[{ name: "Comet Run", url: "/comet", icon: <span /> }]}
          user={{ name: "Sora Ito", email: "sora@example.com", avatar: "" }}
        />
      </SidebarProvider>,
    );
    expect(screen.getByRole("navigation", { name: "Workspace" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Ink Club/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Boards" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Comet Run" }).getAttribute("href")).toBe("/comet");
    expect(screen.getByText("Sora Ito")).toBeTruthy();
    expect(screen.queryByText("Inkpot Studio")).toBeNull();
    expect(screen.queryByText("Hana Mori")).toBeNull();
  });

  it("keeps the active team in the teams it is given, loaded late or changed", async () => {
    const ink = { name: "Ink Club", logo: <span />, plan: "Free" };
    const owl = { name: "Owl Press", logo: <span />, plan: "Monthly" };
    const shell = (teams: (typeof ink)[]) => (
      <SidebarProvider>
        <AppSidebar teams={teams} />
      </SidebarProvider>
    );
    const { rerender } = render(shell([]));
    expect(screen.queryByRole("button", { name: /Ink Club/ })).toBeNull();
    rerender(shell([ink, owl]));
    fireEvent.click(screen.getByRole("button", { name: /Ink Club/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Owl Press/ }));
    expect(await screen.findByRole("button", { name: /Owl Press/ })).toBeTruthy();
    // The chosen team stays while it is listed, and falls back to the first once it is not.
    rerender(shell([owl, ink]));
    expect(screen.getByRole("button", { name: /Owl Press/ })).toBeTruthy();
    rerender(shell([ink]));
    expect(screen.getByRole("button", { name: /Ink Club/ })).toBeTruthy();
  });

  it("runs NavUser's onLogout and the other account actions from the menu", async () => {
    const actions = {
      onUpgrade: vi.fn(),
      onAccount: vi.fn(),
      onBilling: vi.fn(),
      onNotifications: vi.fn(),
      onLogout: vi.fn(),
    };
    render(
      <SidebarProvider>
        <AppSidebar userActions={actions} />
      </SidebarProvider>,
    );
    const items = {
      onUpgrade: "Upgrade to Pro",
      onAccount: "Account",
      onBilling: "Billing",
      onNotifications: "Notifications",
      onLogout: "Log out",
    } as const;
    for (const [handler, name] of Object.entries(items)) {
      fireEvent.click(screen.getByRole("button", { name: /Hana Mori/ }));
      fireEvent.click(await screen.findByRole("menuitem", { name }));
      expect(actions[handler as keyof typeof items], name).toHaveBeenCalledTimes(1);
    }
  });

  it("fires onLogout from NavUser on its own", async () => {
    const onLogout = vi.fn();
    render(
      <SidebarProvider>
        <NavUser
          user={{ name: "Sora Ito", email: "sora@example.com", avatar: "" }}
          onLogout={onLogout}
        />
      </SidebarProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Sora Ito/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Log out" }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});

describe("sidebar-07 controls", () => {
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

  it("draws the sample's menus whole by default: every project item, More, every account item", async () => {
    render(<Page />);
    expect(screen.getByText("Projects")).toBeTruthy();
    expect(screen.getByRole("button", { name: "More" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "More for Moonlit Ronin" }));
    const projectMenu = await screen.findByRole("menu");
    const projectItems = within(projectMenu)
      .getAllByRole("menuitem")
      .map((i) => i.textContent);
    expect(projectItems).toEqual(["View Project", "Share Project", "Delete Project"]);
    fireEvent.keyDown(projectMenu, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: /Hana Mori/ }));
    const userMenu = await screen.findByRole("menu", {}, { timeout: 2000 });
    const userItems = within(userMenu)
      .getAllByRole("menuitem")
      .map((i) => i.textContent);
    expect(userItems).toEqual(["Upgrade to Pro", "Account", "Billing", "Notifications", "Log out"]);
  });

  it("labels the projects group with NavProjects' label, Projects by default", () => {
    const groupLabel = () =>
      document.querySelector('[data-slot="sidebar-group-label"]')?.textContent;
    render(
      <SidebarProvider>
        <NavProjects projects={projects} label="Series" />
      </SidebarProvider>,
    );
    expect(groupLabel()).toBe("Series");
    cleanup();
    render(
      <SidebarProvider>
        <NavProjects projects={projects} />
      </SidebarProvider>,
    );
    expect(groupLabel()).toBe("Projects");
  });

  it("hides the Projects group when projects is empty", () => {
    render(shell({ projects: [] }));
    expect(screen.queryByText("Projects")).toBeNull();
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
  });

  it("draws no project menu and no More row for your projects without handlers", () => {
    render(shell({ projects }));
    expect(screen.getByRole("link", { name: "Comet Run" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /More for/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
  });

  it("draws only the project items given a handler, and runs them with their project", async () => {
    const onShare = vi.fn();
    const onDelete = vi.fn();
    render(shell({ projects, projectActions: { onShare, onDelete } }));
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "More for Tide Line" }));
    const menu = await screen.findByRole("menu");
    const items = within(menu)
      .getAllByRole("menuitem")
      .map((i) => i.textContent);
    expect(items).toEqual(["Share Project", "Delete Project"]);
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Delete Project" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith(projects[1]);
    expect(onShare).not.toHaveBeenCalled();
  });

  it("draws More only with onMore, and runs it", () => {
    const onMore = vi.fn();
    render(shell({ projects, projectActions: { onMore } }));
    expect(screen.queryByRole("button", { name: /More for/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it("draws only the account items given a handler", async () => {
    const onBilling = vi.fn();
    const onLogout = vi.fn();
    render(shell({ user, userActions: { onBilling, onLogout } }));
    fireEvent.click(screen.getByRole("button", { name: /Sora Ito/ }));
    const menu = await screen.findByRole("menu");
    const items = within(menu)
      .getAllByRole("menuitem")
      .map((i) => i.textContent);
    expect(items).toEqual(["Billing", "Log out"]);
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Billing" }));
    expect(onBilling).toHaveBeenCalledTimes(1);
  });

  it("shows your user without a menu when no account item has a handler", () => {
    render(shell({ user }));
    expect(screen.getByText("Sora Ito")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Sora Ito/ })).toBeNull();
  });

  it("labels the main navigation group with navMainLabel, Studio by default", () => {
    render(shell({ navMainLabel: "Workflow" }));
    expect(document.querySelector('[data-slot="sidebar-group-label"]')?.textContent).toBe(
      "Workflow",
    );
    cleanup();
    render(shell({}));
    expect(document.querySelector('[data-slot="sidebar-group-label"]')?.textContent).toBe("Studio");
  });

  it("runs View, Share and Delete each with the project its menu was opened from", async () => {
    const onView = vi.fn();
    const onShare = vi.fn();
    const onDelete = vi.fn();
    render(shell({ projects, projectActions: { onView, onShare, onDelete } }));
    const cases = [
      [onView, "View Project", projects[0]],
      [onShare, "Share Project", projects[1]],
      [onDelete, "Delete Project", projects[0]],
    ] as const;
    for (const [handler, name, project] of cases) {
      fireEvent.click(screen.getByRole("button", { name: `More for ${project.name}` }));
      fireEvent.click(await screen.findByRole("menuitem", { name }));
      expect(handler, name).toHaveBeenCalledTimes(1);
      expect(handler, name).toHaveBeenCalledWith(project);
    }
  });

  it("draws the project menu's separator only between View/Share and Delete", async () => {
    const separators = async (
      projectActions: React.ComponentProps<typeof AppSidebar>["projectActions"],
    ) => {
      render(shell({ projects, projectActions }));
      fireEvent.click(screen.getByRole("button", { name: "More for Comet Run" }));
      const menu = await screen.findByRole("menu");
      const count = menu.querySelectorAll('[data-slot="dropdown-menu-separator"]').length;
      cleanup();
      return count;
    };
    expect(await separators({ onView: vi.fn() })).toBe(0);
    expect(await separators({ onDelete: vi.fn() })).toBe(0);
    expect(await separators({ onView: vi.fn(), onDelete: vi.fn() })).toBe(1);
  });

  it("shows your user without a menu as a plain row: no hover or press feedback, no axe violations", async () => {
    render(shell({ user }));
    const row = screen.getByText("Sora Ito").closest('[data-slot="sidebar-menu-item"] > div');
    expect(row?.tagName).toBe("DIV");
    expect(row?.className).not.toMatch(/hover:|active:|focus-visible:/);
    expect(row?.hasAttribute("data-sidebar")).toBe(false);
    cleanup();
    await expectNoA11yViolations(shell({ user }));
  });

  it("names the user button in a tooltip when collapsed to icons", async () => {
    render(
      <SidebarProvider defaultOpen={false}>
        <AppSidebar />
      </SidebarProvider>,
    );
    const button = screen.getByRole("button", { name: /Hana Mori/ });
    fireEvent.pointerEnter(button, { pointerType: "mouse" });
    fireEvent.mouseEnter(button);
    fireEvent.mouseMove(button);
    const tip = await screen.findByText("Hana Mori", { selector: '[data-slot="tooltip-content"]' });
    expect(tip.hasAttribute("hidden")).toBe(false);
  });

  it("draws Add team by default and no ⌘ shortcut labels, as no keys are bound", async () => {
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: /Inkpot Studio/ }));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: "Add team" })).toBeTruthy();
    expect(menu.textContent).not.toContain("⌘");
    expect(menu.querySelector('[data-slot="dropdown-menu-shortcut"]')).toBeNull();
  });

  it("draws Add team for your teams only with onAddTeam, and runs it", async () => {
    const teams = [{ name: "Ink Club", logo: <span />, plan: "Free" }];
    render(shell({ teams }));
    fireEvent.click(screen.getByRole("button", { name: /Ink Club/ }));
    let menu = await screen.findByRole("menu");
    expect(within(menu).queryByRole("menuitem", { name: "Add team" })).toBeNull();
    expect(menu.querySelector('[data-slot="dropdown-menu-separator"]')).toBeNull();
    cleanup();
    const onAddTeam = vi.fn();
    render(shell({ teams, onAddTeam }));
    fireEvent.click(screen.getByRole("button", { name: /Ink Club/ }));
    menu = await screen.findByRole("menu");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Add team" }));
    expect(onAddTeam).toHaveBeenCalledTimes(1);
  });

  it("names the team switcher in a tooltip when collapsed to icons", async () => {
    render(
      <SidebarProvider defaultOpen={false}>
        <AppSidebar />
      </SidebarProvider>,
    );
    const button = screen.getByRole("button", { name: /Inkpot Studio/ });
    fireEvent.pointerEnter(button, { pointerType: "mouse" });
    fireEvent.mouseEnter(button);
    fireEvent.mouseMove(button);
    const tip = await screen.findByText("Inkpot Studio", {
      selector: '[data-slot="tooltip-content"]',
    });
    expect(tip.hasAttribute("hidden")).toBe(false);
  });
});

describe("sidebar-07 files", () => {
  it("draws nothing of its own: no SVG, border, fill, shadow or spot classes", () => {
    for (const file of ["page.tsx", ...COMPONENTS.map((name) => `components/${name}.tsx`)]) {
      expect(source(file), file).not.toMatch(/<svg|shadow-|border|bg-|text-spot|gradient/);
    }
  });

  it("keeps stock's client boundary: a server page, client components", () => {
    expect(hasUseClientDirective(source("page.tsx"))).toBe(false);
    for (const name of COMPONENTS) {
      expect(hasUseClientDirective(source(`components/${name}.tsx`)), name).toBe(true);
    }
  });

  it("imports app-sidebar relatively, installed at its install path; the parts relatively", () => {
    expect(source("page.tsx")).toContain('from "./components/app-sidebar"');
    expect(installedPageSource("sidebar-07")).toContain('from "@/components/app-sidebar"');
    const appSidebar = source("components/app-sidebar.tsx");
    for (const name of COMPONENTS.slice(1)) {
      expect(appSidebar).toMatch(new RegExp(`from "\\./${name}"`));
    }
  });

  expectVariantsAccessible(import.meta.glob("./variants/*.tsx"));
});
