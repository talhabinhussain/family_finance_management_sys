"use client"

import type { UseQueryResult } from "@tanstack/react-query"
import { Banknote, Landmark, Pencil, PlusIcon, Smartphone, Trash2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DataState, EmptyState, LoadingState } from "@/components/shared/data-state"
import { Money } from "@/components/shared/money"
import { useMembers } from "@/hooks/use-members"
import type { Account } from "@/types"

interface AccountTableProps {
  query: UseQueryResult<Account[]>
  onAddAccount: () => void
  onEditAccount: (account: Account) => void
  onDeleteAccount: (account: Account) => void
}

const typeIcons = { Cash: Banknote, Bank: Landmark, "Mobile Wallet": Smartphone } as const

export function AccountTable({ query, onAddAccount, onEditAccount, onDeleteAccount }: AccountTableProps) {
  const members = useMembers()

  return (
    <DataState
      query={query}
      loading={<LoadingState rows={5} />}
      empty={
        <EmptyState
          title="No accounts yet"
          description="Add your cash, bank and mobile wallet accounts to start tracking balances."
          action={<Button onClick={onAddAccount}><PlusIcon data-icon="inline-start" />Add Account</Button>}
        />
      }
    >
      {(accounts) => (
        <div className="overflow-x-auto overflow-y-hidden rounded-lg border border-border bg-card">
          <Table className="min-w-[640px]">
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="hidden sm:table-cell">Owner</TableHead>
                <TableHead className="hidden text-right md:table-cell">Opening Balance</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="w-[120px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...accounts].sort((a, b) => a.account_id - b.account_id).map((account) => {
                const owner = account.owner_member_id === null
                  ? "Household (shared)"
                  : members.isPending
                    ? null
                    : members.byId.get(account.owner_member_id)?.full_name ?? "Unknown member"
                const TypeIcon = typeIcons[account.account_type as keyof typeof typeIcons]
                return (
                  <TableRow key={account.account_id}>
                    <TableCell className="font-medium">
                      {account.account_name}
                      <div className="mt-0.5 text-xs text-muted-foreground sm:hidden">
                        {owner ?? <Skeleton className="inline-block h-3 w-24 align-middle" />}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {TypeIcon ? <TypeIcon aria-hidden="true" data-icon="inline-start" /> : null}
                        {account.account_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {owner ?? <Skeleton className="h-4 w-24" />}
                    </TableCell>
                    <TableCell className="hidden text-right text-muted-foreground md:table-cell"><Money value={account.opening_balance} /></TableCell>
                    <TableCell className="text-right font-medium"><Money value={account.balance} /></TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => onEditAccount(account)} aria-label={`Edit ${account.account_name}`}>
                        <Pencil data-icon="inline-start" /><span className="hidden sm:inline">Edit</span>
                      </Button>
                      <Button variant="ghost" size="sm" className="text-destructive" onClick={() => onDeleteAccount(account)} aria-label={`Delete ${account.account_name}`}>
                        <Trash2 data-icon="inline-start" /><span className="hidden sm:inline">Delete</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </DataState>
  )
}
