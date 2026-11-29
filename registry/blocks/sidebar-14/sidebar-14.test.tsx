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

describe("sidebar-14 page", () => {
  it("is a whole page: one main with one h1, the sidebar and the breadcrumb named navigation", () => {
    render(<Page />);
    const main = screen.getByRole("main");
    expect(main.getAttribute("data-slot")).toBe("sidebar-inset");
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(within(main).getByRole("heading", { level: 1 }).classList).toContain("font-display");
    const navs = screen.getAllByRole("navigation").map((nav) => nav.getAttribute("aria-label"));
    expect(navs).toEqual(["breadcrumb", "Table of contents"]);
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

  it("sits on the right, its trigger turned to face it", () => {
    render(<Page />);
    expect(sidebar().getAttribute("data-side")).toBe("right");
    expect(trigger().classList.contains("rotate-180")).toBe(true);
    const main = screen.getByRole("main");
    expect(main.compareDocumentPosition(sidebar()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("lists each section's pages in a submenu, Thumbnails the current page", () => {
    render(<Page />);
    const nav = screen.getByRole("navigation", { name: "Table of contents" });
    expect(within(nav).getByText("Table of Contents").getAttribute("data-slot")).toBe(
      "sidebar-group-label",
    );
    const subs = nav.querySelectorAll('[data-slot="sidebar-menu-sub"]');
    expect(subs).toHaveLength(5);
    const chapter = within(nav).getByRole("link", { name: "Make a chapter" });
    const pages = chapter.closest("li")?.querySelector('[data-slot="sidebar-menu-sub"]');
    expect(within(pages as HTMLElement).getAllByRole("link")).toHaveLength(12);
    expect(within(nav).getByRole("link", { name: "Thumbnails" }).hasAttribute("data-active")).toBe(
      true,
    );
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

describe("sidebar-14 data", () => {
  const shell = (props: React.ComponentProps<typeof AppSidebar>) => (
    <SidebarProvider>
      <AppSidebar {...props} />
    </SidebarProvider>
  );
  const navMain = [
    {
      title: "Guide",
      url: "/guide",
      items: [
        { title: "Install", url: "/guide/install" },
        { title: "Usage", url: "/guide/usage", isActive: true },
      ],
    },
    { title: "FAQ", url: "/faq" },
  ];

  it("draws the label, sections, pages and group label it is given, marking the current page", () => {
    render(shell({ label: "Docs", navMain, navMainLabel: "Contents" }));
    const nav = screen.getByRole("navigation", { name: "Docs" });
    expect(nav.querySelector('[data-slot="sidebar-group-label"]')?.textContent).toBe("Contents");
    expect(within(nav).getByRole("link", { name: "Guide" }).getAttribute("href")).toBe("/guide");
    expect(within(nav).getByRole("link", { name: "Usage" }).getAttribute("data-active")).not.toBe(
      null,
    );
    expect(within(nav).getByRole("link", { name: "Install" }).hasAttribute("data-active")).toBe(
      false,
    );
    // A section without pages draws no submenu.
    expect(nav.querySelectorAll('[data-slot="sidebar-menu-sub"]')).toHaveLength(1);
    expect(within(nav).queryByRole("link", { name: "Thumbnails" })).toBeNull();
  });

  it("follows changed sections", () => {
    const { rerender } = render(shell({ navMain }));
    rerender(shell({ navMain: [{ title: "Changelog", url: "/changelog" }] }));
    expect(screen.getByRole("link", { name: "Changelog" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Guide" })).toBeNull();
  });

  it("hides the group when navMain is empty", () => {
    render(shell({ navMain: [] }));
    expect(document.querySelector('[data-slot="sidebar-group"]')).toBeNull();
    expect(screen.getByRole("navigation", { name: "Table of contents" })).toBeTruthy();
  });
});

describe("sidebar-14 files", () => {
  it("draws nothing of its own: no SVG, border, fill, shadow or spot classes", () => {
    for (const file of ["page.tsx", "components/app-sidebar.tsx"]) {
      expect(source(file), file).not.toMatch(/<svg|shadow-|border|bg-|text-spot|gradient/);
    }
  });

  it("is server-only, as stock's: no client directive in either file", () => {
    expect(hasUseClientDirective(source("page.tsx"))).toBe(false);
    expect(hasUseClientDirective(source("components/app-sidebar.tsx"))).toBe(false);
  });

  it("imports app-sidebar relatively, installed at its install path", () => {
    expect(source("page.tsx")).toContain('from "./components/app-sidebar"');
    expect(installedPageSource("sidebar-14")).toContain('from "@/components/app-sidebar"');
  });

  expectVariantsAccessible(import.meta.glob("./variants/*.tsx"));
});
