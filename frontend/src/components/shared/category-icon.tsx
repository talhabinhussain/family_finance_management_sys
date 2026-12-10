import {
  BookOpen,
  Bus,
  Clapperboard,
  GraduationCap,
  HeartPulse,
  House,
  Lightbulb,
  ShoppingBasket,
  Tag,
  Utensils,
  type LucideIcon,
} from "lucide-react"

const categoryIcons: { match: RegExp; icon: LucideIcon }[] = [
  { match: /education|school|tuition|college|university/i, icon: GraduationCap },
  { match: /book/i, icon: BookOpen },
  { match: /food|dining|restaurant|meal/i, icon: Utensils },
  { match: /grocer|shopping/i, icon: ShoppingBasket },
  { match: /medical|health|doctor|pharmacy/i, icon: HeartPulse },
  { match: /rent|housing|home|mortgage/i, icon: House },
  { match: /transport|travel|fuel|car|taxi/i, icon: Bus },
  { match: /utilities|electric|water|gas|internet/i, icon: Lightbulb },
  { match: /entertainment|movie|leisure/i, icon: Clapperboard },
]

export function CategoryIcon({ name }: { name: string }) {
  const Icon = categoryIcons.find(({ match }) => match.test(name))?.icon ?? Tag

  return (
    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden="true">
      <Icon className="size-4" />
    </span>
  )
}
