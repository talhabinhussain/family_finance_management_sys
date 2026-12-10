import { Baby, UserRound } from "lucide-react"

export function MemberAvatar({ role }: { role: string }) {
  const Icon = role === "Dependent" ? Baby : UserRound

  return (
    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden="true">
      <Icon className="size-4" />
    </span>
  )
}
