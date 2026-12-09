import { useRouter } from "next/navigation"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"

import { useAuth } from "@/components/auth/auth-provider"
import { safeNext } from "@/components/auth/auth-guard"
import { authApi } from "@/lib/api"
import type { LoginRequest, SignupRequest } from "@/types"

function firstNameOf(fullName: string): string {
  const trimmed = fullName.trim()
  return trimmed.split(/\s+/)[0] || trimmed
}

export function useLogin(nextParam?: string | null) {
  const auth = useAuth()
  const router = useRouter()

  return useMutation({
    mutationFn: (body: LoginRequest) => authApi.login(body),
    onSuccess: (res) => {
      auth.login(res)
      toast.success(`Welcome back, ${firstNameOf(res.user.full_name)}.`)
      router.replace(safeNext(nextParam) ?? "/dashboard")
    },
  })
}

export function useSignup(nextParam?: string | null) {
  const auth = useAuth()
  const router = useRouter()

  return useMutation({
    mutationFn: (body: SignupRequest) => authApi.signup(body),
    onSuccess: (res) => {
      auth.login(res)
      toast.success("Your household is ready.")
      router.replace(safeNext(nextParam) ?? "/dashboard")
    },
  })
}
