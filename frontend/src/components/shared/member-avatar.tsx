import Image from "next/image"
import { avatarPath } from "@/lib/member-avatars"

export function MemberAvatar({ avatarKey, name = "Member avatar", size = "sm" }: { avatarKey?: string | null; name?: string; size?: "sm" | "md" }) {
  return (
    <span className={`inline-flex shrink-0 overflow-hidden rounded-full bg-primary/10 ${size === "md" ? "size-14" : "size-9"}`}>
      <Image src={avatarPath(avatarKey)} alt={name} width={size === "md" ? 56 : 36} height={size === "md" ? 56 : 36} className="size-full object-cover" />
    </span>
  )
}
