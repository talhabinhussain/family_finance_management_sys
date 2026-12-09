import type { Metadata } from "next"
import { AccountPage } from "@/components/auth/account-page"

export const metadata: Metadata = { title: "Log in" }

export default function LoginPage() {
  return <AccountPage mode="login" />
}
