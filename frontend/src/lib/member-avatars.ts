import type { AvatarKey } from "@/types"

export const DEFAULT_AVATAR_KEY: AvatarKey = "man-1"

export const AVATAR_CATALOG = [
  { category: "Boys", options: ["boy-1", "boy-2"] },
  { category: "Men", options: ["man-1", "man-2"] },
  { category: "Older Men", options: ["old-man-1", "old-man-2"] },
  { category: "Girls", options: ["girl-1", "girl-2"] },
  { category: "Women", options: ["woman-1", "woman-2"] },
  { category: "Older Women", options: ["old-woman-1", "old-woman-2"] },
] as const satisfies ReadonlyArray<{ category: string; options: readonly AvatarKey[] }>

export const AVATAR_PATHS: Record<AvatarKey, string> = {
  "boy-1": "/avatars/boy-1.svg",
  "boy-2": "/avatars/boy-2.svg",
  "man-1": "/avatars/man-1.svg",
  "man-2": "/avatars/man-2.svg",
  "old-man-1": "/avatars/old-man-1.svg",
  "old-man-2": "/avatars/old-man-2.svg",
  "girl-1": "/avatars/girl-1.svg",
  "girl-2": "/avatars/girl-2.svg",
  "woman-1": "/avatars/woman-1.svg",
  "woman-2": "/avatars/woman-2.svg",
  "old-woman-1": "/avatars/old-woman-1.svg",
  "old-woman-2": "/avatars/old-woman-2.svg",
}

export function avatarPath(key: string | null | undefined) {
  return key && key in AVATAR_PATHS ? AVATAR_PATHS[key as AvatarKey] : AVATAR_PATHS[DEFAULT_AVATAR_KEY]
}
