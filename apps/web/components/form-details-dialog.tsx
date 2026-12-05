"use client";

import { useEffect } from "react";
import { Controller, useForm, type SubmitHandler } from "react-hook-form";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { FormThemePicker } from "~/components/form-theme-picker";
import { DEFAULT_FORM_THEME, type FormThemeId } from "~/lib/form-themes";

export type FormDetailsValues = { title: string; description: string; theme: FormThemeId };

/** Create-a-form and rename-a-form share this dialog. */
export function FormDetailsDialog({
  open,
  onOpenChange,
  mode,
  defaultValues = { title: "", description: "", theme: DEFAULT_FORM_THEME },
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  defaultValues?: FormDetailsValues;
  onSubmit: (values: FormDetailsValues) => Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    formState: { isSubmitting, errors },
  } = useForm<FormDetailsValues>({ defaultValues });

  useEffect(() => {
    if (open) reset(defaultValues);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit: SubmitHandler<FormDetailsValues> = async (values) => {
    await onSubmit({ title: values.title.trim(), description: values.description.trim(), theme: values.theme });
  };

  const titleLength = watch("title")?.length ?? 0;

  return (
    <Dialog open={open} onOpenChange={(o) => !isSubmitting && onOpenChange(o)}>
      <DialogContent className={mode === "create" ? "sm:max-w-2xl" : undefined}>
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "Create a new form" : "Edit form details"}</DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Give your form a name. You'll add questions on the next screen."
              : "Update the title and description people see when they open the form."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(submit)}>
          <FieldGroup>
            <Field data-invalid={!!errors.title}>
              <div className="flex items-center justify-between">
                <FieldLabel htmlFor="form-title">Title</FieldLabel>
                <span className="text-xs text-muted-foreground tabular-nums">{titleLength}/55</span>
              </div>
              <Input
                id="form-title"
                autoFocus
                placeholder="e.g. Customer Feedback"
                aria-invalid={!!errors.title}
                {...register("title", {
                  validate: (v) => v.trim().length > 0 || "Title is required",
                  maxLength: { value: 55, message: "Title must be at most 55 characters" },
                })}
              />
              {errors.title && <FieldError>{errors.title.message}</FieldError>}
            </Field>
            <Field data-invalid={!!errors.description}>
              <FieldLabel htmlFor="form-description">Description</FieldLabel>
              <Textarea
                id="form-description"
                placeholder="What is this form for? (optional)"
                aria-invalid={!!errors.description}
                {...register("description", {
                  maxLength: { value: 300, message: "Description must be at most 300 characters" },
                })}
              />
              {errors.description && <FieldError>{errors.description.message}</FieldError>}
            </Field>
            {mode === "create" && (
              <Field>
                <FieldLabel>Theme</FieldLabel>
                <Controller
                  name="theme"
                  control={control}
                  render={({ field }) => (
                    <FormThemePicker
                      value={field.value}
                      onChange={field.onChange}
                      disabled={isSubmitting}
                      className="max-h-56 overflow-y-auto p-1 sm:grid-cols-6"
                    />
                  )}
                />
              </Field>
            )}
          </FieldGroup>

          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : mode === "create" ? "Create form" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
