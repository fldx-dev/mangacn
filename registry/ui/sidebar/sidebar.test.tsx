import type { BaseUIEvent } from "@base-ui/react/types";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expectVariantsAccessible } from "@/lib/test/axe";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "./sidebar";

// jsdom has no matchMedia, and useIsMobile reads window.innerWidth against it (as in
// registry/hooks/use-mobile.test.ts): a viewport stub that fires `change` like a browser does.
function stubViewport(width: number) {
  const listeners = new Set<() => void>();
  vi.stubGlobal("innerWidth", width);
  vi.stubGlobal("matchMedia", (query: string) => ({
    media: query,
    get matches() {
      return window.innerWidth < 768;
    },
    addEventListener: (type: string, listener: () => void) => {
      if (type === "change") listeners.add(listener);
    },
    removeEventListener: (type: string, listener: () => void) => {
      if (type === "change") listeners.delete(listener);
    },
  }));
  return {
    resize(to: number) {
      vi.stubGlobal("innerWidth", to);
      act(() => {
        for (const listener of listeners) listener();
      });
    },
  };
}

beforeEach(() => {
  stubViewport(1280);
  // biome-ignore lint/suspicious/noDocumentCookie: clears the cookie stock writes, between tests.
  document.cookie = "sidebar_state=; path=/; max-age=0";
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function State() {
  const { state, open, openMobile, isMobile } = useSidebar();
  return (
    <output data-testid="state">{`${state} ${open} ${openMobile} ${isMobile ? "phone" : "desk"}`}</output>
  );
}

function Shell({
  provider,
  sidebar,
}: {
  provider?: Omit<React.ComponentProps<typeof SidebarProvider>, "children">;
  sidebar?: React.ComponentProps<typeof Sidebar>;
}) {
  return (
    <SidebarProvider {...provider}>
      <Sidebar {...sidebar}>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Library</SidebarGroupLabel>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton isActive>Home</SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        </SidebarContent>
        <SidebarRail />
      </Sidebar>
      <div>
        <SidebarTrigger />
        <State />
      </div>
    </SidebarProvider>
  );
}

// A client router's link: calls the onClick it is given, then prevents the default to navigate
// itself (next/link's order).
function RouterLink({ href, onClick, ...props }: React.ComponentProps<"a">) {
  return (
    <a
      href={href}
      onClick={(event) => {
        onClick?.(event);
        event.preventDefault();
      }}
      {...props}
    />
  );
}

function Menu({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarContent>
          <SidebarMenu>{children}</SidebarMenu>
        </SidebarContent>
      </Sidebar>
      <SidebarTrigger />
      <State />
    </SidebarProvider>
  );
}

const state = () => screen.getByTestId("state").textContent;
const triggerButton = () =>
  document.querySelector<HTMLElement>('[data-slot="sidebar-trigger"]') as HTMLElement;
const sidebarRoot = () => document.querySelector<HTMLElement>('[data-slot="sidebar"]');

describe("Sidebar", () => {
  it("keeps stock's slots and data attributes on the desktop rail", () => {
    render(<Shell />);
    const root = sidebarRoot();
    expect(root?.dataset.state).toBe("expanded");
    expect(root?.dataset.variant).toBe("sidebar");
    expect(root?.dataset.side).toBe("left");
    for (const slot of ["sidebar-wrapper", "sidebar-gap", "sidebar-container", "sidebar-inner"]) {
      expect(document.querySelector(`[data-slot="${slot}"]`), slot).not.toBeNull();
    }
    const trigger = triggerButton();
    expect(trigger.dataset.slot).toBe("sidebar-trigger");
    expect(state()).toBe("expanded true false desk");
  });

  it("collapses and expands by its trigger", () => {
    render(<Shell />);
    const trigger = triggerButton();
    fireEvent.click(trigger);
    expect(sidebarRoot()?.dataset.state).toBe("collapsed");
    expect(sidebarRoot()?.dataset.collapsible).toBe("offcanvas");
    fireEvent.click(trigger);
    expect(sidebarRoot()?.dataset.state).toBe("expanded");
    expect(sidebarRoot()?.dataset.collapsible).toBe("");
  });

  it("collapses by Ctrl+B and Cmd+B, and ignores a plain b", () => {
    render(<Shell sidebar={{ collapsible: "icon" }} />);
    fireEvent.keyDown(window, { key: "b" });
    expect(state()).toBe("expanded true false desk");
    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    expect(sidebarRoot()?.dataset.state).toBe("collapsed");
    expect(sidebarRoot()?.dataset.collapsible).toBe("icon");
    fireEvent.keyDown(window, { key: "b", metaKey: true });
    expect(sidebarRoot()?.dataset.state).toBe("expanded");
  });

  it("keeps stock's state: the sidebar_state cookie, defaultOpen and a controlled open", () => {
    const { unmount } = render(<Shell provider={{ defaultOpen: false }} />);
    expect(state()).toBe("collapsed false false desk");
    fireEvent.click(triggerButton());
    expect(document.cookie).toContain("sidebar_state=true");
    fireEvent.click(triggerButton());
    expect(document.cookie).toContain("sidebar_state=false");
    unmount();

    const onOpenChange = vi.fn();
    render(<Shell provider={{ open: true, onOpenChange }} />);
    fireEvent.click(triggerButton());
    expect(onOpenChange).toHaveBeenCalledWith(false);
    // Controlled: nothing changes until the owner passes the new value.
    expect(state()).toBe("expanded true false desk");
  });

  it("is mangacn's sheet on a phone, opened by the trigger and the shortcut", async () => {
    stubViewport(375);
    render(<Shell />);
    await act(async () => {});
    expect(state()).toBe("expanded true false phone");
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(triggerButton());
    await act(async () => {});
    const sheet = screen.getByRole("dialog");
    expect(sheet.dataset.slot).toBe("sidebar");
    expect(sheet.dataset.mobile).toBe("true");
    expect(sheet.dataset.side).toBe("left");
    // mangacn's sheet: one heavy hand-drawn edge, an ink overlay.
    expect(
      sheet.querySelector(':scope > [data-slot="ink-frame"]')?.getAttribute("data-shape"),
    ).toBe("line");
    expect(document.querySelector('[data-slot="sheet-overlay"]')?.className).toContain("bg-ink/70");
    expect(screen.getByText("Library")).toBeTruthy();
    // The desktop state is untouched: the shortcut toggles the sheet on a phone.
    expect(state()).toBe("expanded true true phone");
    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    await act(async () => {});
    expect(state()).toBe("expanded true false phone");
  });

  describe("closes the phone sheet when a menu link navigates", () => {
    async function openSheet(ui: React.ReactElement, width = 375) {
      stubViewport(width);
      render(ui);
      await act(async () => {});
      fireEvent.click(triggerButton());
      await act(async () => {});
    }

    const isOpen = () => state()?.split(" ")[2] === "true";

    it.each([
      [
        "a menu link",
        "Home",
        <SidebarMenuButton key="home" render={<a href="#home" />}>
          Home
        </SidebarMenuButton>,
      ],
      [
        "a router link",
        "Router",
        <SidebarMenuButton key="router" render={<RouterLink href="#router" />}>
          Router
        </SidebarMenuButton>,
      ],
      [
        "a menu link with a tooltip",
        "Tip",
        <SidebarMenuButton key="tip" tooltip="Tip" render={<a href="#tip" />}>
          Tip
        </SidebarMenuButton>,
      ],
      [
        "a sub-menu link",
        "Chapter 12",
        <SidebarMenuSub key="sub">
          <SidebarMenuSubItem>
            <SidebarMenuSubButton href="#c12">Chapter 12</SidebarMenuSubButton>
          </SidebarMenuSubItem>
        </SidebarMenuSub>,
      ],
    ])("closes on %s", async (_, name, link) => {
      await openSheet(<Menu>{link}</Menu>);
      expect(isOpen()).toBe(true);
      fireEvent.click(screen.getByRole("link", { name }));
      await act(async () => {});
      expect(isOpen()).toBe(false);
    });

    async function clickKeepsOpen(link: React.ReactElement, init?: MouseEventInit) {
      await openSheet(<Menu>{link}</Menu>);
      expect(isOpen()).toBe(true);
      fireEvent.click(
        document.querySelector('[data-slot="sidebar-menu-button"]') as HTMLElement,
        init,
      );
      await act(async () => {});
      expect(isOpen()).toBe(true);
    }

    it.each([
      ["a ctrl-click", { ctrlKey: true }],
      ["a meta-click", { metaKey: true }],
      ["a shift-click", { shiftKey: true }],
      ["an alt-click", { altKey: true }],
      ["a middle click", { button: 1 }],
    ])("stays open on %s", async (_, init) => {
      await clickKeepsOpen(
        <SidebarMenuButton render={<a href="#home" />}>Home</SidebarMenuButton>,
        init,
      );
    });

    it("stays open on a new-tab link", async () => {
      await clickKeepsOpen(
        <SidebarMenuButton render={<a href="#tab" target="_blank" rel="noreferrer" />}>
          Tab
        </SidebarMenuButton>,
      );
    });

    it("stays open on a download link", async () => {
      await clickKeepsOpen(
        <SidebarMenuButton render={<a href="#file" download />}>File</SidebarMenuButton>,
      );
    });

    it("stays open when the link's onClick prevents the default", async () => {
      await clickKeepsOpen(
        <SidebarMenuButton
          render={<RouterLink href="#kept" />}
          onClick={(event) => event.preventDefault()}
        >
          Kept
        </SidebarMenuButton>,
      );
    });

    it("stays open on a menu button that is not a link", async () => {
      await clickKeepsOpen(<SidebarMenuButton>Filter</SidebarMenuButton>);
    });

    it("stays open when the link's onClick calls preventBaseUIHandler", async () => {
      await clickKeepsOpen(
        <SidebarMenuButton
          render={<RouterLink href="#keep" />}
          onClick={(event: BaseUIEvent<React.MouseEvent<HTMLButtonElement>>) =>
            event.preventBaseUIHandler()
          }
        >
          Keep
        </SidebarMenuButton>,
      );
    });

    it("leaves the desktop sidebar alone", () => {
      render(
        <Menu>
          <SidebarMenuButton render={<a href="#home" />}>Home</SidebarMenuButton>
        </Menu>,
      );
      fireEvent.click(screen.getByRole("link", { name: "Home" }));
      expect(state()).toBe("expanded true false desk");
      expect(sidebarRoot()?.dataset.state).toBe("expanded");
    });
  });

  it("swaps the rail for the sheet when the viewport crosses the breakpoint", async () => {
    const viewport = stubViewport(1024);
    render(<Shell />);
    expect(document.querySelector('[data-slot="sidebar-container"]')).not.toBeNull();
    viewport.resize(500);
    await act(async () => {});
    expect(document.querySelector('[data-slot="sidebar-container"]')).toBeNull();
    expect(state()).toBe("expanded true false phone");
  });

  it("draws one hand-drawn rule on the inner edge instead of a border", () => {
    render(<Shell />);
    const container = document.querySelector('[data-slot="sidebar-container"]');
    expect(container?.className).not.toMatch(/(^|\s|:)border-[lr](\s|$)/);
    const frames = container?.querySelectorAll(':scope > [data-slot="ink-frame"]');
    expect(frames).toHaveLength(1);
    expect(frames?.[0].getAttribute("data-shape")).toBe("line");
    expect(frames?.[0].className).toContain("group-data-[side=left]:right-0");
  });

  it("makes SidebarRail a hand-drawn rule, heavy under the pointer", () => {
    render(<Shell />);
    const rail = document.querySelector('[data-slot="sidebar-rail"]');
    expect(rail?.getAttribute("aria-label")).toBe("Toggle Sidebar");
    const rule = rail?.querySelector('[data-slot="ink-frame"]');
    expect(rule?.getAttribute("data-shape")).toBe("line");
    expect(rule?.className).toContain("[--outline-width:var(--outline-width-heavy)]");
    expect(rule?.className).toContain("group-hover/sidebar-rail:opacity-100");
    fireEvent.click(rail as Element);
    expect(sidebarRoot()?.dataset.state).toBe("collapsed");
  });

  it("makes variant=floating a heavy-outlined paper card, with no ring or shadow", () => {
    render(<Shell sidebar={{ variant: "floating" }} />);
    const container = document.querySelector('[data-slot="sidebar-container"]');
    const frames = container?.querySelectorAll(':scope > [data-slot="ink-frame"]');
    expect(frames).toHaveLength(1);
    expect(frames?.[0].getAttribute("data-shape")).toBe("rect");
    expect(frames?.[0].getAttribute("data-fill")).toBe("paper");
    expect(frames?.[0].className).toContain("[--outline-width:var(--outline-width-heavy)]");
    expect(frames?.[0].className).toContain("[--paper:var(--sidebar)]");
    const inner = document.querySelector('[data-slot="sidebar-inner"]');
    expect(inner?.className).not.toMatch(/shadow-|ring-1/);
  });

  it("makes variant=inset's page a heavy-outlined paper card on desktop", () => {
    render(
      <SidebarProvider>
        <Sidebar variant="inset">
          <SidebarContent />
        </Sidebar>
        <SidebarInset>Page</SidebarInset>
      </SidebarProvider>,
    );
    // The sidebar itself draws no frame and no rule; the page carries the card.
    const container = document.querySelector('[data-slot="sidebar-container"]');
    expect(container?.querySelector(':scope > [data-slot="ink-frame"]')).toBeNull();
    const page = screen.getByRole("main");
    expect(page.dataset.slot).toBe("sidebar-inset");
    expect(page.className).not.toMatch(/shadow-/);
    const card = page.querySelector(':scope > [data-slot="ink-frame"]');
    expect(card?.getAttribute("data-fill")).toBe("paper");
    expect(card?.className).toContain("md:group-has-data-[variant=inset]/sidebar-wrapper:block");
    expect(card?.className).toContain("[--outline-width:var(--outline-width-heavy)]");
    expect(page.textContent).toBe("Page");
  });

  it("sets group labels in the display face", () => {
    render(<Shell />);
    const label = screen.getByText("Library");
    expect(label.dataset.slot).toBe("sidebar-group-label");
    expect(label.className).toContain("font-display");
  });

  it("fills the active menu button with ink and hovers the rest on tone-1", () => {
    render(
      <SidebarProvider>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton isActive render={<a href="#home" />}>
              <span>Home</span>
            </SidebarMenuButton>
            <SidebarMenuAction aria-label="More">+</SidebarMenuAction>
            <SidebarMenuBadge>12</SidebarMenuBadge>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg">
              <span>History</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarProvider>,
    );
    const active = screen.getByRole("link", { name: "Home" });
    expect(active.dataset.slot).toBe("sidebar-menu-button");
    expect(active.hasAttribute("data-active")).toBe(true);
    const fill = active.querySelector(':scope > [data-slot="ink-frame"]');
    expect(fill?.getAttribute("data-fill")).toBe("ink");
    expect(fill?.className).toContain("[--ink:var(--sidebar-primary)]");
    expect(active.className).toContain("data-active:text-sidebar-primary-foreground");
    // The label still truncates, the frame does not.
    expect(active.className).toContain("[&>span:last-child:not([data-slot=ink-frame])]:truncate");

    const idle = screen.getByRole("button", { name: "History" });
    expect(idle.dataset.size).toBe("lg");
    expect(idle.querySelector('[data-slot="ink-frame"]')).toBeNull();
    expect(idle.className).toContain("hover:bg-sidebar-accent");

    // Text over the ink reads in paper.
    expect(screen.getByText("12").className).toContain(
      "peer-data-active/menu-button:text-sidebar-primary-foreground",
    );
    expect(screen.getByRole("button", { name: "More" }).className).toContain(
      "peer-data-active/menu-button:text-sidebar-primary-foreground",
    );
  });

  it("outlines variant=outline in a paper frame instead of a shadow ring", () => {
    render(
      <SidebarProvider>
        <SidebarMenuButton variant="outline">Search</SidebarMenuButton>
      </SidebarProvider>,
    );
    const button = screen.getByRole("button", { name: "Search" });
    expect(button.className).not.toMatch(/shadow-/);
    expect(
      button.querySelector(':scope > [data-slot="ink-frame"]')?.getAttribute("data-fill"),
    ).toBe("paper");
  });

  it("halftones disabled menu buttons instead of fading them", () => {
    render(
      <SidebarProvider>
        <SidebarMenuButton disabled>Locked</SidebarMenuButton>
      </SidebarProvider>,
    );
    const className = screen.getByRole("button", { name: "Locked" }).className;
    expect(className).toContain("disabled:halftone-light");
    expect(className).not.toContain("disabled:opacity-50");
  });

  it("draws the sub-menu guide as a hand-drawn rule outside the list's items", () => {
    render(
      <SidebarProvider>
        <SidebarMenuSub>
          <SidebarMenuSubItem>
            <SidebarMenuSubButton href="#c12" isActive>
              Chapter 12
            </SidebarMenuSubButton>
          </SidebarMenuSubItem>
          <SidebarMenuSubItem>
            <SidebarMenuSubButton href="#c13">Chapter 13</SidebarMenuSubButton>
          </SidebarMenuSubItem>
        </SidebarMenuSub>
      </SidebarProvider>,
    );
    const list = screen.getByRole("list");
    expect(list.className).not.toContain("border-l");
    const rule = list.querySelector(':scope > [data-slot="ink-frame"]');
    expect(rule?.tagName).toBe("LI");
    expect(rule?.getAttribute("role")).toBe("presentation");
    expect(rule?.getAttribute("aria-hidden")).toBe("true");
    expect(rule?.getAttribute("data-shape")).toBe("line");
    // Only the two chapters are list items.
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    const chapter = screen.getByRole("link", { name: "Chapter 12" });
    expect(chapter.dataset.slot).toBe("sidebar-menu-sub-button");
    expect(
      chapter.querySelector(':scope > [data-slot="ink-frame"]')?.getAttribute("data-fill"),
    ).toBe("ink");
    expect(
      screen.getByRole("link", { name: "Chapter 13" }).querySelector("[data-slot]"),
    ).toBeNull();
  });

  it("pencils the menu skeleton with mangacn's skeleton", () => {
    render(
      <SidebarProvider>
        <SidebarMenuSkeleton showIcon />
      </SidebarProvider>,
    );
    const row = document.querySelector('[data-slot="sidebar-menu-skeleton"]');
    const bones = row?.querySelectorAll('[data-slot="skeleton"]');
    expect(bones).toHaveLength(2);
    expect(bones?.[1].querySelector('[data-slot="ink-frame"]')?.getAttribute("data-fill")).toBe(
      "hatch",
    );
  });

  it("throws outside a provider, like stock", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<SidebarTrigger />)).toThrow(
      "useSidebar must be used within a SidebarProvider.",
    );
  });

  expectVariantsAccessible(import.meta.glob("./variants/*.tsx"), {
    setup: () => stubViewport(1280),
  });
});
