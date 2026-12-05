"use client";

import { CheckIcon } from "lucide-react";
import { cn } from "~/lib/utils";
import { FORM_THEMES, formThemeStyle, getFormTheme, type FormThemeId } from "~/lib/form-themes";

/** A tiny drawing of a form in the theme: page, card, a field and the submit button. */
function ThemeSwatch({ id }: { id: FormThemeId }) {
  const theme = getFormTheme(id);
  return (
    <div
      className={cn("flex h-16 w-full flex-col justify-center gap-1 px-2.5", theme.dark && "dark")}
      style={formThemeStyle(theme)}
      aria-hidden
    >
      <div className="h-1 w-full rounded-full bg-primary" />
      <div className="flex flex-col gap-1 rounded-[calc(var(--radius)*0.6)] border bg-card p-1.5">
        <div className="h-1 w-3/5 rounded-full bg-foreground/80" />
        <div className="h-2.5 w-full rounded-[calc(var(--radius)*0.4)] border bg-background" />
        <div className="h-2 w-6 rounded-[calc(var(--radius)*0.4)] bg-primary" />
      </div>
    </div>
  );
}

/** Grid of every form theme; one is always selected. */
export function FormThemePicker({
  value,
  onChange,
  className,
  disabled,
}: {
  value: FormThemeId;
  onChange: (id: FormThemeId) => void;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Form theme"
      className={cn("grid grid-cols-3 gap-2 sm:grid-cols-4", className)}
    >
      {FORM_THEMES.map((theme) => {
        const selected = theme.id === value;
        return (
          <button
            key={theme.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            title={theme.description}
            onClick={() => onChange(theme.id)}
            className={cn(
              "group relative flex flex-col overflow-hidden rounded-lg border text-left transition-all outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
              selected ? "border-primary ring-2 ring-primary/30" : "hover:border-foreground/30",
            )}
          >
            <ThemeSwatch id={theme.id} />
            <span className="flex items-center justify-between gap-1 border-t bg-card px-2 py-1.5 text-xs font-medium">
              <span className="truncate">{theme.name}</span>
              {selected && <CheckIcon className="size-3.5 shrink-0 text-primary" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Larger sample of a form in the theme, for the theme dialog. */
export function FormThemePreview({
  themeId,
  title,
  description,
  className,
}: {
  themeId: FormThemeId;
  title: string;
  description?: string | null;
  className?: string;
}) {
  const theme = getFormTheme(themeId);
  return (
    <div
      className={cn("overflow-hidden rounded-lg border", theme.dark && "dark", className)}
      style={formThemeStyle(theme)}
    >
      <div className="h-1.5 bg-primary" />
      <div className="flex flex-col gap-3 p-4">
        <div className="rounded-[var(--radius)] border border-t-4 border-t-primary bg-card p-4 shadow-sm">
          <p className="truncate text-lg font-bold tracking-tight text-card-foreground">{title || "Untitled form"}</p>
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
            {description || "People see this page when they open your link."}
          </p>
        </div>
        <div className="flex flex-col gap-2 rounded-[var(--radius)] border bg-card p-4 shadow-sm">
          <p className="text-sm font-medium text-card-foreground">
            Your name<span className="ml-0.5 text-destructive">*</span>
          </p>
          <div className="h-9 rounded-[calc(var(--radius)-2px)] border border-input bg-transparent px-3 text-sm leading-9 text-muted-foreground">
            Your answer
          </div>
        </div>
        <div className="flex flex-col gap-2 rounded-[var(--radius)] border bg-card p-4 shadow-sm">
          <p className="text-sm font-medium text-card-foreground">Would you recommend us?</p>
          <div className="grid max-w-xs grid-cols-2 gap-2">
            <span className="flex items-center gap-2 rounded-[calc(var(--radius)-2px)] border border-primary bg-primary/5 p-2 text-sm text-card-foreground">
              <span className="flex size-4 items-center justify-center rounded-full border border-primary">
                <span className="size-2 rounded-full bg-primary" />
              </span>
              Yes
            </span>
            <span className="flex items-center gap-2 rounded-[calc(var(--radius)-2px)] border p-2 text-sm text-card-foreground">
              <span className="size-4 rounded-full border border-input" />
              No
            </span>
          </div>
        </div>
        <span className="inline-flex h-9 w-fit items-center rounded-[calc(var(--radius)-2px)] bg-primary px-4 text-sm font-medium text-primary-foreground">
          Submit
        </span>
      </div>
    </div>
  );
}
