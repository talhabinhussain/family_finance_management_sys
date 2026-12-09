"use client"

import { useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useForm, type FieldValues, type Path, type UseFormSetError } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Info } from "lucide-react"
import { toast } from "sonner"

import { safeNext } from "@/components/auth/auth-guard"
import { Logo } from "@/components/brand/logo"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useLogin, useSignup } from "@/hooks/use-auth-actions"
import { ApiError, getErrorMessage } from "@/lib/api"

const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .email("Invalid email address")
  .max(254, "Email must be at most 254 characters")

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
})

const signupSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Full name is required")
    .max(100, "Full name must be at most 100 characters"),
  email: emailSchema,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters"),
  household_name: z
    .string()
    .trim()
    .max(100, "Household name must be at most 100 characters")
    .optional(),
})

type LoginFormData = z.infer<typeof loginSchema>
type SignupFormData = z.infer<typeof signupSchema>

function applyFieldErrors<T extends FieldValues>(
  fieldErrors: Record<string, string> | undefined,
  values: T,
  setError: UseFormSetError<T>
): boolean {
  if (!fieldErrors) return false
  let matched = false
  for (const [field, msg] of Object.entries(fieldErrors)) {
    if (field in values) {
      setError(field as Path<T>, { message: msg })
      matched = true
    }
  }
  return matched
}

function PasswordToggleButton({
  shown,
  onToggle,
}: {
  shown: boolean
  onToggle: () => void
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={onToggle}
      aria-label={shown ? "Hide password" : "Show password"}
      aria-pressed={shown}
    >
      {shown ? <EyeOff /> : <Eye />}
    </Button>
  )
}

function LoginForm({ nextParam }: { nextParam: string | null }) {
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const loginMutation = useLogin(nextParam)

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  })

  const onSubmit = async (values: LoginFormData) => {
    setFormError(null)
    clearErrors()
    try {
      await loginMutation.mutateAsync({
        email: values.email,
        password: values.password,
      })
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401 || error.status === 0) {
          setFormError(error.message)
          return
        }
        if (error.status === 422 && applyFieldErrors(error.fieldErrors, values, setError)) {
          return
        }
      }
      toast.error(getErrorMessage(error))
    }
  }

  const isPending = isSubmitting || loginMutation.isPending

  return (
    <form className="flex flex-col gap-5" onSubmit={handleSubmit(onSubmit)} noValidate>
      {formError && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          aria-invalid={Boolean(errors.email)}
          {...register("email")}
        />
        {errors.email && (
          <p className="text-xs text-destructive">{errors.email.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">Password</Label>
        <div className="flex items-center gap-2">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            aria-invalid={Boolean(errors.password)}
            {...register("password")}
          />
          <PasswordToggleButton
            shown={showPassword}
            onToggle={() => setShowPassword((prev) => !prev)}
          />
        </div>
        {errors.password && (
          <p className="text-xs text-destructive">{errors.password.message}</p>
        )}
      </div>

      <Button type="submit" size="lg" disabled={isPending} className="w-full">
        {isPending ? "Logging in..." : "Log in"}
        <ArrowRight data-icon="inline-end" />
      </Button>
    </form>
  )
}

function SignupForm({ nextParam }: { nextParam: string | null }) {
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const signupMutation = useSignup(nextParam)

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      full_name: "",
      email: "",
      password: "",
      household_name: "",
    },
  })

  const onSubmit = async (values: SignupFormData) => {
    setFormError(null)
    clearErrors()
    try {
      const trimmedHousehold = values.household_name?.trim()
      await signupMutation.mutateAsync({
        full_name: values.full_name,
        email: values.email,
        password: values.password,
        ...(trimmedHousehold ? { household_name: trimmedHousehold } : {}),
      })
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 409) {
          setError("email", { message: "An account with this email already exists" })
          return
        }
        if (error.status === 0) {
          setFormError(error.message)
          return
        }
        if (error.status === 422 && applyFieldErrors(error.fieldErrors, values, setError)) {
          return
        }
      }
      toast.error(getErrorMessage(error))
    }
  }

  const isPending = isSubmitting || signupMutation.isPending

  return (
    <form className="flex flex-col gap-5" onSubmit={handleSubmit(onSubmit)} noValidate>
      {formError && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="name">Full name</Label>
        <Input
          id="name"
          autoComplete="name"
          placeholder="Your name"
          aria-invalid={Boolean(errors.full_name)}
          {...register("full_name")}
        />
        {errors.full_name && (
          <p className="text-xs text-destructive">{errors.full_name.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          aria-invalid={Boolean(errors.email)}
          {...register("email")}
        />
        {errors.email && (
          <p className="text-xs text-destructive">{errors.email.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">Password</Label>
        <div className="flex items-center gap-2">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            aria-invalid={Boolean(errors.password)}
            {...register("password")}
          />
          <PasswordToggleButton
            shown={showPassword}
            onToggle={() => setShowPassword((prev) => !prev)}
          />
        </div>
        {errors.password && (
          <p className="text-xs text-destructive">{errors.password.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="household_name">Household name (optional)</Label>
        <Input
          id="household_name"
          autoComplete="organization"
          placeholder="e.g. Khan Family"
          aria-invalid={Boolean(errors.household_name)}
          {...register("household_name")}
        />
        {errors.household_name && (
          <p className="text-xs text-destructive">{errors.household_name.message}</p>
        )}
      </div>

      <Button type="submit" size="lg" disabled={isPending} className="w-full">
        {isPending ? "Creating account..." : "Create account"}
        <ArrowRight data-icon="inline-end" />
      </Button>
    </form>
  )
}

export function AccountPage({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup"
  const searchParams = useSearchParams()
  const rawNext = searchParams.get("next")
  const validatedNext = safeNext(rawNext)
  const nextQuery = validatedNext ? `?next=${encodeURIComponent(validatedNext)}` : ""

  return (
    <main className="flex min-h-screen flex-col bg-background font-sans text-foreground md:flex-row">
      <aside className="flex flex-col gap-10 bg-primary px-7 py-8 text-primary-foreground md:min-h-screen md:w-2/5 md:px-10 lg:px-16 lg:py-12">
        <Link
          href="/"
          aria-label="FamLedger home"
          className="w-fit rounded-xl bg-card px-4 py-3 text-card-foreground"
        >
          <Logo size="md" />
        </Link>
        <p className="hidden max-w-xs text-balance text-2xl font-semibold leading-snug tracking-tight md:block lg:text-3xl">
          A simpler way to manage money together.
        </p>
      </aside>

      <section className="flex flex-1 flex-col px-6 py-8 sm:px-10 lg:px-16">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Back to home
          </Link>
          <span className="text-sm text-muted-foreground">
            {isSignup ? "Already have an account?" : "New to FamLedger?"}{" "}
            <Link
              href={`${isSignup ? "/login" : "/signup"}${nextQuery}`}
              className="font-semibold text-primary hover:underline"
            >
              {isSignup ? "Log in" : "Sign up"}
            </Link>
          </span>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 py-12">
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-primary">
              {isSignup ? "LET’S GET STARTED" : "WELCOME BACK"}
            </span>
            <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              {isSignup ? "Create your account" : "Log in to FamLedger"}
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground">
              {isSignup
                ? "Make space for a clearer financial future, together."
                : "Pick up where you left off with your household finances."}
            </p>
          </div>

          {isSignup && (
            <Alert>
              <Info aria-hidden="true" />
              <AlertTitle>Demo environment</AlertTitle>
              <AlertDescription>
                Demo environment: do not enter real financial data. All data is fabricated.
              </AlertDescription>
            </Alert>
          )}

          {isSignup ? (
            <SignupForm nextParam={validatedNext} />
          ) : (
            <LoginForm nextParam={validatedNext} />
          )}
        </div>
      </section>
    </main>
  )
}
