"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react"
import { useRouter } from "next/navigation"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { useMounted } from "@/hooks/use-mounted"
import { queryKeys } from "@/hooks/query-keys"
import { ApiError, authApi, setUnauthorizedHandler } from "@/lib/api"
import { clearSession, getToken, subscribeSession, writeSession } from "@/lib/auth-storage"
import type { AuthUser, MemberRole, TokenResponse } from "@/types"

export type AuthStatus = "loading" | "authenticated" | "unauthenticated"

export interface AuthContextValue {
  status: AuthStatus
  user: AuthUser | null
  role: MemberRole | null
  error: unknown
  retry: () => void
  shouldIncludeNext: () => boolean
  login: (res: TokenResponse) => void
  logout: (opts?: { expired?: boolean }) => void
}

const VALID_ROLES: readonly MemberRole[] = ["Admin", "Earning Member", "Dependent"]

function normalizeRole(role: string | undefined): MemberRole | null {
  if (!role) return null
  return VALID_ROLES.includes(role as MemberRole) ? (role as MemberRole) : null
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const mounted = useMounted()
  const router = useRouter()
  const queryClient = useQueryClient()
  const token = useSyncExternalStore(subscribeSession, getToken, () => null)

  const handlingUnauthorizedRef = useRef(false)
  const suppressNextRef = useRef(false)
  const suppressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prevTokenRef = useRef<string | null>(null)

  const meQuery = useQuery({
    queryKey: queryKeys.me,
    queryFn: authApi.me,
    enabled: mounted && Boolean(token),
    retry: false,
    staleTime: 5 * 60_000,
  })

  const login = useCallback(
    (res: TokenResponse) => {
      handlingUnauthorizedRef.current = false
      suppressNextRef.current = false
      if (suppressTimerRef.current) {
        clearTimeout(suppressTimerRef.current)
        suppressTimerRef.current = null
      }
      queryClient.clear()
      writeSession(res.access_token, res.expires_in)
      queryClient.setQueryData(queryKeys.me, res.user)
    },
    [queryClient]
  )

  const logout = useCallback(
    (opts?: { expired?: boolean }) => {
      suppressNextRef.current = true
      if (suppressTimerRef.current) {
        clearTimeout(suppressTimerRef.current)
      }
      suppressTimerRef.current = setTimeout(() => {
        suppressNextRef.current = false
        suppressTimerRef.current = null
      }, 500)
      clearSession()
      queryClient.clear()
      router.replace("/login")
      if (opts?.expired) {
        toast.error("Your session expired. Please log in again.")
      } else {
        toast.success("You have been logged out.")
      }
    },
    [queryClient, router]
  )

  const shouldIncludeNext = useCallback(() => !suppressNextRef.current, [])

  const retry = useCallback(() => {
    void meQuery.refetch()
  }, [meQuery])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (handlingUnauthorizedRef.current) return
      handlingUnauthorizedRef.current = true
      logout({ expired: true })
    })
    return () => {
      setUnauthorizedHandler(null)
    }
  }, [logout])

  useEffect(() => {
    if (prevTokenRef.current && !token) {
      queryClient.clear()
    }
    prevTokenRef.current = token
  }, [token, queryClient])

  const value = useMemo<AuthContextValue>(() => {
    if (!mounted) {
      return {
        status: "loading",
        user: null,
        role: null,
        error: null,
        retry,
        shouldIncludeNext,
        login,
        logout,
      }
    }

    if (!token) {
      return {
        status: "unauthenticated",
        user: null,
        role: null,
        error: null,
        retry,
        shouldIncludeNext,
        login,
        logout,
      }
    }

    if (meQuery.data) {
      return {
        status: "authenticated",
        user: meQuery.data,
        role: normalizeRole(meQuery.data.role),
        error: null,
        retry,
        shouldIncludeNext,
        login,
        logout,
      }
    }

    if (meQuery.error instanceof ApiError && meQuery.error.status === 401) {
      return {
        status: "unauthenticated",
        user: null,
        role: null,
        error: null,
        retry,
        shouldIncludeNext,
        login,
        logout,
      }
    }

    return {
      status: "loading",
      user: null,
      role: null,
      error: meQuery.error ?? null,
      retry,
      shouldIncludeNext,
      login,
      logout,
    }
  }, [mounted, token, meQuery.data, meQuery.error, retry, shouldIncludeNext, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider")
  }
  return ctx
}
