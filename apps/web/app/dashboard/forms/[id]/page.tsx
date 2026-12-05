"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useForm, Controller, type SubmitHandler } from "react-hook-form";
import { toast } from "sonner";
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  EyeIcon,
  InboxIcon,
  ListPlusIcon,
  PaletteIcon,
  PencilIcon,
  PlusIcon,
  SettingsIcon,
  Trash2Icon,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Checkbox } from "~/components/ui/checkbox";
import { Label } from "~/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "~/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { PageHeader } from "~/components/page-header";
import { ConfirmDialog } from "~/components/confirm-dialog";
import { FormDetailsDialog } from "~/components/form-details-dialog";
import { ShareFormButton } from "~/components/share-form-button";
import { FormThemeDialog } from "~/components/form-theme-dialog";
import { getFormTheme } from "~/lib/form-themes";
import {
  useGetFields,
  useCreateField,
  useUpdateField,
  useDeleteField,
  useMoveField,
  useGetForm,
  useUpdateForm,
} from "~/hooks/api/form";
import { FIELD_TYPES, FIELD_TYPE_LABELS, type FieldType } from "~/lib/form-helpers";

type FieldFormValues = {
  label: string;
  type: FieldType;
  description: string;
  placeholder: string;
  isRequired: boolean;
};

type FieldRow = {
  id: string;
  label: string;
  labelKey: string;
  type: FieldType;
  description?: string | null;
  placeholder?: string | null;
  isRequired: boolean;
  index: string;
};

const DEFAULT_VALUES: FieldFormValues = {
  label: "",
  type: "TEXT",
  description: "",
  placeholder: "",
  isRequired: false,
};

function FieldForm({
  onSubmit,
  defaultValues,
  onCancel,
  submitLabel,
}: {
  onSubmit: SubmitHandler<FieldFormValues>;
  defaultValues: FieldFormValues;
  onCancel: () => void;
  submitLabel: string;
}) {
  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { isSubmitting, errors },
  } = useForm<FieldFormValues>({ defaultValues });
  // No reset-on-props effect: the dialog unmounts this form when closed, so it
  // always starts fresh, and a background refetch can't wipe what's being typed.

  const type = watch("type");
  const hasPlaceholder = type !== "YES_NO";

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <FieldGroup>
        <Field data-invalid={!!errors.label}>
          <FieldLabel htmlFor="label">Question</FieldLabel>
          <Input
            id="label"
            autoFocus
            placeholder="e.g. What is your full name?"
            aria-invalid={!!errors.label}
            {...register("label", {
              validate: (v) => v.trim().length > 0 || "Question is required",
              maxLength: { value: 100, message: "Must be at most 100 characters" },
            })}
          />
          {errors.label && <FieldError>{errors.label.message}</FieldError>}
        </Field>

        <Field>
          <FieldLabel htmlFor="type">Answer type</FieldLabel>
          <Controller
            name="type"
            control={control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="type" className="w-full">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {FIELD_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {FIELD_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="description">Help text</FieldLabel>
          <Textarea
            id="description"
            placeholder="Shown below the question (optional)"
            {...register("description")}
          />
        </Field>

        {hasPlaceholder && (
          <Field>
            <FieldLabel htmlFor="placeholder">Placeholder</FieldLabel>
            <Input
              id="placeholder"
              placeholder="e.g. Jane Doe"
              {...register("placeholder")}
            />
          </Field>
        )}

        <div className="flex items-center gap-2">
          <Controller
            name="isRequired"
            control={control}
            render={({ field }) => (
              <Checkbox id="isRequired" checked={field.value} onCheckedChange={(c) => field.onChange(c === true)} />
            )}
          />
          <Label htmlFor="isRequired" className="text-sm font-medium">
            Required — people must answer this question
          </Label>
        </div>
      </FieldGroup>

      <DialogFooter className="mt-6">
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function FormBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: formId } = use(params);

  const { form } = useGetForm(formId);
  const { fields, isLoading, error: fieldsError } = useGetFields(formId);
  const { createFieldAsync } = useCreateField(formId);
  const { updateFieldAsync } = useUpdateField(formId);
  const { deleteFieldAsync } = useDeleteField(formId);
  const { moveFieldAsync, isPending: isMoving } = useMoveField(formId);
  const { updateFormAsync } = useUpdateForm();

  const [createOpen, setCreateOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [editingField, setEditingField] = useState<FieldRow | null>(null);
  const [deletingField, setDeletingField] = useState<FieldRow | null>(null);

  const handleCreate: SubmitHandler<FieldFormValues> = async (values) => {
    try {
      await createFieldAsync({
        formId,
        label: values.label.trim(),
        type: values.type,
        description: values.description.trim() || undefined,
        placeholder: values.type === "YES_NO" ? undefined : values.placeholder.trim() || undefined,
        isRequired: values.isRequired,
      });
      setCreateOpen(false);
      toast.success("Question added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add the question");
    }
  };

  const handleUpdate: SubmitHandler<FieldFormValues> = async (values) => {
    if (!editingField) return;
    try {
      await updateFieldAsync({
        fieldId: editingField.id,
        label: values.label.trim(),
        type: values.type,
        description: values.description.trim() || null,
        placeholder: values.type === "YES_NO" ? null : values.placeholder.trim() || null,
        isRequired: values.isRequired,
      });
      setEditingField(null);
      toast.success("Question updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update the question");
    }
  };

  const handleDelete = async () => {
    if (!deletingField) return;
    try {
      await deleteFieldAsync({ fieldId: deletingField.id });
      toast.success("Question deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete the question");
      throw err;
    }
  };

  const handleMove = async (fieldId: string, direction: "up" | "down") => {
    try {
      await moveFieldAsync({ fieldId, direction });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reorder");
    }
  };

  if (fieldsError?.data?.code === "NOT_FOUND") {
    return (
      <div className="flex flex-col items-center gap-3 p-16 text-center">
        <h1 className="text-xl font-semibold">Form not found</h1>
        <p className="text-sm text-muted-foreground">It may have been deleted, or it belongs to another account.</p>
        <Button asChild variant="outline">
          <Link href="/dashboard/forms">Back to forms</Link>
        </Button>
      </div>
    );
  }

  const fieldCount = fields?.length ?? 0;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-6">
      <PageHeader
        title={form?.title ?? <Skeleton className="h-8 w-56" />}
        description={form?.description || "Add the questions people will answer."}
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDetailsOpen(true)} disabled={!form}>
              <SettingsIcon className="size-4" />
              Rename
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setThemeOpen(true)} disabled={!form}>
              <PaletteIcon className="size-4" />
              Theme
              {form && (
                <span
                  className="size-3 rounded-full border"
                  style={{ background: getFormTheme(form.theme).colors.primary }}
                  aria-hidden
                />
              )}
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href={`/form/${formId}`} target="_blank" rel="noopener noreferrer">
                <EyeIcon className="size-4" />
                Preview
              </a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/dashboard/forms/${formId}/submissions`}>
                <InboxIcon className="size-4" />
                Responses
              </Link>
            </Button>
            {form && <ShareFormButton formId={formId} title={form.title} variant="default" />}
          </>
        }
      >
        <Link
          href="/dashboard/forms"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeftIcon className="size-3" />
          All forms
        </Link>
      </PageHeader>

      <div className="flex flex-col gap-3">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-lg" />)
        ) : fieldCount === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <ListPlusIcon className="size-6" />
            </span>
            <div className="space-y-1">
              <h2 className="font-semibold">No questions yet</h2>
              <p className="max-w-sm text-sm text-muted-foreground">
                Add your first question. People can only submit the form once it has at least one.
              </p>
            </div>
            <Button onClick={() => setCreateOpen(true)}>
              <PlusIcon className="size-4" />
              Add question
            </Button>
          </div>
        ) : (
          <>
            {fields!.map((field, i) => (
              <div
                key={field.id}
                className="group flex items-start gap-3 rounded-lg border bg-card p-4 shadow-xs transition-colors hover:border-primary/40"
              >
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium tabular-nums text-muted-foreground">
                  {i + 1}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">
                      {field.label}
                      {field.isRequired && <span className="ml-0.5 text-destructive">*</span>}
                    </span>
                    <Badge variant="outline" className="text-xs">
                      {FIELD_TYPE_LABELS[field.type as FieldType]}
                    </Badge>
                    {field.isRequired && (
                      <Badge variant="secondary" className="text-xs">
                        Required
                      </Badge>
                    )}
                  </div>
                  {field.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2">{field.description}</p>
                  )}
                  {field.placeholder && (
                    <p className="text-xs text-muted-foreground/70 italic truncate">“{field.placeholder}”</p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={i === 0 || isMoving}
                    onClick={() => handleMove(field.id, "up")}
                  >
                    <ArrowUpIcon className="size-4" />
                    <span className="sr-only">Move {field.label} up</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={i === fieldCount - 1 || isMoving}
                    onClick={() => handleMove(field.id, "down")}
                  >
                    <ArrowDownIcon className="size-4" />
                    <span className="sr-only">Move {field.label} down</span>
                  </Button>
                  <Button variant="ghost" size="icon-sm" onClick={() => setEditingField(field as FieldRow)}>
                    <PencilIcon className="size-4" />
                    <span className="sr-only">Edit {field.label}</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setDeletingField(field as FieldRow)}
                  >
                    <Trash2Icon className="size-4" />
                    <span className="sr-only">Delete {field.label}</span>
                  </Button>
                </div>
              </div>
            ))}
            <Button variant="outline" className="border-dashed" onClick={() => setCreateOpen(true)}>
              <PlusIcon className="size-4" />
              Add question
            </Button>
          </>
        )}
      </div>

      {/* Create field modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add question</DialogTitle>
            <DialogDescription>It will be added to the end of the form.</DialogDescription>
          </DialogHeader>
          <FieldForm
            defaultValues={DEFAULT_VALUES}
            onSubmit={handleCreate}
            onCancel={() => setCreateOpen(false)}
            submitLabel="Add question"
          />
        </DialogContent>
      </Dialog>

      {/* Edit field modal */}
      <Dialog
        open={!!editingField}
        onOpenChange={(open) => {
          if (!open) setEditingField(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit question</DialogTitle>
            <DialogDescription>Changes apply to the live form straight away.</DialogDescription>
          </DialogHeader>
          {editingField && (
            <FieldForm
              defaultValues={{
                label: editingField.label,
                type: editingField.type,
                description: editingField.description ?? "",
                placeholder: editingField.placeholder ?? "",
                isRequired: editingField.isRequired,
              }}
              onSubmit={handleUpdate}
              onCancel={() => setEditingField(null)}
              submitLabel="Save changes"
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deletingField}
        onOpenChange={(o) => !o && setDeletingField(null)}
        title="Delete this question?"
        description={
          <>
            “{deletingField?.label}” will be removed from the form. Answers already collected for it are kept and
            shown as “Deleted question” in Responses.
          </>
        }
        confirmLabel="Delete question"
        onConfirm={handleDelete}
      />

      {form && (
        <FormThemeDialog
          open={themeOpen}
          onOpenChange={setThemeOpen}
          currentTheme={form.theme}
          title={form.title}
          description={form.description}
          onSave={async (theme) => {
            try {
              await updateFormAsync({ formId, theme });
              setThemeOpen(false);
              toast.success(`Theme changed to ${getFormTheme(theme).name}`);
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Could not change the theme");
            }
          }}
        />
      )}

      <FormDetailsDialog
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        mode="edit"
        defaultValues={{ title: form?.title ?? "", description: form?.description ?? "", theme: getFormTheme(form?.theme).id }}
        onSubmit={async (values) => {
          try {
            await updateFormAsync({ formId, title: values.title, description: values.description || null });
            setDetailsOpen(false);
            toast.success("Form updated");
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not update the form");
          }
        }}
      />
    </div>
  );
}
