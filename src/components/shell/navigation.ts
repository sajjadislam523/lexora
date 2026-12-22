import {
  BarChart3,
  BookMarked,
  Dumbbell,
  Home,
  Mic,
  Palette,
  PenLine,
  Search,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type NavEntry = {
  id: string;
  href: string;
  label: string;
  icon: LucideIcon;
  /** One line describing the page, used by the header and placeholders. */
  description: string;
  /** Honest build status shown on placeholder screens. */
  status: string;
  /** Set while the screen shows sample data: the top bar marks it "Prototype" and says why. */
  prototype?: string;
  /** What the finished screen will do — shown on placeholders. */
  plans?: string[];
  /** Built screens worth visiting from a placeholder. */
  seeAlso?: { label: string; href: string }[];
};

/** Primary destinations, in sidebar order. */
export const PRIMARY_NAV: NavEntry[] = [
  {
    id: "home",
    href: "/home",
    label: "Home",
    icon: Home,
    description: "What's ready to review, your language bank and your recurring mistakes.",
    status: "Available.",
  },
  {
    id: "finder",
    href: "/finder",
    label: "Language Finder",
    icon: Search,
    description: "Describe what you want to say and find the language that fits.",
    status: "Available.",
  },
  {
    id: "bank",
    href: "/bank",
    label: "Language bank",
    icon: BookMarked,
    description: "Everything you’ve saved, and when it comes back.",
    status: "Available.",
  },
  {
    id: "practice",
    href: "/practice",
    label: "Practice",
    icon: Dumbbell,
    description: "Short reviews of the language you’ve saved, when each one is due.",
    status: "Available.",
  },
  {
    id: "writing",
    href: "/writing",
    label: "Writing Lab",
    icon: PenLine,
    description: "Practise IELTS Academic Writing Task 1 and Task 2, and come back to your drafts.",
    status: "Available.",
  },
  {
    id: "speaking",
    href: "/speaking",
    label: "Speaking Lab",
    icon: Mic,
    description:
      "Practise Speaking Parts 1 to 3: record an answer, play it back and rate it yourself.",
    status: "Planned for Phase 11 — Speaking Lab.",
    plans: [
      "Answer Part 1, 2 and 3 questions, with a cue card and timers for Part 2",
      "Record an answer, replay it in this browser and rate it yourself",
      "See useful expressions for the topic, and save the ones you want",
    ],
    seeAlso: [
      {
        label: "Writing vs speaking in the Finder",
        href: "/finder?q=natural+speaking+alternative+to+furthermore",
      },
    ],
  },
];

/**
 * Planned screens with an honest placeholder route but no place in the sidebar or the command
 * palette (Phase 5 D20): reachable by URL, with their own title and status.
 */
export const HIDDEN_NAV: NavEntry[] = [
  {
    id: "progress",
    href: "/progress",
    label: "Progress",
    icon: BarChart3,
    description: "Mastery by category and how your recall is developing.",
    status: "Planned for a later phase, once there is enough review history to show.",
    plans: [
      "Mastery by kind of language, based on what you actually recall",
      "Weak areas and recurring mistakes over time",
      "No streaks or points — just an honest picture of your progress",
    ],
    seeAlso: [{ label: "Go to Home", href: "/home" }],
  },
];

/** Secondary destinations, pinned to the bottom of the sidebar. */
export const SECONDARY_NAV: NavEntry[] = [
  {
    id: "design-system",
    href: "/design-system",
    label: "Design system",
    icon: Palette,
    description: "Tokens, components and patterns.",
    status: "Available.",
  },
  {
    id: "settings",
    href: "/settings",
    label: "Settings",
    icon: Settings,
    description: "Your profile, learning goals and account.",
    status: "Available.",
  },
];

export const ALL_NAV = [...PRIMARY_NAV, ...SECONDARY_NAV, ...HIDDEN_NAV];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function findNavEntry(pathname: string) {
  return ALL_NAV.find((entry) => isActive(pathname, entry.href));
}

/** Pages inside a destination: the top bar shows "Writing Lab / Task 1". Not in the navigation. */
const SUB_PAGES: Record<string, { parentId: string; label: string }> = {
  "/writing/task-1": { parentId: "writing", label: "Task 1" },
  "/writing/task-2": { parentId: "writing", label: "Task 2" },
  "/writing/history": { parentId: "writing", label: "History" },
  "/speaking/part-1": { parentId: "speaking", label: "Part 1" },
  "/speaking/part-2": { parentId: "speaking", label: "Part 2" },
  "/speaking/part-3": { parentId: "speaking", label: "Part 3" },
};

/** The same, for pages with an ID in their address. The page itself shows the full title. */
const SUB_PAGE_PREFIXES = [
  { prefix: "/writing/prompts/", parentId: "writing", label: "Prompt" },
  { prefix: "/writing/attempts/", parentId: "writing", label: "Attempt" },
];

/** Breadcrumb for the top bar. Language pages are public and render outside the app shell. */
export function resolveBreadcrumb(pathname: string): { parent?: NavEntry; label: string } {
  const page =
    SUB_PAGES[pathname] ?? SUB_PAGE_PREFIXES.find(({ prefix }) => pathname.startsWith(prefix));
  if (page) return { parent: getNavEntry(page.parentId), label: page.label };
  return { label: findNavEntry(pathname)?.label ?? "Lexora" };
}

export function getNavEntry(id: string): NavEntry {
  const entry = ALL_NAV.find((e) => e.id === id);
  if (!entry) throw new Error(`Unknown navigation entry: ${id}`);
  return entry;
}
