"use client"

import { useState } from "react"
import { PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { CategoryTable } from "@/components/categories/category-table"
import { CategoryFormDialog } from "@/components/categories/category-form-dialog"
import { useCategories } from "@/hooks/use-categories"
import type { Category } from "@/types"

export function CategoriesView() {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null)

  const categoriesQuery = useCategories({
    category_type: "Expense",
    active_only: false,
  })

  const handleAddCategory = () => {
    setSelectedCategory(null)
    setDialogOpen(true)
  }

  const handleEditCategory = (category: Category) => {
    setSelectedCategory(category)
    setDialogOpen(true)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Categories"
        description="Manage expense categories. Deactivate categories instead of deleting them to preserve historical records."
        action={
          <Button onClick={handleAddCategory}>
            <PlusIcon data-icon="inline-start" />
            Add Category
          </Button>
        }
      />

      <CategoryTable
        query={categoriesQuery}
        onAddCategory={handleAddCategory}
        onEditCategory={handleEditCategory}
      />

      <CategoryFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        category={selectedCategory}
      />
    </div>
  )
}
