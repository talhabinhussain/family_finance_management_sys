import type { Metadata } from "next"
import { AccountPage } from "@/components/auth/account-page"

export const metadata: Metadata = { title: "Sign up" }

export default function SignupPage() {
  return <AccountPage mode="signup" />
}
