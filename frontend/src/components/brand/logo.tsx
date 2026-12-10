import Image from "next/image"
import { cn } from "@/lib/utils"

export type LogoSize = "sm" | "md" | "lg"
export type LogoTone = "auto" | "light" | "dark" | "pill"

export interface LogoProps {
  size?: LogoSize
  showWordmark?: boolean
  tone?: LogoTone
  collapseToIcon?: boolean
  className?: string
}

const sizeStyles: Record<
  LogoSize,
  { full: string; icon: string; pill: string }
> = {
  sm: {
    full: "h-7 w-auto",
    icon: "size-6",
    pill: "rounded-lg px-2.5 py-1",
  },
  md: {
    full: "h-8 w-auto",
    icon: "size-8",
    pill: "rounded-xl px-3.5 py-2",
  },
  lg: {
    full: "h-10 w-auto",
    icon: "size-11",
    pill: "rounded-2xl px-4 py-2.5",
  },
}

const ASSETS = {
  light: {
    full: { src: "/images/logo-light.png", width: 496, height: 113 },
    icon: { src: "/images/logo-icon-light.png", width: 113, height: 113 },
  },
  dark: {
    full: { src: "/images/logo-dark.png", width: 483, height: 109 },
    icon: { src: "/images/logo-icon-dark.png", width: 109, height: 109 },
  },
} as const

function LogoImageGroup({
  variant,
  tone,
  imgClassName,
}: {
  variant: "full" | "icon"
  tone: LogoTone
  imgClassName: string
}) {
  const showLight = tone === "light" || tone === "pill" || tone === "auto"
  const showDark = tone === "dark" || tone === "auto"

  return (
    <>
      {showLight && (
        <Image
          src={ASSETS.light[variant].src}
          alt="FamLedger"
          width={ASSETS.light[variant].width}
          height={ASSETS.light[variant].height}
          priority
          className={cn(
            "object-contain select-none",
            imgClassName,
            tone === "auto" && "dark:hidden",
          )}
        />
      )}
      {showDark && (
        <Image
          src={ASSETS.dark[variant].src}
          alt="FamLedger"
          width={ASSETS.dark[variant].width}
          height={ASSETS.dark[variant].height}
          priority
          className={cn(
            "object-contain select-none",
            imgClassName,
            tone === "auto" && "hidden dark:block",
          )}
        />
      )}
    </>
  )
}

/** Brand mark and wordmark for FamLedger, adapting across light and dark backgrounds. */
export function Logo({
  size = "md",
  showWordmark = true,
  tone = "auto",
  collapseToIcon = false,
  className,
}: LogoProps) {
  const s = sizeStyles[size]
  const isPill = tone === "pill"

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center select-none whitespace-nowrap",
        isPill && [s.pill, "bg-white shadow-xs"],
        className,
      )}
    >
      {showWordmark && (
        <span
          className={cn(
            "inline-flex items-center",
            collapseToIcon && "group-data-[collapsible=icon]:hidden",
          )}
        >
          <LogoImageGroup variant="full" tone={tone} imgClassName={s.full} />
        </span>
      )}
      {(!showWordmark || collapseToIcon) && (
        <span
          className={cn(
            "inline-flex items-center",
            collapseToIcon &&
              showWordmark &&
              "hidden group-data-[collapsible=icon]:inline-flex",
          )}
        >
          <LogoImageGroup variant="icon" tone={tone} imgClassName={s.icon} />
        </span>
      )}
    </span>
  )
}
