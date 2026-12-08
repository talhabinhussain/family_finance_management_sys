"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { BarChart3, CreditCard, FileText, Goal, Landmark, LayoutDashboard, Receipt, Settings, Tags, Users, WalletCards } from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"

const navigation = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Expenses", href: "/expenses", icon: Receipt },
  { label: "Income", href: "/income", icon: WalletCards },
  { label: "Bills", href: "/bills", icon: FileText },
  { label: "Savings", href: "/savings", icon: Goal },
  { label: "Budgets", href: "/budgets", icon: CreditCard },
  { label: "Reports", href: "/reports", icon: BarChart3 },
  { label: "Members", href: "/members", icon: Users },
  { label: "Accounts", href: "/accounts", icon: Landmark },
  { label: "Categories", href: "/categories", icon: Tags },
  { label: "Settings", href: "/settings", icon: Settings },
]

export function AppSidebar() {
  const pathname = usePathname()
  const { setOpenMobile } = useSidebar()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2 px-2 py-2">
          <SidebarTrigger aria-label="Toggle navigation" />
          <Link
            href="/dashboard"
            onClick={() => setOpenMobile(false)}
            className="flex min-w-0 flex-1 flex-col gap-0.5 group-data-[collapsible=icon]:hidden"
          >
            <span className="truncate text-base font-semibold">Family Finance</span>
            <span className="truncate text-xs text-sidebar-foreground/70">
              Household overview
            </span>
          </Link>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigation.map(({ label, href, icon: Icon }) => {
                const isActive = href === "/" ? pathname === "/" : pathname.startsWith(href)
                return (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={label}
                      onClick={() => setOpenMobile(false)}
                      render={<Link href={href} />}
                    >
                      <Icon data-icon="inline-start" />
                      <span>{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-4 group-data-[collapsible=icon]:hidden">
        <p className="text-xs text-sidebar-foreground/60">Database Systems project</p>
      </SidebarFooter>
    </Sidebar>
  )
}
