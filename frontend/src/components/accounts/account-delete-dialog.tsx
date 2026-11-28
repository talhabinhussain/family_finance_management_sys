"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ApiError, getErrorMessage } from "@/lib/api"
import { useDeleteAccount } from "@/hooks/use-accounts"
import type { Account } from "@/types"

export function AccountDeleteDialog({ account, onOpenChange, onDeleted }: { account: Account | null; onOpenChange: (open: boolean) => void; onDeleted: () => void }) {
  const deleteAccount = useDeleteAccount()
  const [error, setError] = useState<string | null>(null)
  const handleDelete = async () => {
    if (!account) return
    setError(null)
    try {
      await deleteAccount.mutateAsync(account.account_id)
      toast.success("Account deleted.")
      onDeleted()
    } catch (cause) {
      const message = getErrorMessage(cause)
      setError(cause instanceof ApiError && cause.status === 409 ? `${message} Income, expense or savings records still use this account.` : message)
      toast.error(message)
    }
  }

  return <Dialog open={account !== null} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle>Delete account?</DialogTitle><DialogDescription>Delete {account?.account_name}? This cannot be undone.</DialogDescription></DialogHeader>{error ? <Alert variant="destructive"><AlertTitle>Unable to delete account</AlertTitle><AlertDescription>{error}</AlertDescription></Alert> : null}<DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)} disabled={deleteAccount.isPending}>Cancel</Button><Button variant="destructive" onClick={() => void handleDelete()} disabled={deleteAccount.isPending}>{deleteAccount.isPending ? "Deleting..." : "Delete account"}</Button></DialogFooter></DialogContent></Dialog>
}
