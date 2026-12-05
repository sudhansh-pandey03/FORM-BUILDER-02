"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckIcon, Loader2Icon, SparklesIcon, TriangleAlertIcon } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { Textarea } from "~/components/ui/textarea";
import { cn } from "~/lib/utils";
import { trpc } from "~/trpc/client";
import { useAiFormJob, useGenerateFormWithAI } from "~/hooks/api/form";
import { FormThemePicker } from "~/components/form-theme-picker";
import { DEFAULT_FORM_THEME, type FormThemeId } from "~/lib/form-themes";

const EXAMPLES = [
  "Customer review form for my café",
  "RSVP for a team offsite on 12 December",
  "Job application for a junior web developer",
  "Feedback survey after an online course",
];

const MAX_PROMPT = 1000;

type Phase = "input" | "working" | "failed";

const STEPS = [
  { key: "QUEUED", label: "Queued" },
  { key: "RUNNING", label: "Writing your questions" },
  { key: "COMPLETED", label: "Saving the form" },
] as const;

/** "Create with AI": describe a form, an Inngest workflow builds it, then we open it in the editor. */
export function AiFormDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const utils = trpc.useUtils();
  const [prompt, setPrompt] = useState("");
  const [theme, setTheme] = useState<FormThemeId>(DEFAULT_FORM_THEME);
  const [phase, setPhase] = useState<Phase>("input");
  const [jobId, setJobId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const { generateFormWithAIAsync, isPending } = useGenerateFormWithAI();
  const { job } = useAiFormJob(phase === "working" ? jobId : null);
  const handled = useRef<string | null>(null);

  // Reset when the dialog is reopened.
  useEffect(() => {
    if (open) {
      setPhase("input");
      setJobId(null);
      setError(null);
      setSlow(false);
      handled.current = null;
    }
  }, [open]);

  // Let people know it's still going if the AI is slow.
  useEffect(() => {
    if (phase !== "working") return;
    const t = setTimeout(() => setSlow(true), 25_000);
    return () => clearTimeout(t);
  }, [phase]);

  // React to the job finishing.
  useEffect(() => {
    if (!job || handled.current === job.id) return;
    if (job.status === "COMPLETED" && job.formId) {
      handled.current = job.id;
      void utils.form.invalidate();
      toast.success("Your form is ready — review it, then share the link");
      onOpenChange(false);
      router.push(`/dashboard/forms/${job.formId}`);
    } else if (job.status === "FAILED") {
      handled.current = job.id;
      setError(job.error ?? "Something went wrong. Please try again.");
      setPhase("failed");
    }
  }, [job, onOpenChange, router, utils]);

  const start = async () => {
    const text = prompt.trim();
    if (text.length < 5) {
      setError("Describe the form you want in a few words.");
      return;
    }
    setError(null);
    try {
      const { jobId: id } = await generateFormWithAIAsync({ prompt: text, theme });
      setJobId(id);
      setSlow(false);
      setPhase("working");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start. Please try again.");
    }
  };

  const status = job?.status ?? "QUEUED";
  const activeIndex = STEPS.findIndex((s) => s.key === status);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SparklesIcon className="size-5 text-primary" />
            Create a form with AI
          </DialogTitle>
          <DialogDescription>
            Describe what the form is for. AI writes the title and questions; you can edit everything afterwards.
          </DialogDescription>
        </DialogHeader>

        {phase === "working" ? (
          <div className="space-y-4 py-2" aria-live="polite">
            <ol className="space-y-3">
              {STEPS.map((s, i) => {
                const done = i < activeIndex || status === "COMPLETED";
                const active = i === activeIndex && status !== "COMPLETED";
                return (
                  <li key={s.key} className="flex items-center gap-3 text-sm">
                    <span
                      className={cn(
                        "flex size-6 items-center justify-center rounded-full border",
                        done && "border-primary bg-primary text-primary-foreground",
                        active && "border-primary text-primary",
                      )}
                    >
                      {done ? <CheckIcon className="size-3.5" /> : active ? <Loader2Icon className="size-3.5 animate-spin" /> : i + 1}
                    </span>
                    <span className={cn(!done && !active && "text-muted-foreground")}>{s.label}</span>
                  </li>
                );
              })}
            </ol>
            <p className="rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">
              “{prompt.trim().slice(0, 140)}
              {prompt.trim().length > 140 ? "…" : ""}”
            </p>
            {slow && (
              <p className="text-xs text-muted-foreground">
                This is taking a little longer than usual. You can close this window — the form will appear in your
                Forms list when it&apos;s ready.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <Textarea
              autoFocus
              rows={4}
              maxLength={MAX_PROMPT}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void start();
              }}
              placeholder="e.g. A customer review form for my café. Ask for their name, a rating out of 10, whether they'd recommend us, and what we could improve."
              aria-label="Describe your form"
            />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Tip: mention who fills it in and what you want to learn.</span>
              <span className="tabular-nums">
                {prompt.length}/{MAX_PROMPT}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setPrompt(ex)}
                  className="rounded-full border px-3 py-1 text-xs transition-colors hover:border-primary hover:text-primary"
                >
                  {ex}
                </button>
              ))}
            </div>
            <div className="space-y-2 pt-1">
              <p className="text-sm font-medium">Theme</p>
              <FormThemePicker
                value={theme}
                onChange={setTheme}
                disabled={isPending}
                className="max-h-48 overflow-y-auto p-1 sm:grid-cols-6"
              />
            </div>
            {error && (
              <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            )}
          </div>
        )}

        <DialogFooter>
          {phase === "working" ? (
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
                Cancel
              </Button>
              <Button onClick={start} disabled={isPending || prompt.trim().length < 5}>
                {isPending ? <Loader2Icon className="size-4 animate-spin" /> : <SparklesIcon className="size-4" />}
                {phase === "failed" ? "Try again" : "Generate form"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
