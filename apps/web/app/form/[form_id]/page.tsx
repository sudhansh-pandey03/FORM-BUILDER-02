"use client";

import { use, useState } from "react";
import { Controller, useForm, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { CheckCircle2Icon, ClipboardListIcon, FileQuestionIcon } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { Label } from "~/components/ui/label";
import { Skeleton } from "~/components/ui/skeleton";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import { Field, FieldGroup, FieldLabel, FieldDescription, FieldError } from "~/components/ui/field";
import { useGetForm, useSubmitForm } from "~/hooks/api/form";
import type { FieldType } from "~/lib/form-helpers";
import { cn } from "~/lib/utils";
import { formThemeStyle, getFormTheme } from "~/lib/form-themes";

type FormField = {
  id: string;
  label: string;
  labelKey: string;
  type: FieldType;
  description?: string | null;
  placeholder?: string | null;
  isRequired: boolean;
  index: string;
};

type Answers = Record<string, string>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function FormFieldInput({
  field,
  register,
  control,
  errors,
}: {
  field: FormField;
  register: UseFormRegister<Answers>;
  control: Control<Answers>;
  errors: FieldErrors<Answers>;
}) {
  // Inputs are keyed by field ID: labelKey isn't unique, so two questions with the same label would collide.
  const name = field.id;
  const error = errors[name];
  const required = field.isRequired ? `${field.label} is required` : false;

  const header = (
    <>
      <FieldLabel htmlFor={name} className="text-base">
        <span>
          {field.label}
          {field.isRequired && <span className="ml-0.5 text-destructive">*</span>}
        </span>
      </FieldLabel>
      {field.description && <FieldDescription>{field.description}</FieldDescription>}
    </>
  );

  if (field.type === "YES_NO") {
    return (
      <Field data-invalid={!!error}>
        {header}
        <Controller
          name={name}
          control={control}
          rules={{ required }}
          render={({ field: { value, onChange, onBlur, ref } }) => (
            <RadioGroup
              ref={ref}
              value={value ?? ""}
              onValueChange={onChange}
              onBlur={onBlur}
              aria-invalid={!!error}
              className="mt-1 grid grid-cols-2 gap-3 sm:max-w-xs"
            >
              {(["yes", "no"] as const).map((opt) => (
                <Label
                  key={opt}
                  htmlFor={`${name}_${opt}`}
                  className="flex cursor-pointer items-center gap-2 rounded-md border p-3 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"
                >
                  <RadioGroupItem value={opt} id={`${name}_${opt}`} />
                  {opt === "yes" ? "Yes" : "No"}
                </Label>
              ))}
            </RadioGroup>
          )}
        />
        {error && <FieldError>{error.message}</FieldError>}
      </Field>
    );
  }

  if (field.type === "TEXT") {
    return (
      <Field data-invalid={!!error}>
        {header}
        <Textarea
          id={name}
          rows={2}
          className="min-h-10 resize-y"
          placeholder={field.placeholder ?? "Your answer"}
          aria-invalid={!!error}
          {...register(name, {
            required,
            maxLength: { value: 5000, message: "Answer is too long (max 5000 characters)" },
          })}
        />
        {error && <FieldError>{error.message}</FieldError>}
      </Field>
    );
  }

  const inputType = { NUMBER: "number", EMAIL: "email", PASSWORD: "password" }[field.type];

  return (
    <Field data-invalid={!!error}>
      {header}
      <Input
        id={name}
        type={inputType}
        step={field.type === "NUMBER" ? "any" : undefined}
        inputMode={field.type === "NUMBER" ? "decimal" : undefined}
        autoComplete={field.type === "EMAIL" ? "email" : field.type === "PASSWORD" ? "off" : undefined}
        placeholder={field.placeholder ?? (field.type === "EMAIL" ? "name@example.com" : "Your answer")}
        aria-invalid={!!error}
        {...register(name, {
          required,
          maxLength: { value: 5000, message: "Answer is too long (max 5000 characters)" },
          validate: (v) => {
            if (!v) return true;
            if (field.type === "EMAIL" && !EMAIL_PATTERN.test(v.trim())) return "Please enter a valid email address";
            if (field.type === "NUMBER" && !Number.isFinite(Number(v))) return "Please enter a number";
            return true;
          },
        })}
      />
      {error && <FieldError>{error.message}</FieldError>}
    </Field>
  );
}

/** Page frame; `theme` re-colours everything inside it (see lib/form-themes). */
function Shell({ theme: themeId, children }: { theme?: string; children: React.ReactNode }) {
  const theme = getFormTheme(themeId);
  return (
    <div className={cn("min-h-svh text-foreground", theme.dark && "dark")} style={formThemeStyle(theme)}>
      <div className="h-2 bg-primary" />
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-10 sm:py-16">
        {children}
        <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <ClipboardListIcon className="size-3.5" />
          Made with Form Builder
        </p>
      </div>
    </div>
  );
}

export default function PublicFormPage({ params }: { params: Promise<{ form_id: string }> }) {
  const { form_id: formId } = use(params);
  const { form, isLoading } = useGetForm(formId);
  const { submitFormAsync } = useSubmitForm();
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Answers>();

  const onSubmit = async (data: Answers) => {
    if (!form) return;
    const values = form.fields
      .filter((field) => data[field.id] !== undefined && String(data[field.id]).trim() !== "")
      .map((field) => ({
        formFieldId: field.id,
        value: String(data[field.id]),
      }));
    setSubmitError(null);
    try {
      await submitFormAsync({ formId, values });
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setSubmitError(
        err instanceof Error && err.message
          ? err.message
          : "Something went wrong while submitting. Please try again."
      );
    }
  };

  if (isLoading) {
    return (
      <Shell>
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </Shell>
    );
  }

  if (!form) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-10 text-center shadow-sm">
          <FileQuestionIcon className="size-10 text-muted-foreground" />
          <h1 className="text-xl font-semibold">Form not found</h1>
          <p className="text-sm text-muted-foreground">This form doesn&apos;t exist or has been removed.</p>
        </div>
      </Shell>
    );
  }

  if (submitted) {
    return (
      <Shell theme={form.theme}>
        <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-10 text-center shadow-sm">
          <span className="flex size-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2Icon className="size-8" />
          </span>
          <h1 className="text-xl font-semibold">Thanks for your response!</h1>
          <p className="text-sm text-muted-foreground">
            Your answers to <span className="font-medium text-foreground">{form.title}</span> have been recorded.
          </p>
          <Button
            variant="link"
            onClick={() => {
              reset();
              setSubmitted(false);
            }}
          >
            Submit another response
          </Button>
        </div>
      </Shell>
    );
  }

  const sortedFields = [...(form.fields ?? [])].sort(
    (a, b) => parseFloat(a.index) - parseFloat(b.index)
  ) as FormField[];
  const hasRequired = sortedFields.some((f) => f.isRequired);

  return (
    <Shell theme={form.theme}>
      <div className="rounded-xl border border-t-4 border-t-primary bg-card p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{form.title}</h1>
        {form.description && (
          <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{form.description}</p>
        )}
        {hasRequired && (
          <p className="mt-4 text-xs text-muted-foreground">
            <span className="text-destructive">*</span> Required
          </p>
        )}
      </div>

      {sortedFields.length === 0 ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground shadow-sm">
          This form has no questions yet. Please check back later.
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          {sortedFields.map((field) => (
            <div key={field.id} className="rounded-xl border bg-card p-6 shadow-sm">
              <FieldGroup>
                <FormFieldInput field={field} register={register} control={control} errors={errors} />
              </FieldGroup>
            </div>
          ))}

          {submitError && (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {submitError}
            </p>
          )}

          <div className="flex items-center justify-between gap-4">
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting ? "Submitting..." : "Submit"}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => reset()} disabled={isSubmitting}>
              Clear form
            </Button>
          </div>
        </form>
      )}
    </Shell>
  );
}
