"use client"

import { useEffect } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { useAuth } from "@/components/auth/auth-provider"
import { ErrorState } from "@/components/shared/data-state"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * Allows only same-site relative paths to prevent open-redirect abuse.
 */
export function safeNext(value: string | null | undefined): string | null {
  if (!value) return null
  if (!value.startsWith("/")) return null
  if (value.startsWith("//") || value.startsWith("/\\")) return null
  return value
}

export function DashboardAuthSkeleton() {
  return (
    <div className="flex h-svh w-full overflow-hidden bg-background" role="status" aria-busy="true">
      <span className="sr-only">Loading</span>
      <aside className="hidden w-64 shrink-0 flex-col gap-4 border-r border-sidebar-border bg-sidebar p-4 md:flex">
        <Skeleton className="h-9 w-36 bg-sidebar-accent" />
        <div className="flex flex-col gap-2 pt-2">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-8 w-full bg-sidebar-accent" />
          ))}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 items-center justify-between border-b border-border px-4 md:px-6">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="size-8 rounded-full" />
        </div>
        <div className="flex-1 bg-muted/30 p-4 md:p-6">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
            <Skeleton className="h-8 w-44" />
            <div className="grid gap-4 md:grid-cols-3">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </div>
    </div>
  )
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { status, error, retry, shouldIncludeNext } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (error) return
    if (status === "unauthenticated" && shouldIncludeNext()) {
      const target = pathname ? `/login?next=${encodeURIComponent(pathname)}` : "/login"
      router.replace(target)
    }
  }, [status, error, pathname, router, shouldIncludeNext])

  if (error) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-muted/30 p-6">
        <div className="w-full max-w-md">
          <ErrorState error={error} onRetry={retry} />
        </div>
      </div>
    )
  }

  if (status !== "authenticated") {
    return <DashboardAuthSkeleton />
  }

  return <>{children}</>
}

export function GuestOnly({ children }: { children: React.ReactNode }) {
  const { status } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextTarget = safeNext(searchParams.get("next")) ?? "/dashboard"

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(nextTarget)
    }
  }, [status, nextTarget, router])

  if (status === "authenticated") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <Skeleton className="h-10 w-48" />
      </main>
    )
  }

  return <>{children}</>
}
