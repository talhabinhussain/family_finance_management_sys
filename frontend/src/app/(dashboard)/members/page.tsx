import type { Metadata } from "next"
import { MembersView } from "@/components/members/members-view"

export const instant = false

export const metadata: Metadata = {
  title: "Members",
}

export default function MembersPage() {
  return <MembersView />
}
