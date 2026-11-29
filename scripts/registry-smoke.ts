/**
 * Smoke-installs every built registry item into a throwaway Next.js + shadcn project,
 * then typechecks and builds that project. See SPEC-registry-core §7. The build prerenders
 * `app/smoke/<category>/page.tsx`, each item's default variant at install paths, under
 * `cacheComponents` (scripts/registry-smoke-pages.ts, SPEC-components-8 §4.1); with `--only` or
 * `--changed`, only the named items' variants.
 *
 * Usage: pnpm registry:build && pnpm registry:smoke
 *
 * Every item is the CI default (Linux, ~2 min). Locally on Windows each install takes
 * 30–40 s, so narrow the set while iterating:
 *   --only=badge,card   the named items (plus `ink-frame` and their registry dependencies)
 *   --changed           the items whose folders differ from origin/main (plus the same);
 *                       exits 0 with a note when nothing under registry/ changed, and
 *                       falls back to every item when the catalog, the smoke script or
 *                       lib/registry changed, and adds the Installation page's first
 *                       install (theme, ink-frame, speech-bubble) when
 *                       lib/docs/install-command.ts changed
 * Blocks (`registry:block`) and hooks (`registry:hook`, in `hooks/`) must leave every file of
 * their `files[]` at its target; `--changed` selects a hook when `registry/hooks/<name>.*` changed,
 * or a lib file it ships (`registry/hooks/lib/<file>`).
 * The stock pre-install + overwrite check runs only when button, card and dialog are all
 * in the set. Each one-command check (a fresh project per command, ONE_COMMANDS) runs with
 * every item, or when the set names all of its items (`--only=pagination`).
 *
 * Create codes (Task C3), instead of the items:
 *   --create=<code>          runs the new Next.js project command exactly as
 *                            lib/create/commands.ts prints it (the origin pointed at this
 *                            server, which answers /r/create/* as app/r/create does), checks the
 *                            look, pen and screentone in globals.css, typechecks and builds; then
 *                            the existing-project command over a project that has the default
 *                            theme, and the same checks
 *   --create=<code> --vite   the new Vite project command instead, then `pnpm run build`
 */
import { type ChildProcess, execFileSync, type SpawnOptions, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { decode } from "../lib/create/code";
import { baseValues } from "../lib/create/colours";
import { createCommands, PROJECT_NAME } from "../lib/create/commands";
import {
  type CreateConfig,
  PEN_RANGES,
  PEN_TOKENS,
  SCREENTONE_RANGES,
  SCREENTONE_TOKENS,
} from "../lib/create/config";
import { DIALOGUE_FACES, DISPLAY_FACES } from "../lib/create/fonts";
import { fontItemUrls, VITE_FONT_SANS } from "../lib/create/items";
import { kitItems } from "../lib/create/kits";
import { createAnswer, fontAnswer } from "../lib/create/serve";
import { SETUP_ITEMS, setCommand } from "../lib/docs/install-command";
import { loadRegistry, mangacnItemName, REGISTRY_URL } from "../lib/registry/index";
import { installTarget } from "../lib/registry/install-target";
import { loadPresets } from "../lib/registry/theme-preset-items";
import { VARIANT_INDEX_FILE } from "../lib/registry/variant-items";
import {
  copyVariant,
  readRepoFile,
  smokeEntries,
  smokePageFiles,
  variantFile,
  writeProjectFile,
} from "./registry-smoke-pages";

/** create-next-app at the site's own Next.js version (package.json pins it exactly). */
const NEXT_VERSION = (
  JSON.parse(readFileSync(path.resolve("package.json"), "utf8")) as {
    dependencies: { next: string };
  }
).dependencies.next;
const SHADCN_VERSION = "4.23.0";
/** Overall budget: setup plus a minute per item (`pnpm dlx shadcn add` takes ~40 s on Windows). */
const BASE_TIMEOUT_MS = 6 * 60 * 1000;
const PER_ITEM_TIMEOUT_MS = 60 * 1000;
const isWindows = process.platform === "win32";

// pnpm runs package scripts from the repo root.
const outputDir = path.resolve("public", "r");

/**
 * Attribution comment of every restyled primitive (registry/ui/README.md, recipe 1). It sits
 * right after the imports: `shadcn add` drops anything above a file's first statement.
 */
const ATTRIBUTION = "// Based on shadcn/ui ";
const attribution = (name: string) => `${ATTRIBUTION}${name} (MIT, https://ui.shadcn.com)`;

/** A built catalog entry as the smoke reads it from public/r/registry.json. */
interface CatalogItem {
  name: string;
  type?: string;
  registryDependencies?: string[];
  files?: { path: string; type: string; target?: string }[];
}

/** Item types whose every file is checked at its install target after the adds. */
const LANDING_TYPES = ["registry:block", "registry:hook", "registry:example"];

/**
 * Every file a block or a hook lists in `files[]` must land at its target: a block's
 * `@components/blocks/<name>/<file>` → `components/blocks/<name>/<file>` (a block ships several
 * files, and a missing target makes the CLI flatten them into `components/`, SPEC-components-3
 * §3, §7); a page block's route at `app/(mangacn-examples)/examples/<name>/page.tsx` and its
 * components'
 * `@components/<file>` → `components/<file>`; a hook's `@hooks/<name>.ts` → `hooks/<name>.ts`,
 * where the items that declare it import it from (SPEC-components-4 §4); a variant's
 * `@components/c-<component>-<n>.tsx` → `components/c-<component>-<n>.tsx` (SPEC-components-10).
 */
function landingProblems(project: string, items: CatalogItem[]): string[] {
  return items
    .filter((item) => LANDING_TYPES.includes(item.type ?? ""))
    .flatMap((item) =>
      (item.files ?? [])
        .map(installTarget)
        .filter((file) => !existsSync(path.join(project, file)))
        .map((file) => `${item.name}: ${file} was not installed`),
    );
}

/** What an installed item must leave in the temp project, keyed by item name. */
export const EXPECTED_CONTENT: Record<
  string,
  { file: string; attribution?: string; includes?: string[]; excludes?: string[] }[]
> = {
  theme: [
    {
      file: "app/globals.css",
      includes: ["--ink:", "--paper:", "--spot:", "@utility halftone", "@keyframes mangacn-shake"],
    },
  ],
  "font-display": [{ file: "app/layout.tsx", includes: ["Dela_Gothic_One(", "--font-display"] }],
  "font-dialogue": [
    { file: "app/layout.tsx", includes: ["Shantell_Sans(", "--font-dialogue-latin"] },
  ],
  "font-dialogue-ja": [
    { file: "app/layout.tsx", includes: ["Yusei_Magic(", "--font-dialogue-ja"] },
  ],
  "manga-motion": [{ file: "lib/manga-motion.ts", includes: ["export const popIn"] }],
  link: [{ file: "lib/link.tsx", includes: ["export function Link"] }],
  // registry:component with `target: "@components/ink-frame.tsx"` (SPEC-components §4.4).
  "ink-frame": [{ file: "components/ink-frame.tsx", includes: ["export function InkFrame"] }],
  // button overwrites the stock button pre-installed after `shadcn init`; dialog, sheet,
  // pagination and alert-dialog bring it by URL, so it must be mangacn's after them too.
  button: [
    {
      file: "components/ui/button.tsx",
      attribution: attribution("Button"),
      includes: ['import { InkFrame, type InkFrameProps } from "@/components/ink-frame"'],
    },
  ],
  card: [{ file: "components/ui/card.tsx", attribution: attribution("Card") }],
  dialog: [{ file: "components/ui/dialog.tsx", attribution: attribution("Dialog") }],
  badge: [{ file: "components/ui/badge.tsx", attribution: attribution("Badge") }],
  separator: [{ file: "components/ui/separator.tsx", attribution: attribution("Separator") }],
  // Batch 2. toggle-group brings mangacn's toggle by URL, so the toggle must be mangacn's after it.
  slider: [{ file: "components/ui/slider.tsx", attribution: attribution("Slider") }],
  toggle: [
    {
      file: "components/ui/toggle.tsx",
      attribution: attribution("Toggle"),
      includes: ['import { InkFrame } from "@/components/ink-frame"'],
    },
  ],
  "toggle-group": [
    { file: "components/ui/toggle-group.tsx", attribution: attribution("ToggleGroup") },
  ],
  kbd: [{ file: "components/ui/kbd.tsx", attribution: attribution("Kbd") }],
  breadcrumb: [{ file: "components/ui/breadcrumb.tsx", attribution: attribution("Breadcrumb") }],
  pagination: [{ file: "components/ui/pagination.tsx", attribution: attribution("Pagination") }],
  collapsible: [{ file: "components/ui/collapsible.tsx", attribution: attribution("Collapsible") }],
  "dropdown-menu": [
    { file: "components/ui/dropdown-menu.tsx", attribution: attribution("Dropdown Menu") },
  ],
  "alert-dialog": [
    { file: "components/ui/alert-dialog.tsx", attribution: attribution("Alert Dialog") },
  ],
  "hover-card": [{ file: "components/ui/hover-card.tsx", attribution: attribution("Hover Card") }],
  drawer: [{ file: "components/ui/drawer.tsx", attribution: attribution("Drawer") }],
  sonner: [{ file: "components/ui/sonner.tsx", attribution: attribution("Sonner") }],
  // Manga-native pieces: registry:component with `target: "@components/<name>.tsx"`.
  panel: [{ file: "components/panel.tsx", includes: ["export function Panel("] }],
  "panel-grid": [{ file: "components/panel-grid.tsx", includes: ["export function PanelGrid("] }],
  "speech-bubble": [
    { file: "components/speech-bubble.tsx", includes: ["export function SpeechBubble("] },
  ],
  "thought-bubble": [
    { file: "components/thought-bubble.tsx", includes: ["export function ThoughtBubble("] },
  ],
  "sfx-text": [{ file: "components/sfx-text.tsx", includes: ["export function SfxText("] }],
  "vertical-text": [
    { file: "components/vertical-text.tsx", includes: ["export function VerticalText("] },
  ],
  "speed-lines": [
    { file: "components/speed-lines.tsx", includes: ["export function SpeedLines("] },
  ],
  "focus-lines": [
    { file: "components/focus-lines.tsx", includes: ["export function FocusLines("] },
  ],
  "halftone-background": [
    {
      file: "components/halftone-background.tsx",
      includes: ["export function HalftoneBackground("],
    },
  ],
  emanata: [{ file: "components/emanata.tsx", includes: ["export function Emanata("] }],
  "ink-splash-loader": [
    { file: "components/ink-splash-loader.tsx", includes: ["export function InkSplashLoader("] },
  ],
  "page-turn": [{ file: "components/page-turn.tsx", includes: ["export function PageTurn("] }],
  "manga-frame": [
    { file: "components/manga-frame.tsx", includes: ["export function MangaFrame("] },
  ],
  "ink-mark": [{ file: "components/ink-mark.tsx", includes: ["export function InkMark("] }],
  "ink-arrow": [{ file: "components/ink-arrow.tsx", includes: ["export function InkArrow("] }],
  stamp: [{ file: "components/stamp.tsx", includes: ["export function Stamp("] }],
  "ink-splatter": [
    { file: "components/ink-splatter.tsx", includes: ["export function InkSplatter("] },
  ],
  "caption-box": [
    { file: "components/caption-box.tsx", includes: ["export function CaptionBox("] },
  ],
  // The ticker ships its keyframes in the item's `css`; `shadcn add` writes them to globals.css.
  "sfx-ticker": [
    { file: "components/sfx-ticker.tsx", includes: ["export function SfxTicker("] },
    { file: "app/globals.css", includes: ["@keyframes mangacn-marquee"] },
  ],
  "power-gauge": [
    { file: "components/power-gauge.tsx", includes: ["export function PowerGauge("] },
  ],
  "page-number": [
    { file: "components/page-number.tsx", includes: ["export function PageNumber("] },
  ],
  // A page block: the route at its example path, the form where stock's untargeted component
  // lands, and the page importing it from there (the build proves the import resolves).
  "login-01": [
    {
      file: "app/(mangacn-examples)/examples/login-01/page.tsx",
      includes: ['import { LoginForm } from "@/components/login-form"'],
    },
    { file: "components/login-form.tsx", includes: ["export function LoginForm("] },
  ],
  // login-02 shares login-01's form: the full smoke checks it right after its own add.
  "login-02": [
    {
      file: "app/(mangacn-examples)/examples/login-02/page.tsx",
      includes: [
        'import { LoginForm } from "@/components/login-form"',
        'import { MangaFrame } from "@/components/manga-frame"',
        "Inkpot Studio",
      ],
    },
    {
      file: "components/login-form.tsx",
      includes: ["export function LoginForm(", "<FieldSeparator>Or continue with</FieldSeparator>"],
    },
  ],
  "login-03": [
    {
      file: "app/(mangacn-examples)/examples/login-03/page.tsx",
      includes: ['import { LoginForm } from "@/components/login-form"', "Inkpot Studio"],
    },
    {
      file: "components/login-form.tsx",
      includes: ["export function LoginForm(", "Login with Apple"],
    },
  ],
  "login-04": [
    {
      file: "app/(mangacn-examples)/examples/login-04/page.tsx",
      includes: ['import { LoginForm } from "@/components/login-form"'],
    },
    {
      file: "components/login-form.tsx",
      includes: [
        "export function LoginForm(",
        'import { MangaFrame } from "@/components/manga-frame"',
      ],
    },
  ],
  "login-05": [
    {
      file: "app/(mangacn-examples)/examples/login-05/page.tsx",
      includes: ['import { LoginForm } from "@/components/login-form"'],
    },
    {
      file: "components/login-form.tsx",
      includes: ["export function LoginForm(", "Continue with Apple"],
    },
  ],
  "signup-01": [
    {
      file: "app/(mangacn-examples)/examples/signup-01/page.tsx",
      includes: ['import { SignupForm } from "@/components/signup-form"'],
    },
    { file: "components/signup-form.tsx", includes: ["export function SignupForm("] },
  ],
  "signup-02": [
    {
      file: "app/(mangacn-examples)/examples/signup-02/page.tsx",
      includes: [
        'import { SignupForm } from "@/components/signup-form"',
        "Inkpot Studio",
        'import { MangaFrame } from "@/components/manga-frame"',
      ],
    },
    {
      file: "components/signup-form.tsx",
      includes: ["export function SignupForm(", "Sign up with GitHub"],
    },
  ],
  "signup-03": [
    {
      file: "app/(mangacn-examples)/examples/signup-03/page.tsx",
      includes: ['import { SignupForm } from "@/components/signup-form"', "Inkpot Studio"],
    },
    {
      file: "components/signup-form.tsx",
      includes: ["export function SignupForm(", 'htmlFor="confirm-password"'],
    },
  ],
  "signup-04": [
    {
      file: "app/(mangacn-examples)/examples/signup-04/page.tsx",
      includes: ['import { SignupForm } from "@/components/signup-form"'],
    },
    {
      file: "components/signup-form.tsx",
      includes: [
        "export function SignupForm(",
        "Sign up with Meta",
        'import { MangaFrame } from "@/components/manga-frame"',
      ],
    },
  ],
  "signup-05": [
    {
      file: "app/(mangacn-examples)/examples/signup-05/page.tsx",
      includes: ['import { SignupForm } from "@/components/signup-form"'],
    },
    {
      file: "components/signup-form.tsx",
      includes: ["export function SignupForm(", "Continue with Google"],
    },
  ],
  // The sidebar variants share components/app-sidebar.tsx (and some a search-form or nav-main):
  // the full smoke checks each right after its own add.
  "sidebar-01": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-01/page.tsx",
      includes: ['import { AppSidebar } from "@/components/app-sidebar"'],
    },
    {
      file: "components/app-sidebar.tsx",
      includes: ["export function AppSidebar(", 'import { SearchForm } from "./search-form"'],
    },
    { file: "components/search-form.tsx", includes: ["export function SearchForm("] },
    {
      file: "components/version-switcher.tsx",
      includes: ["export function VersionSwitcher("],
    },
  ],
  "sidebar-02": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-02/page.tsx",
      includes: ['import { AppSidebar } from "@/components/app-sidebar"', "sticky top-0"],
    },
    {
      file: "components/app-sidebar.tsx",
      includes: ["export function AppSidebar(", "render={<CollapsibleTrigger />}"],
    },
    { file: "components/search-form.tsx", includes: ["export function SearchForm("] },
    {
      file: "components/version-switcher.tsx",
      includes: ["export function VersionSwitcher("],
    },
  ],
  "sidebar-03": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-03/page.tsx",
      includes: ['import { AppSidebar } from "@/components/app-sidebar"'],
    },
    {
      file: "components/app-sidebar.tsx",
      includes: ["export function AppSidebar(", "<SidebarMenuSub>"],
    },
  ],
  "sidebar-04": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-04/page.tsx",
      includes: [
        'import { AppSidebar } from "@/components/app-sidebar"',
        '"--sidebar-width": "19rem"',
      ],
    },
    {
      file: "components/app-sidebar.tsx",
      includes: ["export function AppSidebar(", 'variant="floating"'],
    },
  ],
  "sidebar-05": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-05/page.tsx",
      includes: ['import { AppSidebar } from "@/components/app-sidebar"'],
    },
    {
      file: "components/app-sidebar.tsx",
      includes: [
        "export function AppSidebar(",
        "defaultOpen={item.items?.some((page) => page.isActive)}",
      ],
    },
    { file: "components/search-form.tsx", includes: ["export function SearchForm("] },
  ],
  "sidebar-06": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-06/page.tsx",
      includes: ['import { AppSidebar } from "@/components/app-sidebar"'],
    },
    {
      file: "components/app-sidebar.tsx",
      includes: [
        "export function AppSidebar(",
        'import { SidebarOptInForm } from "./sidebar-opt-in-form"',
      ],
    },
    { file: "components/nav-main.tsx", includes: ["export function NavMain(", "<DropdownMenu"] },
    {
      file: "components/sidebar-opt-in-form.tsx",
      includes: ["export function SidebarOptInForm("],
    },
  ],
  // Five component files side by side: app-sidebar imports the other four relatively.
  "sidebar-07": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-07/page.tsx",
      includes: ['import { AppSidebar } from "@/components/app-sidebar"'],
    },
    {
      file: "components/app-sidebar.tsx",
      includes: ["export function AppSidebar(", 'import { NavMain } from "./nav-main"'],
    },
    { file: "components/nav-main.tsx", includes: ["export function NavMain("] },
    { file: "components/nav-projects.tsx", includes: ["export function NavProjects("] },
    { file: "components/nav-user.tsx", includes: ["export function NavUser("] },
    { file: "components/team-switcher.tsx", includes: ["export function TeamSwitcher("] },
  ],
  // sidebar-08 shares sidebar-07's route and app-sidebar, nav-main, nav-projects and nav-user.
  "sidebar-08": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-08/page.tsx",
      includes: [
        'import { AppSidebar } from "@/components/app-sidebar"',
        "Volume 3: Paper lanterns",
      ],
    },
    {
      file: "components/app-sidebar.tsx",
      includes: ["export function AppSidebar(", 'import { NavSecondary } from "./nav-secondary"'],
    },
    {
      file: "components/nav-main.tsx",
      includes: ["export function NavMain(", "Toggle {item.title}"],
    },
    { file: "components/nav-projects.tsx", includes: ["export function NavProjects("] },
    { file: "components/nav-secondary.tsx", includes: ["export function NavSecondary("] },
    { file: "components/nav-user.tsx", includes: ["export function NavUser("] },
  ],
  // sidebar-09 shares the route, app-sidebar and nav-user: two nested sidebars in app-sidebar.
  "sidebar-09": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-09/page.tsx",
      includes: [
        'import { AppSidebar } from "@/components/app-sidebar"',
        '"--sidebar-width": "350px"',
      ],
    },
    {
      file: "components/app-sidebar.tsx",
      includes: [
        "export function AppSidebar(",
        'import { NavUser, type NavUserActions } from "./nav-user"',
        'label = "Mailboxes"',
      ],
    },
    { file: "components/nav-user.tsx", includes: ["export function NavUser("] },
  ],
  // sidebar-10 shares the route and app-sidebar, nav-main, nav-secondary and team-switcher.
  "sidebar-10": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-10/page.tsx",
      includes: [
        'import { AppSidebar } from "@/components/app-sidebar"',
        'import { NavActions } from "@/components/nav-actions"',
      ],
    },
    {
      file: "components/app-sidebar.tsx",
      includes: [
        "export function AppSidebar(",
        'import { type NavWorkspace, NavWorkspaces, type NavWorkspacesActions } from "./nav-workspaces"',
      ],
    },
    { file: "components/nav-actions.tsx", includes: ["export function NavActions("] },
    { file: "components/nav-favorites.tsx", includes: ["export function NavFavorites("] },
    { file: "components/nav-main.tsx", includes: ["export function NavMain("] },
    {
      file: "components/nav-secondary.tsx",
      includes: ["export function NavSecondary(", "SidebarMenuBadge"],
    },
    { file: "components/nav-workspaces.tsx", includes: ["export function NavWorkspaces("] },
    {
      file: "components/team-switcher.tsx",
      includes: ["export function TeamSwitcher(", "ChevronDownIcon"],
    },
  ],
  // sidebar-11 shares the route and app-sidebar: the file tree lives in app-sidebar itself.
  "sidebar-11": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-11/page.tsx",
      includes: ['import { AppSidebar } from "@/components/app-sidebar"', "Chapter 12, page 2"],
    },
    {
      file: "components/app-sidebar.tsx",
      includes: ["export function AppSidebar(", "function Tree("],
    },
  ],
  // sidebar-13 shares the route only: its shell is a settings dialog of its own.
  "sidebar-13": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-13/page.tsx",
      includes: [
        'import { SettingsDialog } from "@/components/settings-dialog"',
        "Reader settings",
      ],
    },
    { file: "components/settings-dialog.tsx", includes: ["export function SettingsDialog("] },
  ],
  // Server-only: neither file has a client directive.
  "sidebar-14": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-14/page.tsx",
      includes: [
        'import { AppSidebar } from "@/components/app-sidebar"',
        '<AppSidebar side="right" />',
      ],
    },
    {
      file: "components/app-sidebar.tsx",
      includes: ["export function AppSidebar(", "Table of Contents"],
    },
  ],
  // sidebar-12 shares sidebar-07's route and app-sidebar, nav-user: checked after its own add.
  "sidebar-12": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-12/page.tsx",
      includes: ['import { AppSidebar } from "@/components/app-sidebar"', "Release schedule"],
    },
    {
      file: "components/app-sidebar.tsx",
      includes: ["export function AppSidebar(", 'import { DatePicker } from "./date-picker"'],
    },
    { file: "components/calendars.tsx", includes: ["export function Calendars("] },
    {
      file: "components/date-picker.tsx",
      includes: [
        "export function DatePicker(",
        'import { Calendar } from "@/components/ui/calendar"',
      ],
    },
    { file: "components/nav-user.tsx", includes: ["export function NavUser("] },
  ],
  // sidebar-16 shares the route and most component names with the other sidebars.
  "sidebar-16": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-16/page.tsx",
      includes: [
        'import { AppSidebar } from "@/components/app-sidebar"',
        'import { SiteHeader } from "@/components/site-header"',
      ],
    },
    {
      file: "components/app-sidebar.tsx",
      includes: ["export function AppSidebar(", 'import { NavSecondary } from "./nav-secondary"'],
    },
    { file: "components/nav-main.tsx", includes: ["export function NavMain("] },
    { file: "components/nav-projects.tsx", includes: ["export function NavProjects("] },
    { file: "components/nav-secondary.tsx", includes: ["export function NavSecondary("] },
    { file: "components/nav-user.tsx", includes: ["export function NavUser("] },
    { file: "components/search-form.tsx", includes: ["export function SearchForm("] },
    {
      file: "components/site-header.tsx",
      includes: ["export function SiteHeader(", 'import { SearchForm } from "./search-form"'],
    },
  ],
  // sidebar-15: two sidebars, eleven files; the route and five component names are shared.
  "sidebar-15": [
    {
      file: "app/(mangacn-examples)/examples/sidebar-15/page.tsx",
      includes: [
        'import { SidebarLeft } from "@/components/sidebar-left"',
        'import { SidebarRight } from "@/components/sidebar-right"',
      ],
    },
    { file: "components/calendars.tsx", includes: ["export function Calendars("] },
    {
      file: "components/date-picker.tsx",
      includes: [
        "export function DatePicker(",
        'import { Calendar } from "@/components/ui/calendar"',
      ],
    },
    { file: "components/nav-favorites.tsx", includes: ["export function NavFavorites("] },
    { file: "components/nav-main.tsx", includes: ["export function NavMain("] },
    { file: "components/nav-secondary.tsx", includes: ["export function NavSecondary("] },
    { file: "components/nav-user.tsx", includes: ["export function NavUser("] },
    { file: "components/nav-workspaces.tsx", includes: ["export function NavWorkspaces("] },
    {
      file: "components/sidebar-left.tsx",
      includes: [
        "export function SidebarLeft(",
        'import { type NavWorkspace, NavWorkspaces, type NavWorkspacesActions } from "./nav-workspaces"',
      ],
    },
    {
      file: "components/sidebar-right.tsx",
      includes: ["export function SidebarRight(", 'import { DatePicker } from "./date-picker"'],
    },
    { file: "components/team-switcher.tsx", includes: ["export function TeamSwitcher("] },
  ],
  // A page block inside another's shell: sidebar-07 arrives as a dependency (its own example
  // route too), and the page reaches its app-sidebar by install path.
  "library-page": [
    {
      file: "app/(mangacn-examples)/examples/library-page/page.tsx",
      includes: [
        'import { AppSidebar } from "@/components/app-sidebar"',
        'import { Shelf, type ShelfEmpty } from "@/components/shelf"',
      ],
    },
    { file: "components/shelf.tsx", includes: ["export function Shelf("] },
    {
      file: "components/continue-reading.tsx",
      includes: ["export function ContinueReading("],
    },
    { file: "components/app-sidebar.tsx", includes: ["export function AppSidebar("] },
    {
      file: "app/(mangacn-examples)/examples/sidebar-07/page.tsx",
      includes: ["export default function Page("],
    },
  ],
  // A page made of blocks: the route imports its header by install path and the three series
  // blocks from theirs.
  "series-page": [
    {
      file: "app/(mangacn-examples)/examples/series-page/page.tsx",
      includes: [
        'import { type Series, SeriesHeader } from "@/components/series-header"',
        'from "@/components/blocks/volume-grid/volume-grid"',
      ],
    },
    { file: "components/series-header.tsx", includes: ["export function SeriesHeader("] },
  ],
  // App blocks (SPEC-components-8 §5): the route imports its form and data by install path.
  "settings-01": [
    {
      file: "app/(mangacn-examples)/examples/settings-01/page.tsx",
      includes: [
        'import { settings } from "@/components/settings-data"',
        'import { SettingsForm } from "@/components/settings-form"',
      ],
    },
    { file: "components/settings-form.tsx", includes: ["export function SettingsForm("] },
    { file: "components/settings-data.ts", includes: ["export const settings: Settings"] },
  ],
  "profile-01": [
    {
      file: "app/(mangacn-examples)/examples/profile-01/page.tsx",
      includes: [
        'import { profile } from "@/components/profile-data"',
        'import { ProfileForm } from "@/components/profile-form"',
      ],
    },
    { file: "components/profile-form.tsx", includes: ["export function ProfileForm("] },
    { file: "components/profile-data.ts", includes: ["export const profile: Profile"] },
  ],
  "onboarding-01": [
    {
      file: "app/(mangacn-examples)/examples/onboarding-01/page.tsx",
      includes: ['import { OnboardingFlow } from "@/components/onboarding-flow"'],
    },
    { file: "components/onboarding-flow.tsx", includes: ["export function OnboardingFlow("] },
    { file: "components/onboarding-data.ts", includes: ["export const onboardingGenres"] },
  ],
  "file-manager-01": [
    {
      file: "app/(mangacn-examples)/examples/file-manager-01/page.tsx",
      includes: [
        'from "@/components/file-manager-data"',
        'import { FileManager } from "@/components/file-manager"',
      ],
    },
    { file: "components/file-manager.tsx", includes: ["export function FileManager("] },
    {
      file: "components/file-manager-data.ts",
      includes: ["export const fileManagerFiles: FileManagerFile[]"],
    },
  ],
  "activity-01": [
    {
      file: "app/(mangacn-examples)/examples/activity-01/page.tsx",
      includes: [
        'import { ActivityFeed } from "@/components/activity-feed"',
        'import { activityEvents, activityStats } from "@/components/activity-data"',
      ],
    },
    { file: "components/activity-stats.tsx", includes: ["export function ActivityStats("] },
    { file: "components/activity-feed.tsx", includes: ["export function ActivityFeed("] },
    { file: "components/activity-data.ts", includes: ["export const activityEvents"] },
  ],
  "upload-01": [
    {
      file: "app/(mangacn-examples)/examples/upload-01/page.tsx",
      includes: [
        'import { uploadSeries } from "@/components/upload-data"',
        'import { UploadForm } from "@/components/upload-form"',
      ],
    },
    { file: "components/upload-form.tsx", includes: ["export function UploadForm("] },
    { file: "components/upload-data.ts", includes: ["export const uploadSeries: UploadSeries[]"] },
  ],
  // Hooks: registry:hook with `target: "@hooks/<name>.ts"`, stock source with the header.
  "use-mobile": [
    {
      file: "hooks/use-mobile.ts",
      attribution: attribution("use-mobile"),
      includes: ["export function useIsMobile("],
    },
  ],
  // A hook with its registry:lib companion at `@lib/highlighter.tsx`, which the hook imports.
  "use-highlighted-code": [
    {
      file: "hooks/use-highlighted-code.ts",
      attribution: attribution("use-highlighted-code"),
      includes: ["export function useHighlightedCode(", 'from "@/lib/highlighter"'],
    },
    {
      file: "lib/highlighter.tsx",
      attribution: attribution("use-highlighted-code's highlighter"),
      includes: ["export async function loadHighlighter(", "export async function highlightCode("],
    },
  ],
};

/**
 * `shadcn add` rewrites a font item's `@theme` entry to `var(<variable>)`. The dialogue fonts
 * use their own variables so the theme's chained `--font-dialogue` stack survives that rewrite
 * and Japanese falls through to Yusei Magic (SPEC-manga-theme §8).
 */
function dialogueStackProblems(globalsCss: string, layout: string): string[] {
  const problems: string[] = [];
  const stack = /--font-dialogue:\s*([^;}]+)/.exec(globalsCss)?.[1]?.trim();
  if (!stack) {
    problems.push("app/globals.css has no --font-dialogue declaration");
  } else if (
    !stack.includes("var(--font-dialogue-latin") ||
    !stack.includes("var(--font-dialogue-ja")
  ) {
    problems.push(
      `app/globals.css --font-dialogue lost the Japanese fallback chain: it is "${stack}", ` +
        "expected var(--font-dialogue-latin, ...), var(--font-dialogue-ja, ...)",
    );
  }
  for (const variable of ["--font-dialogue-latin", "--font-dialogue-ja"]) {
    if (!layout.includes(`"${variable}"`) && !layout.includes(`'${variable}'`)) {
      problems.push(`app/layout.tsx does not load a font into ${variable}`);
    }
  }
  return problems;
}

/**
 * Every next/font loader's `.variable` is on `<html>` once. shadcn keys a resolved item by its
 * source, so a font named in the same `add` as the theme (`@mangacn/font-display`) is a second
 * copy of the one the theme pulls by URL, and each copy adds its `.variable` again.
 */
function fontVariableProblems(layout: string): string[] {
  const counts = new Map<string, number>();
  for (const [, loader] of layout.matchAll(/\b([A-Za-z_$][\w$]*)\.variable\b/g)) {
    counts.set(loader, (counts.get(loader) ?? 0) + 1);
  }
  return [...counts]
    .filter(([, count]) => count > 1)
    .map(([loader, count]) => `app/layout.tsx adds ${loader}.variable ${count} times`);
}

/** True when `line` is the attribution comment and only imports or a directive precede it. */
function hasAttributionHeader(content: string, line: string): boolean {
  const index = content.indexOf(line);
  if (index === -1) return false;
  const preamble = stripImports(content.slice(0, index));
  return /^\s*(["']use client["'];?\s*)?$/.test(preamble);
}

/** Removes import statements (including multi-line ones) from a module preamble. */
function stripImports(source: string): string {
  return source.replace(
    /^import\s[\s\S]*?\sfrom\s*["'][^"']+["'];?$|^import\s*["'][^"']+["'];?$/gm,
    "",
  );
}

/**
 * Installed before every other mangacn item, in this order. Outlined items also pull
 * ink-frame in by its URL (SPEC-components §4.4); installing it alone first checks it on its own
 * and keeps the per-item installs from all blaming the first item that brings it.
 */
const INSTALL_FIRST = ["ink-frame"];

interface SmokeArgs {
  only?: string[];
  changed: boolean;
  /** A Create code: smoke its commands instead of the items. */
  create?: string;
  /** With `create`: the new Vite project command instead of the Next.js ones. */
  vite: boolean;
}

/**
 * Parses `--only=a,b`, `--changed`, `--create=<code>` and `--vite`; anything else is an error so
 * typos do not run everything.
 */
function parseArgs(argv: string[]): SmokeArgs {
  const args: SmokeArgs = { changed: false, vite: false };
  for (const arg of argv) {
    if (arg === "--changed") args.changed = true;
    else if (arg === "--vite") args.vite = true;
    else if (arg.startsWith("--create=")) args.create = arg.slice("--create=".length);
    else if (arg.startsWith("--only=")) {
      args.only = arg
        .slice("--only=".length)
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean);
    } else {
      throw new SmokeError(
        `Unknown argument "${arg}" (expected --changed, --only=a,b, --create=<code> or --vite)`,
      );
    }
  }
  if (args.vite && args.create === undefined) throw new SmokeError("--vite needs --create=<code>");
  return args;
}

/** Paths that differ from the base branch, in the index, or untracked. */
function changedPaths(): string[] {
  const git = (args: string[]) =>
    execFileSync("git", args, { encoding: "utf8" }).split(/\r?\n/).filter(Boolean);
  let base = "origin/main";
  try {
    execFileSync("git", ["rev-parse", "--verify", "--quiet", base], { stdio: "ignore" });
  } catch {
    base = "main";
  }
  return [
    ...git(["diff", "--name-only", `${base}...HEAD`]),
    ...git(["diff", "--name-only", "HEAD"]),
    ...git(["ls-files", "--others", "--exclude-standard"]),
  ];
}

/** A catalog entry with the files `--changed` maps a path to. */
export interface ChangedCatalogItem {
  name: string;
  files?: { path: string }[];
}

/**
 * Items whose folders changed; `undefined` means "every item" because something that affects
 * all of them changed (a catalog file, this script, the registry library). `hooks` is the hook
 * catalog (registry/hooks/registry.json): a lib file in `registry/hooks/lib/` selects every hook
 * that ships it.
 */
export function itemsForChangedPaths(
  paths: string[],
  listed: string[],
  hooks: ChangedCatalogItem[],
): string[] | undefined {
  const items = new Set<string>();
  for (const file of paths) {
    const posix = file.split(path.sep).join("/");
    if (
      posix === "scripts/registry-smoke.ts" ||
      posix === "scripts/registry-smoke-pages.ts" ||
      posix.startsWith("lib/registry/") ||
      /^registry\/[^/]+\/registry\.json$/.test(posix) ||
      posix === "registry.json"
    ) {
      return undefined;
    }
    // The printed install lines: rerun the documented first install.
    if (posix === "lib/docs/install-command.ts") {
      for (const name of SETUP_ITEMS) items.add(name);
    }
    // A hook's lib file (registry/hooks/lib/highlighter.tsx): the hooks that list it.
    const lib = /^registry\/hooks\/(lib\/[^/]+)$/.exec(posix);
    if (lib) {
      for (const hook of hooks) {
        if (hook.files?.some((shipped) => shipped.path === lib[1]) && listed.includes(hook.name)) {
          items.add(hook.name);
        }
      }
      continue;
    }
    // An item's folder (registry/ui/<name>/…), or a hook's file (registry/hooks/<name>.ts and
    // its test), since a hook has no folder of its own.
    const match =
      /^registry\/[^/]+\/([^/]+)\//.exec(posix) ?? /^registry\/hooks\/([^/.]+)\./.exec(posix);
    if (match && listed.includes(match[1])) items.add(match[1]);
  }
  return [...items];
}

/** `itemsForChangedPaths` over this checkout's diff and its hook catalog. */
function changedItems(listed: string[]): string[] | undefined {
  const hooks = JSON.parse(readFileSync(path.resolve("registry/hooks/registry.json"), "utf8")) as {
    items: ChangedCatalogItem[];
  };
  return itemsForChangedPaths(changedPaths(), listed, hooks.items);
}

/**
 * `requested` plus INSTALL_FIRST plus the registry dependencies that are catalog items, by bare
 * name (`dialog` → `button`) or mangacn URL (`theme` → `font-display`).
 */
function withDependencies(
  items: { name: string; registryDependencies?: string[] }[],
  requested: string[],
): Set<string> {
  const byName = new Map(items.map((item) => [item.name, item]));
  const selected = new Set<string>(INSTALL_FIRST);
  const visit = (name: string) => {
    if (selected.has(name)) return;
    selected.add(name);
    for (const dep of byName.get(name)?.registryDependencies ?? []) {
      const depName = mangacnItemName(dep) ?? dep;
      if (byName.has(depName)) visit(depName);
    }
  };
  for (const name of requested) {
    if (!byName.has(name)) throw new SmokeError(`"${name}" is not in the catalog`);
    visit(name);
  }
  return selected;
}

/**
 * Catalog order, except that an item named by bare name in another item's
 * `registryDependencies` installs after that item. A bare stock name pulls shadcn's stock item,
 * and `--overwrite` would replace a mangacn one installed earlier (no catalog item declares one
 * on a restyled primitive since toggle-group took toggle's URL). URL dependencies
 * (`https://www.mangacn.com/r/ink-frame.json`, and `dialog` → `https://www.mangacn.com/r/button.json`) install the mangacn item and need no ordering, so
 * `button` keeps its catalog place ahead of `dialog`, `sheet`, `pagination` and `alert-dialog`.
 */
function installOrder(
  items: { name: string; registryDependencies?: string[] }[],
  first: string[],
): string[] {
  const rest = items.map((item) => item.name).filter((name) => !first.includes(name));
  const order: string[] = [];
  const visit = (name: string) => {
    if (order.includes(name)) return;
    for (const item of items) {
      if (item.registryDependencies?.includes(name) && rest.includes(item.name)) visit(item.name);
    }
    order.push(name);
  };
  // Dependents first: visiting `button` places `dialog` and `sheet` ahead of it.
  for (const name of rest) visit(name);
  return [...first, ...order];
}

/**
 * The items in `items` that write the same install path as another, grouped, each group in
 * name order: variants of one stock family (`login-01`, `login-02`) are alternatives that share
 * `components/login-form.tsx` (SPEC-components-6 §5.1). Items that share
 * no path are in no group.
 */
export function installFamilies(items: readonly CatalogItem[]): string[][] {
  const parent = new Map(items.map((item) => [item.name, item.name]));
  const root = (name: string): string => {
    const up = parent.get(name) ?? name;
    return up === name ? name : root(up);
  };
  const writer = new Map<string, string>();
  for (const item of items) {
    for (const file of item.files ?? []) {
      const target = installTarget(file);
      const other = writer.get(target);
      if (other === undefined) writer.set(target, item.name);
      else parent.set(root(item.name), root(other));
    }
  }
  const groups = new Map<string, string[]>();
  for (const item of items) {
    const key = root(item.name);
    groups.set(key, [...(groups.get(key) ?? []), item.name]);
  }
  return [...groups.values()]
    .filter((group) => group.length > 1)
    .map((group) => group.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
}

/**
 * `order` with each family's variants together, in name order, where its first variant was, and
 * every item that declares a variant moved after that family's last one, so a variant is
 * checked before the next overwrites it and `library-page` gets `sidebar-07`'s shell, not the
 * last sidebar's.
 */
export function familyOrder(order: readonly string[], items: readonly CatalogItem[]): string[] {
  const families = installFamilies(items.filter((item) => order.includes(item.name)));
  const familyOf = new Map(families.flatMap((family) => family.map((name) => [name, family])));
  const result: string[] = [];
  for (const name of order) {
    const family = familyOf.get(name);
    if (!family) result.push(name);
    else if (!result.includes(name)) result.push(...family);
  }
  for (const item of items) {
    if (!result.includes(item.name) || familyOf.has(item.name)) continue;
    const declared = (item.registryDependencies ?? []).flatMap((dep) => {
      const family = familyOf.get(mangacnItemName(dep) ?? "");
      return family ?? [];
    });
    if (declared.length === 0) continue;
    const at = result.indexOf(item.name);
    const last = Math.max(...declared.map((name) => result.indexOf(name)));
    if (last < at) continue;
    result.splice(at, 1);
    result.splice(last, 0, item.name);
  }
  return result;
}

/** Stock shadcn items installed before the mangacn items, which must overwrite them. */
const STOCK_PREINSTALL = [
  { name: "button", file: "components/ui/button.tsx" },
  { name: "card", file: "components/ui/card.tsx" },
  { name: "dialog", file: "components/ui/dialog.tsx" },
];

/**
 * A page written against the stock APIs before the mangacn items overwrite them; it must still
 * typecheck and build afterwards with no edits (SPEC-components §4.1 parity, §11).
 */
const STOCK_USAGE_PAGE = `"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export default function SmokePage() {
  return (
    <main>
      <Card className="max-w-sm">
        <CardHeader>
          <CardTitle>Chapter 12</CardTitle>
          <CardDescription>Inks due Friday.</CardDescription>
          <CardAction>
            <Button variant="link" size="sm">
              Open
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>18 pages pencilled.</CardContent>
        <CardFooter>
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>Rename</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Rename chapter</DialogTitle>
                <DialogDescription>Readers see the new title.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
                <Button size="lg">Save</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardFooter>
      </Card>
    </main>
  );
}
`;

class SmokeError extends Error {
  constructor(
    message: string,
    readonly output = "",
  ) {
    super(message);
  }
}

let currentChild: ChildProcess | undefined;
let projectDir: string | undefined;
function killTree(child: ChildProcess) {
  if (child.pid === undefined || child.exitCode !== null) return;
  if (isWindows) {
    try {
      execFileSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {
      // already gone
    }
  } else {
    child.kill("SIGKILL");
  }
}

/** Runs a command non-interactively, capturing combined output; rejects on non-zero exit. */
function run(command: string, args: string[], cwd: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const options: SpawnOptions = {
      cwd,
      env: { ...process.env, CI: "1", NEXT_TELEMETRY_DISABLED: "1" },
      stdio: ["ignore", "pipe", "pipe"],
    };
    // pnpm is a .cmd shim on Windows, which needs a shell to launch. Every argument here is a
    // fixed flag or a kebab-case item name, so joining them into one command line is safe.
    const child: ChildProcess = isWindows
      ? spawn([command, ...args].join(" "), { ...options, shell: true })
      : spawn(command, args, options);
    currentChild = child;
    let output = "";
    child.stdout?.on("data", (chunk) => {
      output += chunk;
    });
    child.stderr?.on("data", (chunk) => {
      output += chunk;
    });
    child.on("error", (error) => reject(new SmokeError(error.message, output)));
    child.on("close", (code) => {
      currentChild = undefined;
      if (code === 0) resolve(output);
      else reject(new SmokeError(`\`${command} ${args.join(" ")}\` exited with ${code}`, output));
    });
  });
}

/** Every `/r/*` path the registry server has answered, in order. */
const served: string[] = [];

/**
 * Serves `public/r` at `/r/*` on a free port. Items depend on each other by their published URL
 * (`https://www.mangacn.com/r/ink-frame.json`, SPEC-registry-core §6.5), which the CLI fetches
 * as is; the server rewrites that origin to its own, so dependencies come from this build
 * rather than from the deployed site, which may predate it.
 */
function serveRegistry(): Promise<Server> {
  const server = createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url ?? "/", "http://localhost").pathname);
    // A Create font and a code's items, answered as app/r/create/ answers them, on this
    // server's origin.
    const font = /^\/r\/create\/font\/([^/]+)\/([^/]+)$/.exec(pathname);
    const create = font
      ? null
      : /^\/r\/create\/([^/]+)(?:\/(theme|next|vite)\.json)?$/.exec(pathname);
    if (font || create) {
      served.push(pathname);
      const { port } = server.address() as AddressInfo;
      const answer = font
        ? fontAnswer(font[1], font[2])
        : createAnswer(
            (create?.[2] as "theme" | "next" | "vite" | undefined) ?? "bundle",
            create?.[1],
            `http://127.0.0.1:${port}`,
          );
      res.writeHead(answer.status, answer.headers).end(JSON.stringify(answer.body, null, 2));
      return;
    }
    const relative = pathname.replace(/^\/r\//, "");
    const file = path.join(outputDir, relative);
    if (
      !pathname.startsWith("/r/") ||
      !file.startsWith(outputDir + path.sep) ||
      !existsSync(file)
    ) {
      res.writeHead(404).end();
      return;
    }
    served.push(pathname);
    const { port } = server.address() as AddressInfo;
    const body = readFileSync(file, "utf8").replaceAll(REGISTRY_URL, `http://127.0.0.1:${port}/r/`);
    res.writeHead(200, { "Content-Type": "application/json" }).end(body);
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

/** Content hashes of every project file outside node_modules/.next, keyed by POSIX path. */
function snapshot(dir: string): Map<string, string> {
  const result = new Map<string, string>();
  const walk = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (["node_modules", ".next", ".git"].includes(entry.name)) continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        const key = path.relative(dir, full).split(path.sep).join("/");
        result.set(key, createHash("sha1").update(readFileSync(full)).digest("hex"));
      }
    }
  };
  walk(dir);
  return result;
}

/** Maps tool output that mentions installed files back to the items that wrote them. */
function blame(output: string, owners: Map<string, string>): string[] {
  const normalized = output.replaceAll("\\", "/");
  const items = new Set<string>();
  for (const [file, item] of owners) {
    if (normalized.includes(file)) items.add(item);
  }
  return [...items];
}

/** A fresh Next.js app in `workDir/<name>`, shadcn-initialised, with `@mangacn` on `port`. */
async function createProject(workDir: string, name: string, port: number): Promise<string> {
  const project = path.join(workDir, name);
  console.log(`→ create-next-app@${NEXT_VERSION} in ${project}`);
  await run(
    "pnpm",
    [
      "dlx",
      `create-next-app@${NEXT_VERSION}`,
      name,
      "--ts",
      "--tailwind",
      "--biome",
      "--app",
      "--no-src-dir",
      "--use-pnpm",
      "--disable-git",
      "--no-agent-feedback",
      "--yes",
    ],
    workDir,
  );

  // The smoke pages prerender under cacheComponents, as the template sets it; a template that
  // stopped setting it would let a clock read during render pass unseen.
  const nextConfig = readProjectFile(project, "next.config.ts") ?? "";
  if (!/\bcacheComponents:\s*true\b/.test(nextConfig)) {
    throw new SmokeError(
      `create-next-app@${NEXT_VERSION}'s next.config.ts does not set cacheComponents: true`,
      nextConfig,
    );
  }

  console.log(`→ shadcn@${SHADCN_VERSION} init`);
  await run("pnpm", ["dlx", `shadcn@${SHADCN_VERSION}`, "init", "-d", "--yes"], project);

  const componentsPath = path.join(project, "components.json");
  const components = JSON.parse(readFileSync(componentsPath, "utf8"));
  components.registries = {
    ...components.registries,
    "@mangacn": `http://127.0.0.1:${port}/r/{name}.json`,
  };
  writeFileSync(componentsPath, `${JSON.stringify(components, null, 2)}\n`);
  return project;
}

/** The default theme's papers, light and dark: a preset installed over it replaces them. */
const DEFAULT_PAPERS = ["--paper: oklch(0.985 0.008 85);", "--paper: oklch(0.24 0.004 60);"];

/**
 * What the look installed last must have left in globals.css. A preset added over the theme
 * (Task 99) rewrites the same variables in place, so the file holds that preset's paper and
 * spot, no longer the default's, and the theme's utilities stay. Only the last theme item of
 * the install order is checked: the full smoke installs every preset in turn, and each one
 * replaces the one before it.
 */
function presetProblems(globals: string | undefined, names: string[]): string[] {
  const last = names.filter((name) => name === "theme" || name.startsWith("theme-")).at(-1);
  const preset = loadPresets().find(({ name }) => `theme-${name}` === last);
  if (!preset) return [];
  if (globals === undefined) return [`${last}: app/globals.css was not installed`];
  const includes = [
    `--paper: ${preset.light.paper};`,
    `--spot: ${preset.light.spot};`,
    `--paper: ${preset.dark.paper};`,
    "@utility halftone",
  ];
  return [
    ...includes
      .filter((needle) => !globals.includes(needle))
      .map((needle) => `${last}: app/globals.css lacks "${needle}"`),
    ...DEFAULT_PAPERS.filter(
      (needle) => !includes.includes(needle) && globals.includes(needle),
    ).map((needle) => `${last}: app/globals.css still has "${needle}"`),
  ];
}

/** What `EXPECTED_CONTENT` says `names` should have left in `project` but did not. */
function contentProblems(project: string, names: string[]): string[] {
  const read = (file: string) => {
    const full = path.join(project, file);
    return existsSync(full) ? readFileSync(full, "utf8") : undefined;
  };
  const missing: string[] = presetProblems(read("app/globals.css"), names);
  for (const name of names) {
    for (const { file, attribution, includes = [], excludes = [] } of EXPECTED_CONTENT[name] ??
      []) {
      const content = read(file);
      if (content === undefined) {
        missing.push(`${name}: ${file} was not installed`);
        continue;
      }
      if (attribution && !hasAttributionHeader(content, attribution)) {
        missing.push(`${name}: ${file} lacks the header "${attribution}" after its imports`);
      }
      for (const needle of includes) {
        if (!content.includes(needle)) missing.push(`${name}: ${file} lacks "${needle}"`);
      }
      for (const needle of excludes) {
        if (content.includes(needle)) missing.push(`${name}: ${file} still has "${needle}"`);
      }
    }
  }
  if (names.includes("font-dialogue") && names.includes("font-dialogue-ja")) {
    for (const problem of dialogueStackProblems(
      read("app/globals.css") ?? "",
      read("app/layout.tsx") ?? "",
    )) {
      missing.push(`dialogue stack: ${problem}`);
    }
  }
  if (names.some((name) => name.startsWith("font-"))) {
    for (const problem of fontVariableProblems(read("app/layout.tsx") ?? "")) {
      missing.push(`fonts: ${problem}`);
    }
  }
  return missing;
}

/** An install a user types, nothing else named, and every item that one `add` must leave. */
interface OneCommand {
  /** Folder of its own fresh project in the smoke's temp directory. */
  project: string;
  items: string[];
  installs: string[];
  /**
   * Pass `--overwrite`: the add replaces a file `shadcn init` wrote, where a user answers "y"
   * to "already exists. Would you like to overwrite?" (with stdin closed the prompt aborts).
   */
  overwrite?: boolean;
  /**
   * The command exactly as a docs page prints it, run in place of `items` and the flags above.
   * Only the CLI version changes (`shadcn@latest` → the pinned SHADCN_VERSION).
   */
  line?: string;
}

/**
 * The line's arguments after `pnpm`, with the CLI pinned; throws when it is not a pnpm
 * `shadcn add` (or one of `verbs`).
 */
function documentedArgs(line: string, verbs: readonly string[] = ["add"]): string[] {
  const [runner, dlx, cli, verb, ...rest] = line.split(" ");
  if (runner !== "pnpm" || dlx !== "dlx" || cli !== "shadcn@latest" || !verbs.includes(verb)) {
    throw new SmokeError(`Not a pnpm dlx shadcn@latest ${verbs.join("/")} line: ${line}`);
  }
  return [dlx, `shadcn@${SHADCN_VERSION}`, verb, ...rest];
}

const ONE_COMMANDS: OneCommand[] = [
  // The Installation page's first install, run as printed (from the same function) with stdin
  // closed: the theme, its three fonts by URL, ink-frame and speech-bubble. The theme's own
  // question ("You are about to install a new theme… Continue? (y/N)") is answered only by
  // --yes; without it the CLI exits 0 having written nothing, which the content check catches.
  {
    project: "one-command",
    items: [...SETUP_ITEMS],
    line: setCommand(SETUP_ITEMS, "pnpm"),
    installs: [
      "theme",
      "font-display",
      "font-dialogue",
      "font-dialogue-ja",
      "ink-frame",
      "speech-bubble",
    ],
  },
  // An item on a restyled primitive: pagination declares mangacn's button by URL in place of
  // stock's bare `button` (SPEC-components §4.1), so the installed button is mangacn's
  // (attribution header, InkFrame import), and it brings ink-frame. `shadcn init -d` (4.23)
  // writes stock's components/ui/button.tsx (`init -b base -p nova`, the documented form, does
  // not), so the add asks to overwrite it. With a bare
  // `button` the overwrite would write stock's again and fail this check.
  {
    project: "one-command-button",
    items: ["pagination"],
    installs: ["ink-frame", "button", "pagination"],
    overwrite: true,
  },
  // The same rule for toggle-group, which declares mangacn's toggle by URL in place of stock's
  // bare `toggle`: alone it must leave mangacn's toggle (attribution header, InkFrame import).
  // `shadcn init` writes no toggle, so there is nothing to overwrite.
  {
    project: "one-command-toggle-group",
    items: ["toggle-group"],
    installs: ["ink-frame", "toggle", "toggle-group"],
  },
];

/**
 * In a fresh project, `shadcn add` of `command.items` alone must install `command.installs`,
 * every one fetched from this build with the content EXPECTED_CONTENT asks for, and typecheck.
 */
async function oneCommandCheck(workDir: string, port: number, command: OneCommand) {
  const project = await createProject(workDir, command.project, port);
  projectDir = project;
  const items = command.items.map((name) => `@mangacn/${name}`);
  const flags = command.overwrite ? ["--yes", "--overwrite"] : ["--yes"];
  const args = command.line
    ? documentedArgs(command.line)
    : ["dlx", `shadcn@${SHADCN_VERSION}`, "add", ...items, ...flags];
  console.log(
    command.line
      ? `→ pnpm ${args.join(" ")} (the documented line, no TTY)`
      : `→ shadcn add ${[...items, ...flags].join(" ")} (one command)`,
  );
  served.length = 0;
  try {
    await run("pnpm", args, project);
  } catch (error) {
    const output = error instanceof SmokeError ? error.output : "";
    throw new SmokeError(`One-command install of ${items.join(" ")} failed`, output);
  }
  const problems = [
    ...command.installs
      .filter((name) => !served.includes(`/r/${name}.json`))
      .map((name) => `${name}.json was never fetched from the local registry`),
    ...contentProblems(project, command.installs),
  ];
  if (problems.length > 0) {
    throw new SmokeError(`One-command install check failed:\n  ${problems.join("\n  ")}`);
  }
  console.log("→ tsc --noEmit (one command)");
  try {
    await run("pnpm", ["exec", "tsc", "--noEmit"], project);
  } catch (error) {
    const output = error instanceof SmokeError ? error.output : "";
    throw new SmokeError("tsc --noEmit failed after the one-command install", output);
  }
  console.log(`✓ one command installed ${command.installs.join(", ")} and typechecked`);
}

/** A project file's text, or undefined when the run did not write it. */
function readProjectFile(project: string, file: string): string | undefined {
  const full = path.join(project, file);
  return existsSync(full) ? readFileSync(full, "utf8") : undefined;
}

/**
 * What a Create code must have left in a project's stylesheet: its base colours (light and
 * dark), pen and screentone, the colour mappings the registry:base path needs, the theme's
 * utilities, and (any look but the default) none of the default's papers.
 */
function createCssProblems(
  css: string | undefined,
  config: CreateConfig,
  cssFile: string,
  vite: boolean,
): string[] {
  if (css === undefined) return [`${cssFile} was not written`];
  const { light, dark } = baseValues(config.look);
  const needles = [
    `--ink: ${light.ink};`,
    `--paper: ${light.paper};`,
    `--spot: ${light.spot};`,
    `--ink: ${dark.ink};`,
    `--paper: ${dark.paper};`,
    `--spot: ${dark.spot};`,
    ...PEN_TOKENS.map((t) => `--${t}: ${config.pen[t]}${PEN_RANGES[t].unit};`),
    ...SCREENTONE_TOKENS.map((t) => `--${t}: ${config.screentone[t]}${SCREENTONE_RANGES[t].unit};`),
    "--color-background: var(--background);",
    "--color-border: var(--border);",
    "@utility halftone",
    // The chosen faces: Fontsource imports and the body font in Vite (Task C7).
    ...(vite
      ? [
          `@import "${DISPLAY_FACES[config.fonts.display].dependency}"`,
          `@import "${DIALOGUE_FACES[config.fonts.dialogue].dependency}"`,
          '@import "@fontsource/yusei-magic"',
          `--font-sans: ${VITE_FONT_SANS};`,
        ]
      : []),
  ];
  const problems = needles
    .filter((needle) => !css.includes(needle))
    .map((needle) => `${cssFile} lacks "${needle}"`);
  const isDefault = "preset" in config.look && config.look.preset === "default";
  if (!isDefault) {
    for (const needle of DEFAULT_PAPERS) {
      if (css.includes(needle)) problems.push(`${cssFile} still has the default "${needle}"`);
    }
  }
  return problems;
}

/**
 * A Next.js layout after a Create code: it loads the code's face for each role, and no other face
 * of that role (one loader per variable; an existing project's old face is replaced).
 */
function createLayoutProblems(layout: string, config: CreateConfig): string[] {
  const problems: string[] = [];
  for (const [role, faces, chosen] of [
    ["display", DISPLAY_FACES, config.fonts.display],
    ["dialogue", DIALOGUE_FACES, config.fonts.dialogue],
  ] as const) {
    for (const [id, face] of Object.entries(faces)) {
      const loads = layout.includes(`${face.import}(`);
      if (id === chosen && !loads) {
        problems.push(`app/layout.tsx does not load the ${role} face ${face.family}`);
      }
      if (id !== chosen && loads) {
        problems.push(`app/layout.tsx still loads ${face.family}, not this code's ${role} face`);
      }
    }
  }
  return problems;
}

/**
 * `--create=<code>`: the Create page's commands for a code, run as lib/create/commands.ts prints
 * them with the origin pointed at this server (which answers /r/create/* through
 * lib/create/serve.ts, as the routes do) and the CLI pinned. Next.js: a new project, then the
 * existing-project command over a project that has the default theme; each must fetch the
 * code's items from here, carry its look in globals.css, typecheck and build. `--vite`: the new
 * Vite project command, then the template's own build (`tsc -b && vite build`).
 */
async function createSmoke(code: string, vite: boolean) {
  const decoded = decode(code);
  if (!decoded.ok) throw new SmokeError(`--create=${code}: ${decoded.reason}`);
  const { config } = decoded;
  const workDir = mkdtempSync(path.join(tmpdir(), "mangacn-create-"));
  const server = await serveRegistry();
  const { port } = server.address() as AddressInfo;
  const origin = `http://127.0.0.1:${port}`;
  const commands = createCommands(config, "pnpm", origin);
  // The new project's own bundle; the existing-project command's is the plain `<code>.json`.
  let bundlePath = `/r/create/${commands.code}/${vite ? "vite" : "next"}.json`;
  const fetched = () => [
    bundlePath,
    `/r/create/${commands.code}/theme.json`,
    ...fontItemUrls(config.fonts, origin).map((url) => url.slice(origin.length)),
    ...kitItems(config.kit).map((name) => `/r/${name}.json`),
  ];
  console.log(`Create code ${code} (canonical ${commands.code}), ${vite ? "Vite" : "Next.js"}`);

  const step = async (label: string, args: string[], cwd: string) => {
    console.log(`→ ${label}`);
    try {
      await run("pnpm", args, cwd);
    } catch (error) {
      throw new SmokeError(`${label} failed`, error instanceof SmokeError ? error.output : "");
    }
  };
  const verify = (project: string, label: string) => {
    const cssFile = vite ? "src/index.css" : "app/globals.css";
    const problems = [
      ...fetched()
        .filter((url) => !served.includes(url))
        .map((url) => `${url} was never fetched from the local registry`),
      ...createCssProblems(readProjectFile(project, cssFile), config, cssFile, vite),
      ...(vite ? [] : fontVariableProblems(readProjectFile(project, "app/layout.tsx") ?? "")),
      ...(vite
        ? []
        : createLayoutProblems(readProjectFile(project, "app/layout.tsx") ?? "", config)),
    ];
    if (problems.length > 0) {
      throw new SmokeError(`${label}: Create check failed:\n  ${problems.join("\n  ")}`);
    }
  };
  const build = async (project: string) => {
    if (vite) {
      await step("pnpm run build (tsc -b && vite build)", ["run", "build"], project);
    } else {
      await step("tsc --noEmit", ["exec", "tsc", "--noEmit"], project);
      await step("next build", ["exec", "next", "build"], project);
    }
  };

  let failed = true;
  try {
    // A new project, in one command.
    const line = vite ? commands.viteProject : commands.nextProject;
    const project = path.join(workDir, PROJECT_NAME);
    projectDir = project;
    served.length = 0;
    await step(`${line} (as printed, CLI pinned)`, documentedArgs(line, ["init"]), workDir);
    verify(project, "new project");
    await build(project);
    console.log(
      `✓ new ${vite ? "Vite" : "Next.js"} project from code ${code}: installed and built`,
    );

    if (!vite) {
      // An existing project that has the default theme, then the existing-project command.
      const existing = path.join(workDir, "existing");
      projectDir = existing;
      const cli = ["dlx", `shadcn@${SHADCN_VERSION}`];
      await step(
        "shadcn init -t next -b base -p nova (the existing project)",
        [...cli, "init", "-t", "next", "-b", "base", "-p", "nova", "-n", "existing", "--yes"],
        workDir,
      );
      await step(
        "shadcn add theme.json (the default theme)",
        [...cli, "add", `${origin}/r/theme.json`, "--yes"],
        existing,
      );
      served.length = 0;
      bundlePath = `/r/create/${commands.code}.json`;
      await step(
        `${commands.existingProject} (as printed, CLI pinned)`,
        documentedArgs(commands.existingProject),
        existing,
      );
      verify(existing, "existing project");
      await build(existing);
      console.log(`✓ existing project with the default theme took code ${code} and built`);
    }
    failed = false;
  } finally {
    server.close();
    if (failed) console.error(`Temp project kept for inspection: ${projectDir}`);
    else rmSync(workDir, { recursive: true, force: true, maxRetries: 3 });
  }
}

async function main() {
  const catalogPath = path.join(outputDir, "registry.json");
  if (!existsSync(catalogPath)) {
    throw new SmokeError("public/r/registry.json not found. Run `pnpm registry:build` first.");
  }
  const catalog = JSON.parse(readFileSync(catalogPath, "utf8")) as { items: CatalogItem[] };
  // The variant items (`c-<component>-<n>`, pnpm gen:variants) have their own index, out of
  // registry.json: a full run leaves them out, and `--only=c-stamp-3` reaches them.
  const variantIndex = path.join(outputDir, VARIANT_INDEX_FILE);
  const variantItems = existsSync(variantIndex)
    ? (JSON.parse(readFileSync(variantIndex, "utf8")) as { items: CatalogItem[] }).items
    : [];
  const listed = catalog.items.map((item) => item.name);
  for (const name of INSTALL_FIRST) {
    if (!listed.includes(name)) throw new SmokeError(`"${name}" is missing from the catalog`);
  }
  const { only, changed, create, vite } = parseArgs(process.argv.slice(2));
  if (create !== undefined) {
    await createSmoke(create, vite);
    return;
  }
  let requested: string[] | undefined;
  if (only) requested = only;
  else if (changed) {
    requested = changedItems(listed);
    if (requested === undefined) {
      console.log(
        "→ --changed: a catalog, smoke or registry-library file changed; smoking every item",
      );
    } else if (requested.length === 0) {
      console.log(
        "✓ --changed: nothing under registry/ differs from origin/main; nothing to smoke",
      );
      return;
    }
  }
  const known = only ? [...catalog.items, ...variantItems] : catalog.items;
  const selected = requested === undefined ? undefined : withDependencies(known, requested);
  const items = selected ? known.filter((item) => selected.has(item.name)) : catalog.items;
  const names = familyOrder(installOrder(items, INSTALL_FIRST), items);
  // A variant's files are checked right after its own add, before a sibling overwrites them.
  const variants = new Set(installFamilies(items).flat());
  const label = selected ? `${names.length} of ${listed.length}` : `${names.length}`;
  console.log(`Smoke-installing ${label} item(s): ${names.join(", ")}`);
  // The overwrite check needs the three stock items it pre-installs and the page that uses them.
  const checkOverwrite = STOCK_PREINSTALL.every((stock) => names.includes(stock.name));
  if (!checkOverwrite)
    console.log("→ partial set: skipping the stock pre-install and overwrite check");

  const workDir = mkdtempSync(path.join(tmpdir(), "mangacn-smoke-"));
  const project = path.join(workDir, "app");
  projectDir = project;
  const server = await serveRegistry();
  const { port } = server.address() as AddressInfo;

  let failed = true;
  try {
    await createProject(workDir, "app", port);

    for (const stock of checkOverwrite ? STOCK_PREINSTALL : []) {
      console.log(`→ shadcn add ${stock.name} (stock, to be overwritten)`);
      await run("pnpm", ["dlx", `shadcn@${SHADCN_VERSION}`, "add", stock.name, "--yes"], project);
      const full = path.join(project, stock.file);
      if (!existsSync(full) || readFileSync(full, "utf8").includes(ATTRIBUTION)) {
        throw new SmokeError(`Stock ${stock.name} did not install a stock ${stock.file}`);
      }
    }
    if (checkOverwrite) {
      // Use the stock items as a consumer would; the mangacn overwrites must keep this building.
      const smokeDir = path.join(project, "app", "smoke");
      mkdirSync(smokeDir, { recursive: true });
      writeFileSync(path.join(smokeDir, "page.tsx"), STOCK_USAGE_PAGE);
    }

    const registry = loadRegistry();
    const sources = new Map(registry.items.map((item) => [item.name, item]));
    const owners = new Map<string, string>();
    const missing: string[] = [];
    for (const name of names) {
      console.log(`→ shadcn add @mangacn/${name}`);
      const before = snapshot(project);
      try {
        await run(
          "pnpm",
          ["dlx", `shadcn@${SHADCN_VERSION}`, "add", `@mangacn/${name}`, "--yes", "--overwrite"],
          project,
        );
      } catch (error) {
        const output = error instanceof SmokeError ? error.output : "";
        throw new SmokeError(`Item "${name}" failed to install`, output);
      }
      for (const [file, hash] of snapshot(project)) {
        if (before.get(file) !== hash && file !== "package.json" && file !== "pnpm-lock.yaml") {
          owners.set(file, name);
        }
      }
      if (variants.has(name)) {
        missing.push(...contentProblems(project, [name]));
        // Its variant renders from a copy: the next sibling overwrites these install paths.
        const source = sources.get(name);
        if (source) copyVariant(project, source);
      }
    }

    console.log("→ installed content");
    missing.push(
      ...contentProblems(
        project,
        names.filter((name) => !variants.has(name)),
      ),
      ...landingProblems(project, items),
    );
    if (missing.length > 0) {
      throw new SmokeError(`Installed content check failed:\n  ${missing.join("\n  ")}`);
    }

    // Every requested item's default variant on its category's page, prerendered by next build.
    const { entries, skipped } = smokeEntries(
      registry.items,
      names,
      requested ?? names,
      variants,
      readRepoFile,
    );
    for (const { file, content } of smokePageFiles(entries))
      writeProjectFile(project, file, content);
    for (const entry of entries) owners.set(variantFile(entry), entry.name);
    const categories = [...new Set(entries.map((entry) => entry.category))];
    console.log(`→ smoke pages: ${entries.length} item(s) on app/smoke/{${categories.join(",")}}`);
    for (const { name, reason } of skipped) console.log(`  not rendered: ${name} (${reason})`);

    const check = async (label: string, args: string[]) => {
      console.log(`→ ${label}`);
      try {
        await run("pnpm", args, project);
      } catch (error) {
        const output = error instanceof SmokeError ? error.output : "";
        const culprits = blame(output, owners);
        const who = culprits.length > 0 ? `item(s) ${culprits.join(", ")}` : "no specific item";
        throw new SmokeError(`${label} failed (${who})`, output);
      }
    };
    await check("tsc --noEmit", ["exec", "tsc", "--noEmit"]);
    await check("next build", ["exec", "next", "build"]);
    console.log(
      `✓ ${names.length} item(s) installed, typechecked and built; ${entries.length} prerendered`,
    );

    for (const command of ONE_COMMANDS) {
      if (requested && !command.items.every((name) => requested.includes(name))) {
        console.log(`→ partial set: skipping the one-command check of ${command.items.join(", ")}`);
      } else {
        await oneCommandCheck(workDir, port, command);
      }
    }

    failed = false;
  } finally {
    server.close();
    if (failed) {
      console.error(`Temp project kept for inspection: ${projectDir}`);
    } else {
      rmSync(workDir, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}

/** Catalog size for the time budget; a missing catalog is reported by main(). */
function itemCount(): number {
  try {
    const catalog = JSON.parse(readFileSync(path.join(outputDir, "registry.json"), "utf8"));
    return (catalog as { items: unknown[] }).items.length;
  } catch {
    return 0;
  }
}

// Run only as a script (`pnpm registry:smoke`), so a test can import the tables above.
const invoked = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (invoked) {
  // Each one-command check builds a project of its own: setup budget again per command. A
  // Create run builds two projects, each a setup budget plus its kit.
  const timeoutMs = process.argv.some((arg) => arg.startsWith("--create="))
    ? 3 * BASE_TIMEOUT_MS
    : (1 + ONE_COMMANDS.length) * BASE_TIMEOUT_MS + PER_ITEM_TIMEOUT_MS * itemCount();
  const timer = setTimeout(() => {
    if (currentChild) killTree(currentChild);
    console.error(`✗ registry smoke timed out after ${timeoutMs / 60000} min`);
    if (projectDir) console.error(`Temp project kept for inspection: ${projectDir}`);
    process.exit(1);
  }, timeoutMs);

  main()
    .then(() => {
      clearTimeout(timer);
    })
    .catch((error: unknown) => {
      clearTimeout(timer);
      if (error instanceof SmokeError && error.output) console.error(error.output.trimEnd());
      console.error(`✗ ${error instanceof Error ? error.message : String(error)}`);
      process.exit(1);
    });
}
