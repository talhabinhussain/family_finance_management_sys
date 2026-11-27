import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo } from "react"
import { apiGet, apiPatch, apiPost } from "@/lib/api"
import { queryKeys } from "@/hooks/query-keys"
import type { Member, MemberCreate, MemberUpdate } from "@/types"

export function useMembers() {
  const query = useQuery({
    queryKey: queryKeys.members,
    queryFn: () => apiGet<Member[]>("/members"),
  })
  const byId = useMemo(
    () => new Map((query.data ?? []).map((m) => [m.member_id, m])),
    [query.data]
  )
  return { ...query, byId }
}

export function useCreateMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: MemberCreate) => apiPost<Member>("/members", body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.members })
    },
  })
}

export function useUpdateMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: MemberUpdate }) =>
      apiPatch<Member>(`/members/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.members })
    },
  })
}
