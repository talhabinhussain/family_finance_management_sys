"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, ArrowRight, Eye, EyeOff, Info, LayoutDashboard, LineChart, Users } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

export function AccountPage({ mode }: { mode: "login" | "signup" }) {
  const [showPassword, setShowPassword] = useState(false)
  const isSignup = mode === "signup"

  return (
    <main className="flex min-h-screen flex-col bg-background font-sans text-foreground md:flex-row">
      <aside className="flex flex-col justify-between gap-10 bg-primary px-7 py-8 text-primary-foreground md:min-h-screen md:w-2/5 md:px-10 lg:px-16 lg:py-12">
        <Link href="/" aria-label="FamLedger home" className="inline-flex w-fit items-center gap-3 text-2xl font-bold tracking-tight">
          <Logo size="lg" tone="light" showWordmark={false} />
          FamLedger
        </Link>
        <div className="hidden max-w-md flex-col gap-6 md:flex md:py-12">
          <span className="text-sm font-semibold uppercase tracking-widest text-primary-foreground/80">A little more clarity</span>
          <h2 className="text-balance text-3xl font-semibold leading-tight tracking-tight lg:text-5xl">A better way to manage money, together.</h2>
          <p className="text-base leading-relaxed text-primary-foreground/85">Bring your household finances into focus, one thoughtful step at a time.</p>
          <div className="flex flex-col gap-4 pt-3 text-sm font-medium">
            <span className="flex items-center gap-3"><LayoutDashboard className="size-5" aria-hidden="true" /> Your finances in one place</span>
            <span className="flex items-center gap-3"><LineChart className="size-5" aria-hidden="true" /> A clearer view of your goals</span>
            <span className="flex items-center gap-3"><Users className="size-5" aria-hidden="true" /> Made for your household</span>
          </div>
        </div>
        <p className="hidden text-sm text-primary-foreground/75 md:block">FamLedger · Better money moments, together.</p>
      </aside>

      <section className="flex flex-1 flex-col px-6 py-8 sm:px-10 lg:px-16">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft className="size-4" aria-hidden="true" /> Back to home</Link>
          <span className="text-sm text-muted-foreground">{isSignup ? "Already have an account?" : "New to FamLedger?"} <Link href={isSignup ? "/login" : "/signup"} className="font-semibold text-primary hover:underline">{isSignup ? "Log in" : "Sign up"}</Link></span>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 py-12">
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-primary">{isSignup ? "LET’S GET STARTED" : "WELCOME BACK"}</span>
            <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">{isSignup ? "Create your account" : "Log in to FamLedger"}</h1>
            <p className="text-base leading-relaxed text-muted-foreground">{isSignup ? "Make space for a clearer financial future, together." : "Pick up where you left off with your household finances."}</p>
          </div>

          <Alert>
            <Info aria-hidden="true" />
            <AlertTitle>Account access is coming soon</AlertTitle>
            <AlertDescription>These forms are a preview. Sign-in and account creation will be available when authentication is connected. Please don&apos;t enter real passwords yet.</AlertDescription>
          </Alert>

          <form className="flex flex-col gap-5" onSubmit={(event) => event.preventDefault()}>
            {isSignup && <div className="flex flex-col gap-2"><Label htmlFor="name">Full name</Label><Input id="name" autoComplete="name" placeholder="Your name" /></div>}
            <div className="flex flex-col gap-2"><Label htmlFor="email">Email address</Label><Input id="email" type="email" autoComplete="email" placeholder="you@example.com" /></div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Password</Label>
              <div className="flex items-center gap-2">
                <Input id="password" type={showPassword ? "text" : "password"} autoComplete={isSignup ? "new-password" : "current-password"} placeholder="Enter your password" />
                <Button type="button" variant="outline" size="icon" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
                  {showPassword ? <EyeOff /> : <Eye />}
                </Button>
              </div>
            </div>
            <Button type="submit" size="lg" disabled className="w-full">{isSignup ? "Create account" : "Log in"} <ArrowRight data-icon="inline-end" /></Button>
          </form>
          <div className="border-t border-border pt-5 text-center">
            <p className="text-sm leading-relaxed text-muted-foreground">Want to explore while account access is being built?</p>
            <Link href="/dashboard" className={cn(buttonVariants({ variant: "link" }), "mt-2")}>Open dashboard without signing in <ArrowRight data-icon="inline-end" /></Link>
          </div>
        </div>
      </section>
    </main>
  )
}
