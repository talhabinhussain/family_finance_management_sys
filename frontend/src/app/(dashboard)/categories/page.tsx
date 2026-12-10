import type { Metadata } from "next"
import { CategoriesView } from "@/components/categories/categories-view"

export const instant = false

export const metadata: Metadata = {
  title: "Categories",
  description: "Manage expense categories",
}

export default function CategoriesPage() {
  return <CategoriesView />
}
