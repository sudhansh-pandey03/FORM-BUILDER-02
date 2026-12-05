import type { CSSProperties } from "react";
import type { RouterOutputs } from "@repo/trpc/client";

/** Theme ids come from the server (FORM_THEME_IDS), so the two lists can't drift apart. */
export type FormThemeId = NonNullable<RouterOutputs["form"]["getForm"]>["theme"];

export const DEFAULT_FORM_THEME: FormThemeId = "default";

type FontKind = "sans" | "serif" | "mono";

export type FormTheme = {
  id: FormThemeId;
  name: string;
  description: string;
  dark: boolean;
  font: FontKind;
  /** Corner rounding of cards, inputs and buttons. */
  radius: string;
  colors: {
    /** Behind everything; may be a gradient. */
    page: string;
    background: string;
    card: string;
    foreground: string;
    mutedForeground: string;
    primary: string;
    primaryForeground: string;
    border: string;
  };
};

type ThemeInput = Omit<FormTheme, "id" | "dark" | "font" | "radius" | "colors"> & {
  dark?: boolean;
  font?: FontKind;
  radius?: string;
  colors: Omit<FormTheme["colors"], "background" | "card" | "primaryForeground"> &
    Partial<Pick<FormTheme["colors"], "background" | "card" | "primaryForeground">>;
};

const DEFINITIONS: Record<FormThemeId, ThemeInput> = {
  default: {
    name: "Classic",
    description: "Clean white with indigo",
    colors: { page: "#f7f7f8", foreground: "#0a0a0a", mutedForeground: "#737373", primary: "#4f46e5", border: "#e5e5e5" },
  },
  ocean: {
    name: "Ocean",
    description: "Calm deep blue",
    colors: { page: "#eef6fb", foreground: "#0c2a3e", mutedForeground: "#4b6a80", primary: "#0369a1", border: "#d3e4ee" },
  },
  forest: {
    name: "Forest",
    description: "Fresh greens",
    colors: { page: "#eef5ef", foreground: "#14281d", mutedForeground: "#4f6b58", primary: "#15803d", border: "#d4e5d8" },
  },
  sunset: {
    name: "Sunset",
    description: "Warm orange glow",
    colors: {
      page: "linear-gradient(160deg, #fff1e6 0%, #ffe4e1 100%)",
      foreground: "#3b1d0f",
      mutedForeground: "#7c5a48",
      primary: "#c2410c",
      border: "#f3dccd",
    },
  },
  rose: {
    name: "Rose",
    description: "Bold pink-red",
    colors: { page: "#fff1f3", foreground: "#3f0d1a", mutedForeground: "#80505d", primary: "#e11d48", border: "#f6d5dc" },
  },
  lavender: {
    name: "Lavender",
    description: "Soft violet",
    colors: { page: "#f5f3ff", foreground: "#2e1065", mutedForeground: "#6b5b8c", primary: "#7c3aed", border: "#e4dcfb" },
  },
  mint: {
    name: "Mint",
    description: "Cool teal",
    colors: { page: "#ecfdf8", foreground: "#083c35", mutedForeground: "#4a706a", primary: "#0f766e", border: "#cdeee6" },
  },
  honey: {
    name: "Honey",
    description: "Golden amber",
    colors: { page: "#fffbeb", foreground: "#3a2a05", mutedForeground: "#7a6438", primary: "#b45309", border: "#f3e3b5" },
  },
  crimson: {
    name: "Crimson",
    description: "Classic deep red",
    colors: { page: "#faf5f5", foreground: "#2a0a0a", mutedForeground: "#7a5555", primary: "#b91c1c", border: "#ecdcdc" },
  },
  slate: {
    name: "Monochrome",
    description: "Black and white, minimal",
    radius: "0.375rem",
    colors: { page: "#f4f4f5", foreground: "#09090b", mutedForeground: "#71717a", primary: "#18181b", border: "#e4e4e7" },
  },
  sky: {
    name: "Sky",
    description: "Airy blue, rounded",
    radius: "1rem",
    colors: {
      page: "linear-gradient(180deg, #e0f2fe 0%, #f8fafc 60%)",
      foreground: "#0b2540",
      mutedForeground: "#52677d",
      primary: "#0369a1",
      border: "#d6e6f2",
    },
  },
  coral: {
    name: "Coral",
    description: "Lively and friendly",
    colors: { page: "#fff5f2", foreground: "#3d1610", mutedForeground: "#83594f", primary: "#d1381f", border: "#f5dbd3" },
  },
  sakura: {
    name: "Sakura",
    description: "Pastel blossom pink",
    radius: "1rem",
    colors: {
      page: "linear-gradient(160deg, #fdf2f8 0%, #fce7f3 100%)",
      foreground: "#4a1035",
      mutedForeground: "#8a5576",
      primary: "#be185d",
      border: "#f6d3e6",
    },
  },
  arctic: {
    name: "Arctic",
    description: "Muted Nordic blue-grey",
    colors: { page: "#eceff4", foreground: "#2e3440", mutedForeground: "#5f6b7d", primary: "#4c6a92", border: "#d8dee9" },
  },
  sage: {
    name: "Sage",
    description: "Earthy olive green",
    colors: { page: "#f1f4ee", foreground: "#232b1e", mutedForeground: "#6a7561", primary: "#56703f", border: "#dde3d5" },
  },
  coffee: {
    name: "Coffee",
    description: "Cosy browns with a serif",
    font: "serif",
    colors: {
      page: "#f5efe6",
      card: "#fffaf3",
      foreground: "#2b1d12",
      mutedForeground: "#7d6a5a",
      primary: "#6f4e37",
      border: "#e6d9c7",
    },
  },
  paper: {
    name: "Editorial",
    description: "Newspaper serif, square corners",
    font: "serif",
    radius: "0rem",
    colors: {
      page: "#f4f1ea",
      card: "#fdfcf8",
      foreground: "#111111",
      mutedForeground: "#5c5c5c",
      primary: "#111111",
      border: "#d9d4c7",
    },
  },
  candy: {
    name: "Candy",
    description: "Playful pastel gradient",
    radius: "1.25rem",
    colors: {
      page: "linear-gradient(135deg, #fde68a 0%, #fbcfe8 50%, #bfdbfe 100%)",
      foreground: "#2a1747",
      mutedForeground: "#6d5a86",
      primary: "#9333ea",
      border: "#eadcf7",
    },
  },
  royal: {
    name: "Royal",
    description: "Deep indigo with gold",
    dark: true,
    colors: {
      page: "linear-gradient(160deg, #1e1b4b 0%, #312e81 100%)",
      background: "#1e1b4b",
      card: "#262262",
      foreground: "#f5f3ff",
      mutedForeground: "#b8b3e0",
      primary: "#fbbf24",
      primaryForeground: "#1e1b4b",
      border: "#3d3888",
    },
  },
  midnight: {
    name: "Midnight",
    description: "Dark navy with bright blue",
    dark: true,
    colors: {
      page: "#0b1120",
      background: "#0b1120",
      card: "#111a2e",
      foreground: "#e2e8f0",
      mutedForeground: "#94a3b8",
      primary: "#3b82f6",
      border: "#1f2a44",
    },
  },
  graphite: {
    name: "Graphite",
    description: "Charcoal with lime",
    dark: true,
    colors: {
      page: "#121212",
      background: "#121212",
      card: "#1c1c1c",
      foreground: "#ededed",
      mutedForeground: "#a1a1a1",
      primary: "#a3e635",
      primaryForeground: "#1a2e05",
      border: "#2e2e2e",
    },
  },
  neon: {
    name: "Neon",
    description: "Night-club pink glow",
    dark: true,
    colors: {
      page: "radial-gradient(circle at top, #2a0b3d 0%, #0d0716 70%)",
      background: "#0d0716",
      card: "#170d26",
      foreground: "#f5e9ff",
      mutedForeground: "#b59bc9",
      primary: "#f472b6",
      primaryForeground: "#2a0a1d",
      border: "#33204a",
    },
  },
  terminal: {
    name: "Terminal",
    description: "Green-on-black monospace",
    dark: true,
    font: "mono",
    radius: "0.25rem",
    colors: {
      page: "#050a05",
      background: "#050a05",
      card: "#0a140a",
      foreground: "#c8f7c5",
      mutedForeground: "#6fa36b",
      primary: "#22c55e",
      primaryForeground: "#031a09",
      border: "#1b3a1b",
    },
  },
  aurora: {
    name: "Aurora",
    description: "Teal-to-indigo night sky",
    dark: true,
    colors: {
      page: "linear-gradient(160deg, #042f2e 0%, #1e1b4b 100%)",
      background: "#0b1f2a",
      card: "#0f2233",
      foreground: "#e6fffb",
      mutedForeground: "#8fb8b4",
      primary: "#2dd4bf",
      primaryForeground: "#042f2e",
      border: "#1d3b4d",
    },
  },
};

export const FORM_THEMES: FormTheme[] = (Object.keys(DEFINITIONS) as FormThemeId[]).map((id) => {
  const t = DEFINITIONS[id];
  return {
    ...t,
    id,
    dark: t.dark ?? false,
    font: t.font ?? "sans",
    radius: t.radius ?? "0.625rem",
    colors: {
      ...t.colors,
      background: t.colors.background ?? "#ffffff",
      card: t.colors.card ?? "#ffffff",
      primaryForeground: t.colors.primaryForeground ?? "#ffffff",
    },
  };
});

const BY_ID = new Map(FORM_THEMES.map((t) => [t.id, t]));

export function getFormTheme(id: string | null | undefined): FormTheme {
  return BY_ID.get(id as FormThemeId) ?? BY_ID.get(DEFAULT_FORM_THEME)!;
}

const FONTS: Record<FontKind, string> = {
  sans: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
  serif: 'ui-serif, Georgia, Cambria, "Times New Roman", serif',
  mono: "var(--font-geist-mono), ui-monospace, SFMono-Regular, monospace",
};

/**
 * Inline style that re-points the app's design tokens (the CSS variables Tailwind's
 * colour utilities read) at the theme, so every component inside renders in it.
 * Pair it with the `dark` class when `theme.dark` so `dark:` variants match.
 */
export function formThemeStyle(theme: FormTheme): CSSProperties {
  const c = theme.colors;
  const subtle = `color-mix(in oklab, ${c.foreground} 7%, ${c.card})`;
  const vars: Record<string, string> = {
    "--background": c.background,
    "--foreground": c.foreground,
    "--card": c.card,
    "--card-foreground": c.foreground,
    "--popover": c.card,
    "--popover-foreground": c.foreground,
    "--primary": c.primary,
    "--primary-foreground": c.primaryForeground,
    "--secondary": subtle,
    "--secondary-foreground": c.foreground,
    "--muted": subtle,
    "--muted-foreground": c.mutedForeground,
    "--accent": subtle,
    "--accent-foreground": c.foreground,
    "--destructive": theme.dark ? "#f87171" : "#dc2626",
    "--border": c.border,
    "--input": c.border,
    "--ring": c.primary,
    "--radius": theme.radius,
  };
  return {
    ...(vars as CSSProperties),
    background: c.page,
    color: c.foreground,
    fontFamily: FONTS[theme.font],
    colorScheme: theme.dark ? "dark" : "light",
  };
}
