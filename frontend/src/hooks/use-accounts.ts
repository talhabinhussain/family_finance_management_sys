import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo } from "react"
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api"
import { queryKeys } from "@/hooks/query-keys"
import type { Account, AccountCreate, AccountUpdate } from "@/types"

export function useAccounts() {
  const query = useQuery({
    queryKey: queryKeys.accounts,
    queryFn: () => apiGet<Account[]>("/accounts"),
  })
  const byId = useMemo(
    () => new Map((query.data ?? []).map((a) => [a.account_id, a])),
    [query.data]
  )
  return { ...query, byId }
}

function invalidateAccountQueries(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.accounts }),
    queryClient.invalidateQueries({ queryKey: queryKeys.reports }),
  ])
}

export function useCreateAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: AccountCreate) => apiPost<Account>("/accounts", body),
    onSuccess: () => invalidateAccountQueries(queryClient),
  })
}

export function useUpdateAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: AccountUpdate }) =>
      apiPatch<Account>(`/accounts/${id}`, data),
    onSuccess: () => invalidateAccountQueries(queryClient),
  })
}

export function useDeleteAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => apiDelete(`/accounts/${id}`),
    onSuccess: () => invalidateAccountQueries(queryClient),
  })
}
