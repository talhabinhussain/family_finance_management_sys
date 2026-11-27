"use client"

import { useState } from "react"
import { PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { MemberTable } from "@/components/members/member-table"
import { MemberFormDialog } from "@/components/members/member-form-dialog"
import { useMembers } from "@/hooks/use-members"
import type { Member } from "@/types"

export function MembersView() {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedMember, setSelectedMember] = useState<Member | null>(null)

  const membersQuery = useMembers()

  const handleAddMember = () => {
    setSelectedMember(null)
    setDialogOpen(true)
  }

  const handleEditMember = (member: Member) => {
    setSelectedMember(member)
    setDialogOpen(true)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Members"
        description="Manage family members and their roles."
        action={
          <Button onClick={handleAddMember}>
            <PlusIcon data-icon="inline-start" />
            Add Member
          </Button>
        }
      />

      <MemberTable
        query={membersQuery}
        onAddMember={handleAddMember}
        onEditMember={handleEditMember}
      />

      <MemberFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        member={selectedMember}
      />
    </div>
  )
}
