"use client"

import { UserMenu } from "@/components/auth/user-menu"
import { SidebarTrigger } from "@/components/ui/sidebar"

export function AppHeader() {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border bg-sidebar px-4 text-sidebar-foreground md:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <SidebarTrigger className="md:hidden" aria-label="Toggle navigation" />
        <div className="h-5 w-px bg-sidebar-border md:hidden" aria-hidden="true" />
        <p className="truncate text-sm text-sidebar-foreground/80">
          Family Finance Management System
        </p>
      </div>
      <UserMenu />
    </header>
  )
}
