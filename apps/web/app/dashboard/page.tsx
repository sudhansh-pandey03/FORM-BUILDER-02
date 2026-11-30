"use client"

import Link from "next/link"
import { ArrowRightIcon, ClipboardListIcon, InboxIcon, PlusIcon, SparklesIcon, TimerIcon, WandSparklesIcon } from "lucide-react"

import { Button } from "~/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardAction } from "~/components/ui/card"
import { Skeleton } from "~/components/ui/skeleton"
import { PageHeader } from "~/components/page-header"
import { ResponsesChart } from "~/components/responses-chart"
import { useUser } from "~/hooks/api/auth"
import { useDashboardStats, useListAllSubmissions } from "~/hooks/api/form"
import { displayAnswer, formatRelative } from "~/lib/form-helpers"

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  loading,
}: {
  label: string
  value: React.ReactNode
  hint: string
  icon: React.ComponentType<{ className?: string }>
  loading: boolean
}) {
  return (
    <Card className="gap-2">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardAction>
          <span className="flex size-8 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Icon className="size-4" />
          </span>
        </CardAction>
        <CardTitle className="text-3xl font-semibold tabular-nums">
          {loading ? <Skeleton className="h-9 w-16" /> : value}
        </CardTitle>
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">{hint}</CardContent>
    </Card>
  )
}

export default function DashboardPage() {
  const { user } = useUser()
  const { stats, isLoading } = useDashboardStats(30)
  const { submissions: recent, isLoading: recentLoading } = useListAllSubmissions({}, { limit: 5 })

  const firstName = user?.fullName?.split(" ")[0]
  const last30 = stats?.series.reduce((sum, d) => sum + d.count, 0) ?? 0

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <PageHeader
        title={firstName ? `Welcome back, ${firstName}` : "Dashboard"}
        description="Here's how your forms are doing."
        actions={
          <>
          <Button variant="outline" asChild>
            <Link href="/dashboard/forms?ai=1">
              <WandSparklesIcon className="size-4 text-primary" />
              Create with AI
            </Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard/forms?new=1">
              <PlusIcon className="size-4" />
              New form
            </Link>
          </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Forms" value={stats?.formCount ?? 0} hint="Forms you've created" icon={ClipboardListIcon} loading={isLoading} />
        <StatCard label="Total responses" value={stats?.responseCount ?? 0} hint="Across all your forms" icon={InboxIcon} loading={isLoading} />
        <StatCard label="Last 7 days" value={stats?.responsesLastWeek ?? 0} hint="New responses this week" icon={SparklesIcon} loading={isLoading} />
        <StatCard
          label="Latest response"
          value={<span className="block truncate text-lg leading-9">{stats?.latestResponseAt ? formatRelative(stats.latestResponseAt) : "None yet"}</span>}
          hint="Most recent submission"
          icon={TimerIcon}
          loading={isLoading}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Responses per day</CardTitle>
            <CardDescription>
              {isLoading ? "Last 30 days" : `${last30} response${last30 === 1 ? "" : "s"} in the last 30 days`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading || !stats ? <Skeleton className="h-[240px] w-full" /> : <ResponsesChart data={stats.series} />}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent responses</CardTitle>
            <CardDescription>The latest submissions to your forms</CardDescription>
            <CardAction>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/dashboard/responses">
                  View all
                  <ArrowRightIcon className="size-4" />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {recentLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : recent.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-10 text-center">
                <InboxIcon className="size-6 text-muted-foreground" />
                <p className="text-sm font-medium">No responses yet</p>
                <p className="max-w-xs text-xs text-muted-foreground">
                  Share a form link and responses will show up here as soon as people submit.
                </p>
              </div>
            ) : (
              <ul className="divide-y">
                {recent.map((s) => {
                  const preview = s.answers
                    .map((a) => displayAnswer(a.type, a.type === "PASSWORD" ? null : a.value))
                    .filter(Boolean)
                    .slice(0, 2)
                    .join(" · ")
                  return (
                    <li key={s.id}>
                      <Link
                        href={`/dashboard/responses?form=${s.formId}`}
                        className="flex items-center justify-between gap-3 py-3 -mx-2 px-2 rounded-md hover:bg-muted/60 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{s.formTitle}</p>
                          <p className="truncate text-xs text-muted-foreground">{preview || "No answers"}</p>
                        </div>
                        <span className="shrink-0 text-xs text-muted-foreground">{formatRelative(s.createdAt)}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
