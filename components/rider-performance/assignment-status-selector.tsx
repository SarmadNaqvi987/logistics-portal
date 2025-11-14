"use client"

import { useState, useTransition } from "react"
import { Select, MenuItem, Chip } from "@mui/material"
import { useRouter } from "next/navigation"
import { toast } from "react-hot-toast"
import { updateAssignmentStatus } from "@/app/app/actions/rider-assignments"

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "queued", label: "Queued" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
  { value: "locked", label: "Locked" },
]

type AssignmentStatusSelectorProps = {
  assignmentId: string
  currentStatus: string
}

export default function AssignmentStatusSelector({
  assignmentId,
  currentStatus,
}: AssignmentStatusSelectorProps) {
  const router = useRouter()
  const [status, setStatus] = useState(currentStatus)
  const [isUpdating, startTransition] = useTransition()

  const handleChange = async (event: React.ChangeEvent<{ value: unknown }>) => {
    const nextStatus = event.target.value as string
    setStatus(nextStatus)

    startTransition(async () => {
      try {
        await updateAssignmentStatus({ assignmentId, status: nextStatus })
        toast.success("Assignment status updated")
        router.refresh()
      } catch (error: any) {
        console.error("Failed to update status:", error)
        toast.error(error?.message || "Unable to update assignment")
        setStatus(currentStatus)
      }
    })
  }

  const selectedOption = STATUS_OPTIONS.find((option) => option.value === status)

  return (
    <Select
      value={status}
      onChange={handleChange}
      size="small"
      sx={{ minWidth: 150 }}
      disabled={isUpdating}
      renderValue={() => selectedOption?.label ?? status}
    >
      {STATUS_OPTIONS.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          <Chip label={option.label} size="small" color={option.value === status ? "primary" : "default"} />
        </MenuItem>
      ))}
    </Select>
  )
}
