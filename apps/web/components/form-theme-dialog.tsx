"use client";

import { useEffect, useState } from "react";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { FormThemePicker, FormThemePreview } from "~/components/form-theme-picker";
import { getFormTheme, type FormThemeId } from "~/lib/form-themes";

/** Choose the look of an existing form, with a live preview, then save. */
export function FormThemeDialog({
  open,
  onOpenChange,
  currentTheme,
  title,
  description,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentTheme: FormThemeId;
  title: string;
  description?: string | null;
  onSave: (theme: FormThemeId) => Promise<void>;
}) {
  const [theme, setTheme] = useState<FormThemeId>(currentTheme);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setTheme(currentTheme);
  }, [open, currentTheme]);

  const save = async () => {
    setSaving(true);
    try {
      await onSave(theme);
    } finally {
      setSaving(false);
    }
  };

  const selected = getFormTheme(theme);

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Form theme</DialogTitle>
          <DialogDescription>Pick how your form looks to the people who fill it in.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-[1fr_minmax(0,20rem)]">
          <FormThemePicker
            value={theme}
            onChange={setTheme}
            disabled={saving}
            className="max-h-[55vh] overflow-y-auto p-1 pr-2"
          />
          <div className="flex flex-col gap-2">
            <p className="text-sm">
              <span className="font-medium">{selected.name}</span>
              <span className="text-muted-foreground"> — {selected.description}</span>
            </p>
            <FormThemePreview themeId={theme} title={title} description={description} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || theme === currentTheme}>
            {saving ? "Saving..." : "Apply theme"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
