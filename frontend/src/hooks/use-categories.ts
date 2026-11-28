import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo } from "react"
import { apiGet, apiPatch, apiPost } from "@/lib/api"
import { queryKeys } from "@/hooks/query-keys"
import type { Category, CategoryCreate, CategoryType, CategoryUpdate } from "@/types"

export interface UseCategoriesOptions {
  category_type?: CategoryType
  active_only?: boolean
}

export function useCategories(params?: UseCategoriesOptions) {
  const query = useQuery({
    queryKey: params ? [...queryKeys.categories, params] : queryKeys.categories,
    queryFn: () =>
      apiGet<Category[]>(
        "/categories",
        params as Record<string, string | number | boolean> | undefined
      ),
  })

  const byId = useMemo(
    () => new Map((query.data ?? []).map((c) => [c.category_id, c])),
    [query.data]
  )

  const incomeCategories = useMemo(
    () => (query.data ?? []).filter((c) => c.category_type === "Income"),
    [query.data]
  )

  const expenseCategories = useMemo(
    () => (query.data ?? []).filter((c) => c.category_type === "Expense"),
    [query.data]
  )

  const activeExpenseCategories = useMemo(
    () => (query.data ?? []).filter((c) => c.category_type === "Expense" && c.is_active),
    [query.data]
  )

  return { ...query, byId, incomeCategories, expenseCategories, activeExpenseCategories }
}

export function useCreateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CategoryCreate) => apiPost<Category>("/categories", body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.categories }),
  })
}

export function useUpdateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: CategoryUpdate }) =>
      apiPatch<Category>(`/categories/${id}`, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.categories }),
  })
}
