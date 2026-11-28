"use client"

import { useEffect, useMemo, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Money } from "@/components/shared/money"
import { ApiError, getErrorMessage } from "@/lib/api"
import { useMembers } from "@/hooks/use-members"
import { useCreateAccount, useUpdateAccount } from "@/hooks/use-accounts"
import type { Account, AccountType } from "@/types"

const ACCOUNT_TYPES: [AccountType, ...AccountType[]] = ["Cash", "Bank", "Mobile Wallet"]
const moneyPattern = /^\d{1,10}(\.\d{1,2})?$/
const accountFormSchema = z.object({
  account_name: z.string().trim().min(1, "Account name is required").max(100, "Account name must be at most 100 characters"),
  account_type: z.string().min(1, "Account type is required").refine((value) => ACCOUNT_TYPES.includes(value as AccountType), "Select account type"),
  owner_member_id: z.string(),
  opening_balance: z.string().refine((value) => value === "" || moneyPattern.test(value), "Enter a valid amount (up to 10 digits, 2 decimals)"),
})
type AccountFormData = z.infer<typeof accountFormSchema>
const DEFAULT_VALUES: AccountFormData = { account_name: "", account_type: "", owner_member_id: "none", opening_balance: "" }

export function AccountFormDialog({ open, onOpenChange, account }: { open: boolean; onOpenChange: (open: boolean) => void; account: Account | null }) {
  const isEdit = account !== null
  const members = useMembers()
  const createAccount = useCreateAccount()
  const updateAccount = useUpdateAccount()
  const [rootError, setRootError] = useState<string | null>(null)
  const { register, control, reset, setError, clearErrors, handleSubmit, formState: { errors, isSubmitting } } = useForm<AccountFormData>({ resolver: zodResolver(accountFormSchema), defaultValues: DEFAULT_VALUES })

  const ownerOptions = useMemo(() => {
    const active = (members.data ?? []).filter((member) => member.is_active)
    if (account?.owner_member_id && !active.some((member) => member.member_id === account.owner_member_id)) {
      const current = members.byId.get(account.owner_member_id)
      if (current) active.push(current)
    }
    return active
  }, [account, members.data, members.byId])

  useEffect(() => {
    if (!open) return
    reset(account ? { account_name: account.account_name, account_type: account.account_type as AccountType, owner_member_id: account.owner_member_id === null ? "none" : String(account.owner_member_id), opening_balance: "" } : DEFAULT_VALUES)
    clearErrors()
  }, [account, clearErrors, open, reset])

  const onSubmit = async (values: AccountFormData) => {
    clearErrors()
    setRootError(null)
    const owner = values.owner_member_id === "none" ? null : Number(values.owner_member_id)
    try {
      if (account) {
        await updateAccount.mutateAsync({ id: account.account_id, data: { account_name: values.account_name, account_type: values.account_type as AccountType, owner_member_id: owner } })
        toast.success("Account updated.")
      } else {
        await createAccount.mutateAsync({ account_name: values.account_name, account_type: values.account_type as AccountType, owner_member_id: owner, opening_balance: values.opening_balance || "0.00" })
        toast.success("Account created.")
      }
      onOpenChange(false)
    } catch (error) {
      if (error instanceof ApiError) {
        let matched = false
        for (const [field, message] of Object.entries(error.fieldErrors ?? {})) {
          if (field in values) { setError(field as keyof AccountFormData, { message }); matched = true }
        }
        if (error.status === 409) { setError("account_name", { message: "An account with this name already exists." }); matched = true }
        if (!matched) { setRootError(getErrorMessage(error)); toast.error(getErrorMessage(error)) }
      } else { setRootError(getErrorMessage(error)); toast.error(getErrorMessage(error)) }
    }
  }

  const pending = isSubmitting || createAccount.isPending || updateAccount.isPending
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] w-full max-w-[calc(100%-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Account" : "Add Account"}</DialogTitle>
          <DialogDescription>{isEdit ? "Update the account name, type, or owner." : "Register a cash, bank or mobile wallet account. The opening balance cannot be changed later."}</DialogDescription>
        </DialogHeader>
        {rootError ? <Alert variant="destructive"><AlertTitle>Unable to save account</AlertTitle><AlertDescription>{rootError}</AlertDescription></Alert> : null}
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5"><Label htmlFor="account-name">Account Name</Label><Input id="account-name" aria-invalid={Boolean(errors.account_name)} {...register("account_name")} />{errors.account_name ? <p className="text-xs text-destructive">{errors.account_name.message}</p> : null}</div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="account-type">Account Type</Label><Controller name="account_type" control={control} render={({ field }) => <Select value={field.value} onValueChange={field.onChange}><SelectTrigger id="account-type" className="w-full" aria-invalid={Boolean(errors.account_type)}><SelectValue placeholder="Select account type" /></SelectTrigger><SelectContent><SelectItem value="Cash">Cash</SelectItem><SelectItem value="Bank">Bank</SelectItem><SelectItem value="Mobile Wallet">Mobile Wallet</SelectItem></SelectContent></Select>} />{errors.account_type ? <p className="text-xs text-destructive">{errors.account_type.message}</p> : null}</div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="account-owner">Account Owner</Label><Controller name="owner_member_id" control={control} render={({ field }) => <Select value={field.value} onValueChange={field.onChange}><SelectTrigger id="account-owner" className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">No owner (household shared)</SelectItem>{ownerOptions.map((member) => <SelectItem key={member.member_id} value={String(member.member_id)}>{member.full_name}{!member.is_active ? " (Inactive)" : ""}</SelectItem>)}</SelectContent></Select>} /></div>
          {!isEdit ? <div className="flex flex-col gap-1.5"><Label htmlFor="opening-balance">Opening Balance</Label><Input id="opening-balance" inputMode="decimal" placeholder="0.00" aria-invalid={Boolean(errors.opening_balance)} {...register("opening_balance")} />{errors.opening_balance ? <p className="text-xs text-destructive">{errors.opening_balance.message}</p> : null}</div> : <div className="flex flex-col gap-1"><Label>Current Balance</Label><p className="font-medium"><Money value={account.balance} /></p><p className="text-xs text-muted-foreground">Balance changes only through income, expenses, bill payments and savings contributions.</p></div>}
          <DialogFooter className="pt-2"><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancel</Button><Button type="submit" disabled={pending}>{pending ? (isEdit ? "Saving..." : "Adding...") : (isEdit ? "Save changes" : "Add account")}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
