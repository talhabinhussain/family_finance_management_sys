"use client"

import type { UseQueryResult } from "@tanstack/react-query"
import { Pencil, PlusIcon } from "lucide-react"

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
import { MemberAvatar } from "@/components/shared/member-avatar"
import { formatDate } from "@/lib/formatters"
import type { Member } from "@/types"

interface MemberTableProps {
  query: UseQueryResult<Member[]>
  onAddMember: () => void
  onEditMember: (member: Member) => void
}

export function MemberTable({ query, onAddMember, onEditMember }: MemberTableProps) {
  return (
    <DataState
      query={query}
      loading={<LoadingState rows={5} />}
      empty={
        <EmptyState
          title="No members yet"
          description="Add family members to start tracking household finances together."
          action={
            <Button onClick={onAddMember}>
              <PlusIcon data-icon="inline-start" />
              Add Member
            </Button>
          }
        />
      }
    >
      {(members) => (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[200px]">Full Name</TableHead>
                <TableHead className="w-[160px]">Role</TableHead>
                <TableHead className="w-[160px]">Date of Birth</TableHead>
                <TableHead className="w-[120px]">Status</TableHead>
                <TableHead className="w-[100px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => (
                <TableRow key={member.member_id}>
                  <TableCell className="font-medium text-foreground">
                    <span className="flex items-center gap-3">
                      <MemberAvatar avatarKey={member.avatar_key} name={`${member.full_name} avatar`} />
                      {member.full_name}
                    </span>
                  </TableCell>
                  <TableCell>{member.role}</TableCell>
                  <TableCell className="tabular-nums">
                    {member.date_of_birth ? formatDate(member.date_of_birth) : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={member.is_active ? "secondary" : "outline"}
                      className={member.is_active ? "" : "text-muted-foreground"}
                    >
                      {member.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onEditMember(member)}
                      aria-label={`Edit ${member.full_name}`}
                    >
                      <Pencil className="h-4 w-4" />
                      <span className="hidden sm:inline">Edit</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </DataState>
  )
}
