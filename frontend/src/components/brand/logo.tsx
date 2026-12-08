import { cn } from "@/lib/utils"

export type LogoSize = "sm" | "md" | "lg"
export type LogoTone = "auto" | "light"

export interface LogoProps {
  size?: LogoSize
  showWordmark?: boolean
  tone?: LogoTone
  className?: string
  wordmarkClassName?: string
}

const sizeStyles: Record<
  LogoSize,
  { tile: string; svg: string; text: string; gap: string }
> = {
  sm: {
    tile: "size-6 rounded-md",
    svg: "size-4",
    text: "text-base",
    gap: "gap-2",
  },
  md: {
    tile: "size-8 rounded-lg",
    svg: "size-5",
    text: "text-xl",
    gap: "gap-2.5",
  },
  lg: {
    tile: "size-10 rounded-xl",
    svg: "size-6",
    text: "text-2xl",
    gap: "gap-3",
  },
}

/** Brand mark and wordmark for FamLedger (house outline over ledger bars). */
export function Logo({
  size = "md",
  showWordmark = true,
  tone = "auto",
  className,
  wordmarkClassName,
}: LogoProps) {
  const s = sizeStyles[size]
  const isLight = tone === "light"

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center select-none whitespace-nowrap",
        s.gap,
        className,
      )}
    >
      <span
        className={cn(
          "grid shrink-0 place-items-center shadow-xs",
          s.tile,
          isLight
            ? "bg-sidebar-primary text-sidebar-primary-foreground"
            : "bg-primary text-primary-foreground",
        )}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={s.svg}
        >
          <path
            d="M6.5 14L16 6.5L25.5 14"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 12V18.5M22.5 12V18.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M8.5 18.5H23.5M8.5 22.25H23.5M8.5 26H17.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {showWordmark && (
        <span
          className={cn(
            "font-sans font-bold tracking-tight leading-none",
            s.text,
            isLight ? "text-sidebar-foreground" : "text-foreground",
            wordmarkClassName,
          )}
        >
          Fam
          <span
            className={
              isLight
                ? "text-[color-mix(in_oklch,var(--sidebar-primary),white_24%)]"
                : "text-primary"
            }
          >
            Ledger
          </span>
        </span>
      )}
    </span>
  )
}
