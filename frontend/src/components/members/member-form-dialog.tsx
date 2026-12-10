"use client"

import { useEffect } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { AvatarSelector } from "@/components/members/AvatarSelector"
import { ApiError, getErrorMessage } from "@/lib/api"
import { todayISO } from "@/lib/dates"
import { useMounted } from "@/hooks/use-mounted"
import { useCreateMember, useUpdateMember } from "@/hooks/use-members"
import type { AvatarKey, Member, MemberRole } from "@/types"
import { DEFAULT_AVATAR_KEY } from "@/lib/member-avatars"

const ROLES: MemberRole[] = ["Admin", "Earning Member", "Dependent"]

const memberFormSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Full name is required")
    .max(100, "Full name must be at most 100 characters"),
  role: z.enum(["Admin", "Earning Member", "Dependent"] satisfies [MemberRole, ...MemberRole[]], {
    message: "Role is required",
  }),
  date_of_birth: z
    .string()
    .optional()
    .refine(
      (val) => !val || val <= todayISO(),
      "Date of birth cannot be in the future"
    ),
  is_active: z.boolean(),
  avatar_key: z.enum(["boy-1", "boy-2", "man-1", "man-2", "old-man-1", "old-man-2", "girl-1", "girl-2", "woman-1", "woman-2", "old-woman-1", "old-woman-2"]),
})

type MemberFormData = z.infer<typeof memberFormSchema>

const DEFAULT_VALUES: MemberFormData = {
  full_name: "",
  role: "Dependent",
  date_of_birth: "",
  is_active: true,
  avatar_key: DEFAULT_AVATAR_KEY,
}

interface MemberFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  member: Member | null
}

export function MemberFormDialog({
  open,
  onOpenChange,
  member,
}: MemberFormDialogProps) {
  const isEdit = Boolean(member)
  const mounted = useMounted()
  const maxDate = mounted ? todayISO() : undefined
  const createMember = useCreateMember()
  const updateMember = useUpdateMember()

  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<MemberFormData>({
    resolver: zodResolver(memberFormSchema),
    defaultValues: DEFAULT_VALUES,
  })

  useEffect(() => {
    if (open) {
      if (member) {
        reset({
          full_name: member.full_name,
          role: member.role as MemberRole,
          date_of_birth: member.date_of_birth ?? "",
          is_active: member.is_active,
          avatar_key: member.avatar_key,
        })
      } else {
        reset(DEFAULT_VALUES)
      }
      clearErrors()
    }
  }, [open, member, reset, clearErrors])

  const handleClose = () => {
    reset(DEFAULT_VALUES)
    clearErrors()
    onOpenChange(false)
  }

  const onSubmit = async (values: MemberFormData) => {
    clearErrors()
    try {
      if (isEdit && member) {
        await updateMember.mutateAsync({
          id: member.member_id,
          data: {
            full_name: values.full_name,
            role: values.role,
            date_of_birth: values.date_of_birth ? values.date_of_birth : null,
            is_active: values.is_active,
            avatar_key: values.avatar_key,
          },
        })
        toast.success("Member updated.")
      } else {
        await createMember.mutateAsync({
          full_name: values.full_name,
          role: values.role,
          date_of_birth: values.date_of_birth ? values.date_of_birth : null,
          avatar_key: values.avatar_key,
        })
        toast.success("Member created.")
      }
      handleClose()
    } catch (error) {
      if (error instanceof ApiError) {
        let matched = false
        if (error.fieldErrors) {
          for (const [field, msg] of Object.entries(error.fieldErrors)) {
            if (field in values) {
              setError(field as keyof MemberFormData, { message: msg })
              matched = true
            }
          }
        }
        if (!matched) {
          toast.error(getErrorMessage(error))
        }
      } else {
        toast.error(getErrorMessage(error))
      }
    }
  }

  const isPending = isSubmitting || createMember.isPending || updateMember.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Member" : "Add Member"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update member details, role, or active status."
              : "Add a new family member to track their finances and assign a role."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2 rounded-lg border border-border p-3">
            <div>
              <Label>Member avatar</Label>
              <p className="text-sm text-muted-foreground">Choose an avatar for this member.</p>
            </div>
            <Controller name="avatar_key" control={control} render={({ field }) => <AvatarSelector value={field.value as AvatarKey} onChange={field.onChange} disabled={isPending} />} />
            {errors.avatar_key && <p className="text-xs text-destructive">{errors.avatar_key.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="member-full-name">Full Name</Label>
            <Input
              id="member-full-name"
              placeholder="e.g. John Doe"
              aria-invalid={Boolean(errors.full_name)}
              {...register("full_name")}
            />
            {errors.full_name && (
              <p className="text-xs text-destructive">{errors.full_name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="member-role">Role</Label>
            <Controller
              name="role"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="member-role" className="w-full">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((role) => (
                      <SelectItem key={role} value={role}>
                        {role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.role && (
              <p className="text-xs text-destructive">{errors.role.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="member-dob">Date of Birth (Optional)</Label>
            <Input
              id="member-dob"
              type="date"
              max={maxDate || undefined}
              aria-invalid={Boolean(errors.date_of_birth)}
              {...register("date_of_birth")}
            />
            {errors.date_of_birth && (
              <p className="text-xs text-destructive">{errors.date_of_birth.message}</p>
            )}
          </div>

          {isEdit && (
            <div className="space-y-1.5">
              <Label htmlFor="member-status">Status</Label>
              <Controller
                name="is_active"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value ? "active" : "inactive"}
                    onValueChange={(val) => field.onChange(val === "active")}
                  >
                    <SelectTrigger id="member-status" className="w-full">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.is_active && (
                <p className="text-xs text-destructive">{errors.is_active.message}</p>
              )}
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending
                ? isEdit
                  ? "Saving..."
                  : "Adding..."
                : isEdit
                  ? "Save changes"
                  : "Add member"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
