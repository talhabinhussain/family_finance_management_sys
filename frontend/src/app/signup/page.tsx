import { Suspense } from "react"
import type { Metadata } from "next"
import { AccountPage } from "@/components/auth/account-page"
import { GuestOnly } from "@/components/auth/auth-guard"
import { Skeleton } from "@/components/ui/skeleton"

export const metadata: Metadata = { title: "Sign up" }

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-background p-6">
          <Skeleton className="h-10 w-48" />
        </main>
      }
    >
      <GuestOnly>
        <AccountPage mode="signup" />
      </GuestOnly>
    </Suspense>
  )
}
