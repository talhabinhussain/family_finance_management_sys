"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CreditCard,
  FileText,
  Goal,
  Landmark,
  LayoutDashboard,
  Receipt,
  Settings,
  Tags,
  Users,
  WalletCards,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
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
} from "@/components/ui/sidebar";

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
];

export function AppSidebar() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2 px-2 py-2 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1.5 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:py-1">
          <SidebarTrigger aria-label="Toggle navigation" />
          <Link
            href="/dashboard"
            onClick={() => setOpenMobile(false)}
            aria-label="FamLedger dashboard"
            className="flex min-w-0 flex-1 flex-col gap-1 group-data-[collapsible=icon]:flex-none group-data-[collapsible=icon]:items-center"
          >
            <Logo
              size="sm"
              tone="light"
              wordmarkClassName="group-data-[collapsible=icon]:hidden"
            />
            <span className="truncate text-xs text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden">
              Household overview
            </span>
          </Link>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel></SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigation.map(({ label, href, icon: Icon }) => {
                const isActive =
                  href === "/" ? pathname === "/" : pathname.startsWith(href);
                return (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={label}
                      onClick={() => setOpenMobile(false)}
                      className="relative transition-colors data-active:before:absolute data-active:before:inset-y-1.5 data-active:before:left-0 data-active:before:w-[3px] data-active:before:rounded-full data-active:before:bg-sidebar-primary"
                      render={<Link href={href} />}
                    >
                      <Icon data-icon="inline-start" />
                      <span>{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-4 group-data-[collapsible=icon]:hidden">
        <p className="text-xs text-sidebar-foreground/60"></p>
      </SidebarFooter>
    </Sidebar>
  );
}
