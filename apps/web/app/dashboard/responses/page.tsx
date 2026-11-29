"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDownIcon, DownloadIcon, ExternalLinkIcon, InboxIcon, RefreshCwIcon, SearchIcon } from "lucide-react";

import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { Skeleton } from "~/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { PageHeader } from "~/components/page-header";
import { useListAllSubmissions, useListForms } from "~/hooks/api/form";
import { cn } from "~/lib/utils";
import { displayAnswer, downloadCsv, formatDateTime, formatRelative } from "~/lib/form-helpers";

type Submission = ReturnType<typeof useListAllSubmissions>["submissions"][number];

const ALL_FORMS = "all";

function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

function ResponseCard({ submission, showForm }: { submission: Submission; showForm: boolean }) {
  const [open, setOpen] = useState(false);
  const answered = submission.answers.filter((a) => a.value !== null && a.value !== "");
  const preview = answered.filter((a) => a.type !== "PASSWORD").slice(0, 3);

  return (
    <li className="rounded-lg border bg-card shadow-xs">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-start gap-3 p-4 text-left hover:bg-muted/40 rounded-lg transition-colors"
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {showForm && (
              <Badge variant="secondary" className="max-w-[16rem] truncate">
                {submission.formTitle}
              </Badge>
            )}
            <span className="text-xs text-muted-foreground" title={formatDateTime(submission.createdAt)}>
              {formatRelative(submission.createdAt)}
            </span>
            <span className="text-xs text-muted-foreground">
              · {answered.length}/{submission.answers.length} answered
            </span>
          </div>
          {!open && (
            <p className="truncate text-sm">
              {preview.length > 0 ? (
                preview.map((a, i) => (
                  <span key={a.fieldId}>
                    {i > 0 && <span className="text-muted-foreground"> · </span>}
                    <span className="text-muted-foreground">{a.label}: </span>
                    {displayAnswer(a.type, a.value)}
                  </span>
                ))
              ) : (
                <span className="text-muted-foreground">No answers</span>
              )}
            </p>
          )}
        </div>
        <ChevronDownIcon
          className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div className="border-t px-4 pb-4 pt-3">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {submission.answers.map((a) => {
              const value = displayAnswer(a.type, a.value);
              return (
                <div key={a.fieldId} className="min-w-0">
                  <dt className="text-xs font-medium text-muted-foreground">{a.label}</dt>
                  <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm">
                    {value ?? <span className="text-muted-foreground/60">Not answered</span>}
                  </dd>
                </div>
              );
            })}
          </dl>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Submitted {formatDateTime(submission.createdAt)}</span>
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/dashboard/forms/${submission.formId}/submissions`}>
                <ExternalLinkIcon className="size-3.5" />
                All responses to this form
              </Link>
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

function ResponsesPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const formFilter = searchParams.get("form") ?? ALL_FORMS;
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search.trim());

  const { forms } = useListForms();
  const {
    submissions,
    isLoading,
    isFetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    refetch,
  } = useListAllSubmissions({
    formId: formFilter === ALL_FORMS ? undefined : formFilter,
    search: debouncedSearch,
  });

  const totalResponses = forms?.reduce((sum, f) => sum + f.responseCount, 0) ?? 0;
  const selectedForm = forms?.find((f) => f.id === formFilter);

  const setFormFilter = (value: string) => {
    const params = new URLSearchParams(searchParams);
    if (value === ALL_FORMS) params.delete("form");
    else params.set("form", value);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleExport = () => {
    const labels = [...new Set(submissions.flatMap((s) => s.answers.map((a) => a.label)))];
    const header = ["Form", "Submitted at", ...labels];
    const rows = submissions.map((s) => {
      const byLabel = new Map(s.answers.map((a) => [a.label, displayAnswer(a.type, a.value) ?? ""]));
      return [s.formTitle, s.createdAt ? new Date(s.createdAt).toISOString() : "", ...labels.map((l) => byLabel.get(l) ?? "")];
    });
    downloadCsv("responses.csv", header, rows);
  };

  const filtersActive = formFilter !== ALL_FORMS || debouncedSearch !== "";

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-6">
      <PageHeader
        title="Responses"
        description={
          selectedForm
            ? `${selectedForm.responseCount} response${selectedForm.responseCount === 1 ? "" : "s"} to “${selectedForm.title}”`
            : `Every filled-in form, newest first · ${totalResponses} total`
        }
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCwIcon className={cn("size-4", isFetching && !isFetchingNextPage && "animate-spin")} />
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport} disabled={submissions.length === 0}>
              <DownloadIcon className="size-4" />
              Export CSV
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row">
        <Select value={formFilter} onValueChange={setFormFilter}>
          <SelectTrigger className="w-full sm:w-64" aria-label="Filter by form">
            <SelectValue placeholder="All forms" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_FORMS}>All forms</SelectItem>
            {forms?.map((f) => (
              <SelectItem key={f.id} value={f.id}>
                {f.title} ({f.responseCount})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search inside answers"
            className="pl-8"
            aria-label="Search inside answers"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-lg" />
          ))}
        </div>
      ) : submissions.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <InboxIcon className="size-6" />
          </span>
          {filtersActive ? (
            <>
              <h2 className="font-semibold">No matching responses</h2>
              <p className="max-w-sm text-sm text-muted-foreground">Try another form or a different search.</p>
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setFormFilter(ALL_FORMS);
                }}
              >
                Clear filters
              </Button>
            </>
          ) : (
            <>
              <h2 className="font-semibold">No responses yet</h2>
              <p className="max-w-sm text-sm text-muted-foreground">
                When someone fills in one of your forms through its share link, the response is saved and shows up
                here.
              </p>
              <Button asChild>
                <Link href="/dashboard/forms">Go to your forms</Link>
              </Button>
            </>
          )}
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {submissions.map((s) => (
              <ResponseCard key={s.id} submission={s} showForm={formFilter === ALL_FORMS} />
            ))}
          </ul>
          {hasNextPage && (
            <Button
              variant="outline"
              className="self-center"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
            >
              {isFetchingNextPage ? "Loading..." : "Load more"}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

export default function ResponsesPage() {
  return (
    <Suspense fallback={null}>
      <ResponsesPageContent />
    </Suspense>
  );
}
