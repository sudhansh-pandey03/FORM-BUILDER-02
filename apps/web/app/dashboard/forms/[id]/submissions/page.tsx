"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowLeftIcon, DownloadIcon, InboxIcon, PencilIcon } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { PageHeader } from "~/components/page-header";
import { ShareFormButton } from "~/components/share-form-button";
import { useGetFields, useGetForm, useGetFormSubmissions } from "~/hooks/api/form";
import { displayAnswer, downloadCsv, formatDateTime } from "~/lib/form-helpers";

export default function SubmissionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: formId } = use(params);

  const { form } = useGetForm(formId);
  const { fields, isLoading: fieldsLoading, error } = useGetFields(formId);
  const { submissions, isLoading: submissionsLoading } = useGetFormSubmissions(formId);

  const isLoading = fieldsLoading || submissionsLoading;

  const sortedFields = [...(fields ?? [])].sort(
    (a, b) => parseFloat(a.index) - parseFloat(b.index)
  );

  const count = submissions?.length ?? 0;

  const handleExport = () => {
    if (!submissions) return;
    const header = ["Submitted at", ...sortedFields.map((f) => f.label)];
    const rows = submissions.map((s) => {
      const map = new Map((s.values ?? []).map((v) => [v.formFieldId, v.value]));
      return [
        s.createdAt ? new Date(s.createdAt).toISOString() : "",
        ...sortedFields.map((f) => displayAnswer(f.type, map.get(f.id)) ?? ""),
      ];
    });
    const safeName = (form?.title ?? "responses").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
    downloadCsv(`${safeName || "responses"}.csv`, header, rows);
  };

  if (error?.data?.code === "NOT_FOUND") {
    return (
      <div className="flex flex-col items-center gap-3 p-16 text-center">
        <h1 className="text-xl font-semibold">Form not found</h1>
        <Button asChild variant="outline">
          <Link href="/dashboard/forms">Back to forms</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <PageHeader
        title={form?.title ?? <Skeleton className="h-8 w-56" />}
        description={isLoading ? "Loading responses..." : `${count} response${count === 1 ? "" : "s"}`}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/dashboard/forms/${formId}`}>
                <PencilIcon className="size-4" />
                Edit form
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport} disabled={count === 0}>
              <DownloadIcon className="size-4" />
              Export CSV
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

      {!isLoading && count === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <InboxIcon className="size-6" />
          </span>
          <div className="space-y-1">
            <h2 className="font-semibold">No responses yet</h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              Share the link — every submission is saved and appears here automatically.
            </p>
          </div>
          {form && <ShareFormButton formId={formId} title={form.title} variant="default" label="Share form" />}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader className="bg-muted">
              <TableRow>
                <TableHead className="w-12 text-right">#</TableHead>
                <TableHead className="w-44">Submitted</TableHead>
                {isLoading
                  ? Array.from({ length: 3 }).map((_, i) => (
                      <TableHead key={i}>
                        <Skeleton className="h-4 w-24" />
                      </TableHead>
                    ))
                  : sortedFields.map((field) => (
                      <TableHead key={field.id} className="min-w-40">
                        {field.label}
                        {field.isRequired && <span className="ml-0.5 text-destructive">*</span>}
                      </TableHead>
                    ))}
              </TableRow>
            </TableHeader>

            <TableBody>
              {isLoading
                ? Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell><Skeleton className="h-4 w-6" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                      {Array.from({ length: 3 }).map((_, j) => (
                        <TableCell key={j}><Skeleton className="h-4 w-32" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                : submissions!.map((submission, i) => {
                    const valueMap = new Map((submission.values ?? []).map((v) => [v.formFieldId, v.value]));

                    return (
                      <TableRow key={submission.id}>
                        <TableCell className="text-right text-xs tabular-nums text-muted-foreground">
                          {count - i}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                          {formatDateTime(submission.createdAt)}
                        </TableCell>
                        {sortedFields.map((field) => {
                          const val = displayAnswer(field.type, valueMap.get(field.id));
                          return (
                            <TableCell key={field.id} className="max-w-xs whitespace-normal break-words">
                              {val ?? <span className="text-muted-foreground/50">—</span>}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    );
                  })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
