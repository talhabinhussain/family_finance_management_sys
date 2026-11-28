"use client"

import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { useQueryClient } from "@tanstack/react-query"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ApiError, getErrorMessage } from "@/lib/api"
import { queryKeys } from "@/hooks/query-keys"
import { useCreateCategory, useUpdateCategory } from "@/hooks/use-categories"
import type { Category } from "@/types"

const categoryFormSchema = z.object({
  category_name: z
    .string()
    .trim()
    .min(1, "Category name is required")
    .max(50, "Category name must be at most 50 characters"),
})

type CategoryFormData = z.infer<typeof categoryFormSchema>

const DEFAULT_VALUES: CategoryFormData = {
  category_name: "",
}

interface CategoryFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  category?: Category | null
  onSuccess?: (category: Category) => void
}

export function CategoryFormDialog({
  open,
  onOpenChange,
  category,
  onSuccess,
}: CategoryFormDialogProps) {
  const isEdit = Boolean(category)
  const queryClient = useQueryClient()
  const createCategory = useCreateCategory()
  const updateCategory = useUpdateCategory()

  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormData>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: DEFAULT_VALUES,
  })

  useEffect(() => {
    if (open) {
      if (category) {
        reset({
          category_name: category.category_name,
        })
      } else {
        reset(DEFAULT_VALUES)
      }
      clearErrors()
    }
  }, [open, category, reset, clearErrors])

  const handleClose = () => {
    reset(DEFAULT_VALUES)
    clearErrors()
    onOpenChange(false)
  }

  const onSubmit = async (values: CategoryFormData) => {
    clearErrors()
    try {
      if (isEdit && category) {
        const updated = await updateCategory.mutateAsync({
          id: category.category_id,
          data: { category_name: values.category_name },
        })
        toast.success("Category updated")
        onSuccess?.(updated)
        handleClose()
      } else {
        const created = await createCategory.mutateAsync({
          category_name: values.category_name,
          category_type: "Expense",
        })

        queryClient.setQueryData<Category[]>(queryKeys.categories, (old) => {
          if (!old) return [created]
          const exists = old.some((c) => c.category_id === created.category_id)
          return exists ? old : [...old, created]
        })

        toast.success("Category created")
        onSuccess?.(created)
        handleClose()
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setError("category_name", {
          type: "manual",
          message: error.message,
        })
        return
      }
      toast.error(getErrorMessage(error))
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Category" : "Add Category"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update category name. Changes will apply to all historical records."
              : "Create a new expense category to categorize spending."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="category-name">Category Name</Label>
            <Input
              id="category-name"
              placeholder="e.g. Groceries, Entertainment"
              maxLength={50}
              {...register("category_name")}
              aria-invalid={Boolean(errors.category_name)}
            />
            {errors.category_name && (
              <p className="text-xs text-destructive">{errors.category_name.message}</p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? isEdit
                  ? "Saving..."
                  : "Creating..."
                : isEdit
                  ? "Save changes"
                  : "Create category"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
