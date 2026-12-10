"use client"

import { useState } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { Pencil, PlusIcon, Power } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DataState, EmptyState, LoadingState } from "@/components/shared/data-state"
import { CategoryIcon } from "@/components/shared/category-icon"
import { ApiError, getErrorMessage } from "@/lib/api"
import { useUpdateCategory } from "@/hooks/use-categories"
import type { Category } from "@/types"

interface CategoryTableProps {
  query: UseQueryResult<Category[]>
  onAddCategory: () => void
  onEditCategory: (category: Category) => void
}

export function CategoryTable({
  query,
  onAddCategory,
  onEditCategory,
}: CategoryTableProps) {
  const updateCategory = useUpdateCategory()
  const [togglingId, setTogglingId] = useState<number | null>(null)

  const handleToggleStatus = async (category: Category) => {
    const nextStatus = !category.is_active
    setTogglingId(category.category_id)
    try {
      await updateCategory.mutateAsync({
        id: category.category_id,
        data: { is_active: nextStatus },
      })
      toast.success(nextStatus ? "Category activated" : "Category deactivated")
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        toast.error(error.message)
      } else {
        toast.error(getErrorMessage(error))
      }
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <DataState
      query={query}
      loading={<LoadingState rows={5} />}
      empty={
        <EmptyState
          title="No categories yet"
          description="Create expense categories to organize and track household spending."
          action={
            <Button onClick={onAddCategory}>
              <PlusIcon data-icon="inline-start" />
              Add Category
            </Button>
          }
        />
      }
    >
      {(categories) => (
        <div className="overflow-x-auto overflow-y-hidden rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[300px]">Category Name</TableHead>
                <TableHead className="w-[150px]">Status</TableHead>
                <TableHead className="w-[180px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...categories]
                .sort((a, b) => a.category_name.localeCompare(b.category_name))
                .map((category) => {
                  const isToggling = togglingId === category.category_id

                  return (
                    <TableRow key={category.category_id}>
                      <TableCell className="font-medium text-foreground">
                        <span className="flex items-center gap-3">
                          <CategoryIcon name={category.category_name} />
                          {category.category_name}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={category.is_active ? "secondary" : "outline"}
                          className={category.is_active ? "" : "text-muted-foreground"}
                        >
                          {category.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onEditCategory(category)}
                            aria-label={`Edit ${category.category_name}`}
                          >
                            <Pencil className="h-4 w-4" />
                            <span className="hidden sm:inline">Edit</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleToggleStatus(category)}
                            disabled={isToggling}
                            aria-label={
                              category.is_active
                                ? `Deactivate ${category.category_name}`
                                : `Activate ${category.category_name}`
                            }
                          >
                            <Power className="h-4 w-4" />
                            <span className="hidden sm:inline">
                              {category.is_active ? "Deactivate" : "Activate"}
                            </span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
            </TableBody>
          </Table>
        </div>
      )}
    </DataState>
  )
}
