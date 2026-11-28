import type { Metadata } from "next"
import { CategoriesView } from "@/components/categories/categories-view"

export const metadata: Metadata = {
  title: "Categories | Family Finance",
  description: "Manage expense categories",
}

export default function CategoriesPage() {
  return <CategoriesView />
}
