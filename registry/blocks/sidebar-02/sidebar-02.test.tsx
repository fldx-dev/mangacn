import { readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasUseClientDirective } from "@/lib/registry/client";
import { installedPageSource } from "@/lib/registry/page-source";
import { expectNoA11yViolations, expectVariantsAccessible } from "@/lib/test/axe";
import { SidebarProvider } from "@/registry/ui/sidebar/sidebar";
import type { AppSidebarProps, SidebarNavItem } from "./components/app-sidebar";
import { AppSidebar } from "./components/app-sidebar";
import Page from "./page";

const source = (file: string) => readFileSync(path.join(__dirname, file), "utf8");

const COMPONENTS = ["app-sidebar", "search-form", "version-switcher"];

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

describe("sidebar-02 page", () => {
  it("is a whole page: one main with one h1, the sidebar and the breadcrumb named navigation", () => {
    render(<Page />);
    const main = screen.getByRole("main");
    expect(main.getAttribute("data-slot")).toBe("sidebar-inset");
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(within(main).getByRole("heading", { level: 1 }).classList).toContain("font-display");
    const navs = screen.getAllByRole("navigation").map((nav) => nav.getAttribute("aria-label"));
    expect(navs).toEqual(["Handbook", "breadcrumb"]);
  });

  it("slides away with Ctrl+B and with the trigger, and comes back", () => {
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

  it("opens and closes each section from its label, all open from the start", () => {
    render(<Page />);
    const nav = screen.getByRole("navigation", { name: "Handbook" });
    for (const title of [
      "Getting started",
      "Make a chapter",
      "Reference",
      "The craft",
      "Community",
    ]) {
      const label = within(nav).getByRole("button", { name: title });
      expect(label.getAttribute("data-slot")).toBe("sidebar-group-label");
      expect(label.getAttribute("aria-expanded"), title).toBe("true");
    }
    const chapter = within(nav).getByRole("button", { name: "Make a chapter" });
    expect(within(nav).getByRole("link", { name: "Thumbnails" }).hasAttribute("data-active")).toBe(
      true,
    );
    fireEvent.click(chapter);
    expect(chapter.getAttribute("aria-expanded")).toBe("false");
    expect(within(nav).queryByRole("link", { name: "Thumbnails" })).toBeNull();
    fireEvent.click(chapter);
    expect(within(nav).getByRole("link", { name: "Thumbnails" })).toBeTruthy();
  });

  it("keeps the header on top as the page scrolls, over a storyboard of 24 panels", () => {
    render(<Page />);
    const header = screen.getByRole("main").querySelector("header") as HTMLElement;
    expect(header.classList.contains("sticky")).toBe(true);
    expect(header.querySelectorAll('[data-slot="separator"]')).toHaveLength(2);
    expect(screen.getByRole("main").querySelectorAll('[data-slot="panel"]')).toHaveLength(24);
  });

  it("has a labelled search field", () => {
    render(<Page />);
    const form = screen.getByRole("form", { name: "Search the handbook" });
    const search = within(form).getByLabelText("Search");
    expect(search.getAttribute("placeholder")).toBe("Search the handbook...");
  });

  it("switches the edition from the version menu", async () => {
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: /Studio Handbook/ }));
    const menu = await screen.findByRole("menu");
    fireEvent.click(within(menu).getByRole("menuitem", { name: /v2\.0\.0-beta1/ }));
    expect(await screen.findByRole("button", { name: /v2\.0\.0-beta1/ })).toBeTruthy();
  });

  it("is a phone's sheet below 768 px, closed until the trigger opens it", async () => {
    stubViewport(360);
    render(<Page />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(trigger());
    const sheet = await screen.findByRole("dialog", { name: "Sidebar" });
    expect(within(sheet).getByRole("link", { name: "Thumbnails" })).toBeTruthy();
  });

  it("has no axe violations as a whole page", async () => {
    await expectNoA11yViolations(<Page />);
  });
});

describe("sidebar-02 AppSidebar props", () => {
  const sections: SidebarNavItem[] = [
    {
      title: "Series",
      url: "/series",
      items: [
        { title: "Ongoing", url: "/series/ongoing" },
        { title: "Completed", url: "/series/completed" },
      ],
    },
    {
      title: "Help",
      url: "/help",
      items: [{ title: "Contact", url: "/help/contact", isActive: true }],
    },
  ];
  const shell = (props: AppSidebarProps) => (
    <SidebarProvider>
      <AppSidebar {...props} />
    </SidebarProvider>
  );

  it("draws the label, brand, editions and sections it is given", () => {
    render(
      shell({
        label: "Docs",
        brand: { name: "Ink Docs", logo: <span /> },
        versions: ["3.0", "3.1"],
        defaultVersion: "3.1",
        navMain: sections,
      }),
    );
    const nav = screen.getByRole("navigation", { name: "Docs" });
    expect(within(nav).getByRole("button", { name: /Ink Docs.*v3\.1/ })).toBeTruthy();
    for (const title of ["Series", "Help"]) {
      expect(within(nav).getByText(title)).toBeTruthy();
    }
    expect(within(nav).queryByText("Getting started")).toBeNull();
    expect(within(nav).getByRole("link", { name: "Ongoing" }).getAttribute("href")).toBe(
      "/series/ongoing",
    );
    expect(within(nav).getByRole("link", { name: "Contact" }).hasAttribute("data-active")).toBe(
      true,
    );
    expect(within(nav).getByRole("link", { name: "Ongoing" }).hasAttribute("data-active")).toBe(
      false,
    );
  });

  it("draws no edition menu without versions, and no section without navMain entries", () => {
    render(shell({ versions: [], navMain: [] }));
    const nav = screen.getByRole("navigation", { name: "Handbook" });
    expect(within(nav).queryByRole("button", { name: /Studio Handbook/ })).toBeNull();
    expect(nav.querySelector('[data-slot="sidebar-group-label"]')).toBeNull();
    expect(within(nav).queryByRole("link")).toBeNull();
  });

  it("runs onVersionChange with the edition chosen from the menu", async () => {
    const onVersionChange = vi.fn();
    render(shell({ onVersionChange }));
    fireEvent.click(screen.getByRole("button", { name: /Studio Handbook/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /v1\.1\.0-alpha/ }));
    expect(onVersionChange).toHaveBeenCalledExactlyOnceWith("1.1.0-alpha");
    expect(await screen.findByRole("button", { name: /v1\.1\.0-alpha/ })).toBeTruthy();
  });

  it("keeps the chosen edition in the versions it is given, loaded late or changed", async () => {
    const { rerender } = render(shell({ versions: [] }));
    expect(screen.queryByRole("button", { name: /Studio Handbook/ })).toBeNull();
    rerender(shell({ versions: ["1", "2"] }));
    fireEvent.click(screen.getByRole("button", { name: /Studio Handbook.*v1/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "v2" }));
    expect(await screen.findByRole("button", { name: /Studio Handbook.*v2/ })).toBeTruthy();
    // The chosen edition stays while it is listed, then falls back to defaultVersion or the first.
    rerender(shell({ versions: ["2", "3"] }));
    expect(screen.getByRole("button", { name: /Studio Handbook.*v2/ })).toBeTruthy();
    rerender(shell({ versions: ["3", "4"], defaultVersion: "4" }));
    expect(screen.getByRole("button", { name: /Studio Handbook.*v4/ })).toBeTruthy();
    rerender(shell({ versions: ["3"], defaultVersion: "4" }));
    expect(screen.getByRole("button", { name: /Studio Handbook.*v3/ })).toBeTruthy();
  });

  it("draws the search field for your navMain only with onSearch", () => {
    render(shell({ navMain: sections }));
    expect(screen.queryByRole("form", { name: "Search the handbook" })).toBeNull();
    expect(document.querySelector("#search")).toBeNull();
  });

  it("runs onSearch with the query, named and worded as it is given", () => {
    const onSearch = vi.fn();
    render(
      shell({
        navMain: sections,
        onSearch,
        searchLabel: "Search the docs",
        searchPlaceholder: "Find a page...",
      }),
    );
    const form = screen.getByRole("form", { name: "Search the docs" });
    const field = within(form).getByLabelText("Search");
    expect(field.getAttribute("placeholder")).toBe("Find a page...");
    fireEvent.change(field, { target: { value: "inks" } });
    fireEvent.submit(form);
    expect(onSearch).toHaveBeenCalledExactlyOnceWith("inks");
  });
});

describe("sidebar-02 files", () => {
  it("draws nothing of its own: no SVG, border, grey box, shadow or spot classes", () => {
    for (const file of ["page.tsx", ...COMPONENTS.map((name) => `components/${name}.tsx`)]) {
      expect(source(file), file).not.toMatch(/<svg|shadow-|border|bg-muted|text-spot|gradient/);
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
    expect(installedPageSource("sidebar-02")).toContain('from "@/components/app-sidebar"');
    const appSidebar = source("components/app-sidebar.tsx");
    for (const name of COMPONENTS.slice(1)) {
      expect(appSidebar).toMatch(new RegExp(`from "\\./${name}"`));
    }
  });

  expectVariantsAccessible(import.meta.glob("./variants/*.tsx"));
});
