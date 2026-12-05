"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  ClipboardListIcon,
  InboxIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";

import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, CardAction } from "~/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Input } from "~/components/ui/input";
import { Skeleton } from "~/components/ui/skeleton";
import { PageHeader } from "~/components/page-header";
import { ConfirmDialog } from "~/components/confirm-dialog";
import { FormDetailsDialog } from "~/components/form-details-dialog";
import { AiFormDialog } from "~/components/ai-form-dialog";
import { ShareFormButton } from "~/components/share-form-button";
import { useCreateForm, useDeleteForm, useListForms, useUpdateForm } from "~/hooks/api/form";
import { formatDate, formatRelative } from "~/lib/form-helpers";
import { getFormTheme, type FormThemeId } from "~/lib/form-themes";

type FormRow = NonNullable<ReturnType<typeof useListForms>["forms"]>[number];

function FormsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [createOpen, setCreateOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [editing, setEditing] = useState<FormRow | null>(null);
  const [deleting, setDeleting] = useState<FormRow | null>(null);
  const [query, setQuery] = useState("");

  const { forms, isLoading } = useListForms();
  const { createFormAsync } = useCreateForm();
  const { updateFormAsync } = useUpdateForm();
  const { deleteFormAsync } = useDeleteForm();

  // "New form" / "Create with AI" links elsewhere in the app open this page with ?new=1 / ?ai=1.
  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setCreateOpen(true);
      router.replace("/dashboard/forms");
    } else if (searchParams.get("ai") === "1") {
      setAiOpen(true);
      router.replace("/dashboard/forms");
    }
  }, [searchParams, router]);

  const filtered = (forms ?? []).filter((f) => {
    const q = query.trim().toLowerCase();
    return !q || f.title.toLowerCase().includes(q) || (f.description ?? "").toLowerCase().includes(q);
  });

  const handleCreate = async (values: { title: string; description: string; theme: FormThemeId }) => {
    try {
      const { id } = await createFormAsync({
        title: values.title,
        description: values.description || undefined,
        theme: values.theme,
      });
      setCreateOpen(false);
      toast.success("Form created — now add some questions");
      router.push(`/dashboard/forms/${id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create the form");
    }
  };

  const handleUpdate = async (values: { title: string; description: string }) => {
    if (!editing) return;
    try {
      await updateFormAsync({ formId: editing.id, title: values.title, description: values.description || null });
      setEditing(null);
      toast.success("Form updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update the form");
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      await deleteFormAsync({ formId: deleting.id });
      toast.success(`"${deleting.title}" deleted`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete the form");
      throw err;
    }
  };

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <PageHeader
        title="Forms"
        description="Create forms, share the link, and every response is saved for you."
        actions={
          <>
            <Button variant="outline" onClick={() => setAiOpen(true)}>
              <SparklesIcon className="size-4 text-primary" />
              Create with AI
            </Button>
            <Button onClick={() => setCreateOpen(true)}>
              <PlusIcon className="size-4" />
              New form
            </Button>
          </>
        }
      />

      {(forms?.length ?? 0) > 0 && (
        <div className="relative max-w-sm">
          <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search forms"
            className="pl-8"
            aria-label="Search forms"
          />
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-48 w-full rounded-xl" />
          ))}
        </div>
      ) : !forms || forms.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ClipboardListIcon className="size-6" />
          </span>
          <div className="space-y-1">
            <h2 className="font-semibold">Create your first form</h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              Add questions, share the link on WhatsApp or email, and watch responses come in.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => setAiOpen(true)}>
              <SparklesIcon className="size-4" />
              Create with AI
            </Button>
            <Button variant="outline" onClick={() => setCreateOpen(true)}>
              <PlusIcon className="size-4" />
              Start from scratch
            </Button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No forms match “{query}”.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((form) => (
            <Card key={form.id} className="gap-4 transition-shadow hover:shadow-md">
              <CardHeader>
                <CardTitle className="truncate">
                  <Link href={`/dashboard/forms/${form.id}`} className="hover:underline underline-offset-4">
                    {form.title}
                  </Link>
                </CardTitle>
                <CardDescription className="line-clamp-2 min-h-10">
                  {form.description || <span className="italic">No description</span>}
                </CardDescription>
                <CardAction>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm">
                        <MoreHorizontalIcon className="size-4" />
                        <span className="sr-only">More actions for {form.title}</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/dashboard/forms/${form.id}`}>
                          <PencilIcon />
                          Edit questions
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setEditing(form)}>
                        <SettingsIcon />
                        Rename
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(form)}>
                        <Trash2Icon />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </CardAction>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge variant={form.responseCount > 0 ? "default" : "secondary"} className="tabular-nums">
                  {form.responseCount} response{form.responseCount === 1 ? "" : "s"}
                </Badge>
                <span className="inline-flex items-center gap-1" title="Theme">
                  <span
                    className="size-2.5 rounded-full border"
                    style={{ background: getFormTheme(form.theme).colors.primary }}
                    aria-hidden
                  />
                  {getFormTheme(form.theme).name}
                </span>
                <span>
                  {form.lastResponseAt ? `Last ${formatRelative(form.lastResponseAt)}` : `Created ${formatDate(form.createdAt)}`}
                </span>
              </CardContent>
              <CardFooter className="mt-auto gap-2 border-t pt-4 [.border-t]:pt-4">
                <Button variant="outline" size="sm" asChild className="flex-1">
                  <Link href={`/dashboard/forms/${form.id}`}>
                    <PencilIcon className="size-4" />
                    Edit
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild className="flex-1">
                  <Link href={`/dashboard/forms/${form.id}/submissions`}>
                    <InboxIcon className="size-4" />
                    Responses
                  </Link>
                </Button>
                <ShareFormButton formId={form.id} title={form.title} label={null} size="icon-sm" />
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <FormDetailsDialog open={createOpen} onOpenChange={setCreateOpen} mode="create" onSubmit={handleCreate} />

      <AiFormDialog open={aiOpen} onOpenChange={setAiOpen} />

      <FormDetailsDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        mode="edit"
        defaultValues={{
          title: editing?.title ?? "",
          description: editing?.description ?? "",
          theme: getFormTheme(editing?.theme).id,
        }}
        onSubmit={handleUpdate}
      />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete "${deleting?.title ?? ""}"?`}
        description={
          <>
            This permanently deletes the form, its questions and{" "}
            <strong>
              {deleting?.responseCount ?? 0} response{deleting?.responseCount === 1 ? "" : "s"}
            </strong>
            . The share link will stop working. This can’t be undone.
          </>
        }
        confirmLabel="Delete form"
        onConfirm={handleDelete}
      />
    </div>
  );
}

export default function FormsPage() {
  return (
    <Suspense fallback={null}>
      <FormsPageContent />
    </Suspense>
  );
}
