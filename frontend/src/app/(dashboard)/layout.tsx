import { Suspense } from "react"
import { AuthGuard, DashboardAuthSkeleton } from "@/components/auth/auth-guard"
import { DashboardShell } from "@/components/layout/dashboard-shell"

export const instant = false

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <Suspense fallback={<DashboardAuthSkeleton />}>
      <AuthGuard>
        <DashboardShell>{children}</DashboardShell>
      </AuthGuard>
    </Suspense>
  )
}
