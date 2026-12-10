"use client"

import { ChevronDown } from "lucide-react"
import Image from "next/image"

import { AVATAR_CATALOG, avatarPath } from "@/lib/member-avatars"
import type { AvatarKey } from "@/types"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface AvatarSelectorProps {
  value: AvatarKey
  onChange: (value: AvatarKey) => void
  disabled?: boolean
}

export function AvatarSelector({ value, onChange, disabled = false }: AvatarSelectorProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        render={
          <Button
            type="button"
            variant="outline"
            className="h-auto w-full justify-between gap-3 px-3 py-2"
            aria-label="Choose a member avatar"
          />
        }
      >
        <span className="flex min-w-0 items-center gap-3">
          <Image
            src={avatarPath(value)}
            alt=""
            width={40}
            height={40}
            className="size-10 shrink-0 rounded-full"
          />
          <span className="truncate text-sm font-medium">{value}</span>
        </span>
        <ChevronDown data-icon="inline-end" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-[min(22rem,calc(100vw-3rem))] max-h-[min(28rem,calc(100vh-10rem))] overflow-y-auto p-2"
      >
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(nextValue) => onChange(nextValue as AvatarKey)}
          aria-label="Choose a member avatar"
        >
          {AVATAR_CATALOG.map((group) => (
            <div key={group.category} className="mb-3 last:mb-0">
              <DropdownMenuLabel className="px-2 py-1.5 text-xs font-medium">
                {group.category}
              </DropdownMenuLabel>
              <div className="grid grid-cols-2 gap-1">
                {group.options.map((key) => (
                  <DropdownMenuRadioItem
                    key={key}
                    value={key}
                    className="h-auto min-h-24 flex-col justify-center gap-1.5 p-2 pr-2 text-center"
                    aria-label={`Select ${group.category} avatar ${key}`}
                  >
                    <Image
                      src={avatarPath(key)}
                      alt=""
                      width={56}
                      height={56}
                      className="size-14 rounded-full"
                    />
                    <span className="text-xs text-muted-foreground">{key}</span>
                  </DropdownMenuRadioItem>
                ))}
              </div>
            </div>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
