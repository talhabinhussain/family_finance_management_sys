"use client"

import { useState } from "react"
import { PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { AccountDeleteDialog } from "@/components/accounts/account-delete-dialog"
import { AccountFormDialog } from "@/components/accounts/account-form-dialog"
import { AccountTable } from "@/components/accounts/account-table"
import { useAccounts } from "@/hooks/use-accounts"
import type { Account } from "@/types"

export function AccountsView() {
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Account | null>(null)
  const [deleting, setDeleting] = useState<Account | null>(null)
  const accountsQuery = useAccounts()

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (account: Account) => {
    setEditing(account)
    setFormOpen(true)
  }

  const closeForm = (open: boolean) => {
    setFormOpen(open)
    if (!open) setEditing(null)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Accounts"
        description="Manage the household's cash, bank and mobile wallet accounts."
        action={
          <Button onClick={openCreate}>
            <PlusIcon data-icon="inline-start" />
            Add Account
          </Button>
        }
      />
      <AccountTable query={accountsQuery} onAddAccount={openCreate} onEditAccount={openEdit} onDeleteAccount={setDeleting} />
      <AccountFormDialog key={`${formOpen}-${editing?.account_id ?? "new"}`} open={formOpen} onOpenChange={closeForm} account={editing} />
      <AccountDeleteDialog
        key={deleting?.account_id ?? "closed"}
        account={deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        onDeleted={() => setDeleting(null)}
      />
    </div>
  )
}
