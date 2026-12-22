"use client"

import { useMemo, useState, useTransition } from "react"
import dayjs from "dayjs"
import {
  Box,
  Button,
  Chip,
  Divider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Paper,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
} from "@mui/material"
import { Edit as EditIcon } from "@mui/icons-material"
import { toast } from "react-hot-toast"

import { updateAssignmentStatus } from "@/app/app/actions/rider-assignments"
import { tableActionsCellSx, tableActionsHeaderSx, tableScrollContainerSx } from "@/lib/table-actions"

type AssignmentRecord = {
  id: string
  scheduled_date: string
  sequence: number
  status: string
  status_locked_reason?: string | null
  order?: {
    status?: string | null
    tracking_id?: string | null
    tracking_number?: string | null
    consignee_name?: string | null
    cod_amount?: number | null
  } | null
}

type ActivitySectionProps = {
  assignments: AssignmentRecord[]
  startDateValue: string
  endDateValue: string
  selectedDay: string | null
  riderId: string
  canEdit: boolean
}

type DayGroup = {
  date: string
  delivered: number
  reattempt: number
  cancelled: number
  total: number

}

const DEFAULT_REASON_OPTIONS = [
  "Consignee not available",
  "Shop closed",
  "Cash not ready",
  "Call not answered",
  "Address incomplete",
]

const CANCEL_REASON_OPTIONS = [
  "Consignee refused",
  "Wrong address",
  "Duplicate order",
  "Rider unavailable",
  "Damaged Shipment",
  "Open Shipment Refused",
]

export default function ActivitySection({
  assignments,
  startDateValue,
  endDateValue,
  selectedDay,
  riderId,
  canEdit,
}: ActivitySectionProps) {
  const [editingAssignment, setEditingAssignment] = useState<AssignmentRecord | null>(null)
  const [editStatus, setEditStatus] = useState<string>("")
  const [editReasonOption, setEditReasonOption] = useState<string>("")
  const [customReason, setCustomReason] = useState<string>("")
  const [isUpdating, startTransition] = useTransition()

  const handleEditClick = (assignment: AssignmentRecord) => {
    setEditingAssignment(assignment)
    setEditStatus(assignment.status)
    const currentReason = assignment.status_locked_reason ?? ""
    // We cannot easily determine if the existing reason came from the list or is custom.
    // For editing existing ones, if it matches a list item we could pre-select it, but status context matters.
    // Simplifying: Default to empty selection for list, set custom reason to current.
    // User can re-select from list if needed.
    setEditReasonOption("")
    setCustomReason(currentReason)
  }

  const handleCloseEdit = () => {
    setEditingAssignment(null)
    setEditStatus("")
    setEditReasonOption("")
    setCustomReason("")
  }

  const handleSaveStatus = () => {
    if (!editingAssignment) return

    startTransition(async () => {
      try {
        let finalStatus = editStatus
        let finalReason = ""

        if (editStatus === "reattempt" || editStatus === "cancelled") {
          finalReason = editReasonOption === "custom" ? customReason : editReasonOption
          if (!finalReason) {
            // If they selected nothing and custom is empty (or they selected nothing)
            // Wait, if they select nothing in dropdown, finalReason is empty.
            // We should probably enforce selection or default.
            // But previously we defaulted if empty.
            // Let's keep the logic simple: if empty here, the next blocks handle defaults for "Cancelled by supervisor" etc?
            // No, the UI logic implies they must select something.
            // But let's allow the fallbacks below to catch it if they don't select?
            // Actually the `updateAssignmentStatus` logic below overrides it if empty.
          }
        }

        // Map UI selections to DB status/reason
        if (editStatus === "delivered") {
          finalStatus = "completed"
          finalReason = ""
        } else if (editStatus === "cancelled") {
          finalStatus = "locked"
          if (!finalReason) finalReason = "Cancelled by supervisor"
        } else if (editStatus === "reattempt") {
          finalStatus = "locked"
          if (!finalReason) finalReason = "Reattempt requested by supervisor"
        } else if (editStatus === "queued") {
          finalStatus = "queued"
          finalReason = ""
        }

        await updateAssignmentStatus({
          assignmentId: editingAssignment.id,
          status: finalStatus as any,
          reason: finalReason
        })
        toast.success("Status updated successfully")
        handleCloseEdit()
      } catch (error) {
        console.error("Failed to update status:", error)
        toast.error("Failed to update status")
      }
    })
  }

  const grouped = useMemo(() => {
    const map = new Map<string, DayGroup>()

    assignments.forEach((assignment) => {
      const key = dayjs(assignment.scheduled_date).format("YYYY-MM-DD")
      const group =
        map.get(key) ??
        {
          date: key,
          delivered: 0,
          reattempt: 0,
          cancelled: 0,
          total: 0,
        }

      const status = assignment.status
      const reason = (assignment.status_locked_reason ?? "").toLowerCase()

      const isDelivered = status === "completed"
      const isReattempt =
        status === "locked" &&
        (reason.includes("reattempt") ||
          reason.includes("not available") ||
          reason.includes("incomplete") ||
          reason.includes("contact") ||
          reason.includes("later"))

      const isCancelled =
        status === "cancelled" ||
        (status === "locked" &&
          !isReattempt &&
          (reason.includes("cancel") || reason.includes("return") || reason.includes("fake")))

      // Default extra locked items to reattempt if not explicitly cancelled
      const isOtherLocked = status === "locked" && !isReattempt && !isCancelled

      if (isDelivered) group.delivered += 1
      else if (isCancelled) group.cancelled += 1
      else if (isReattempt || isOtherLocked) group.reattempt += 1

      group.total += 1
      map.set(key, group)
    })

    return Array.from(map.values()).sort((a, b) => (a.date < b.date ? 1 : -1))
  }, [assignments])

  const topGroups = grouped.slice(0, 10)
  const detailAssignments = selectedDay
    ? assignments.filter((assignment) => dayjs(assignment.scheduled_date).isSame(selectedDay, "day"))
    : []

  const buildDayLink = (day: string) => {
    const params = new URLSearchParams()
    params.set("startDate", startDateValue)
    params.set("endDate", endDateValue)
    params.set("day", day)
    return `/rider-performance/${riderId}?${params.toString()}`
  }

  const handleDownload = () => {
    const exportAssignments = selectedDay ? detailAssignments : assignments
    if (exportAssignments.length === 0) return

    const header = ["Date", "Sequence", "Status", "Tracking", "Consignee", "COD"].join(",")
    const rows = exportAssignments.map((assignment) => {
      const tracking = assignment.order?.tracking_id ?? assignment.order?.tracking_number ?? ""
      const consignee = assignment.order?.consignee_name ?? ""
      const cod = assignment.order?.cod_amount ?? 0
      const date = dayjs(assignment.scheduled_date).format("YYYY-MM-DD")
      const status =
        assignment.status_locked_reason ? `${assignment.status} (${assignment.status_locked_reason})` : assignment.status

      return [
        date,
        assignment.sequence,
        `"${status}"`,
        `"${tracking}"`,
        `"${consignee.replace(/"/g, '""')}"`,
        cod,
      ].join(",")
    })

    const csv = [header, ...rows].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = selectedDay ? `rider-activity-${selectedDay}.csv` : "rider-activity.csv"
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ xs: "flex-start", sm: "center" }}>
        <Typography variant="subtitle1" fontWeight={600}>
          Daily Summary
        </Typography>
        <Button variant="outlined" size="small" onClick={handleDownload} disabled={assignments.length === 0}>
          Download Excel
        </Button>
      </Stack>

      {topGroups.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No assignments found in the selected date range.
        </Typography>
      ) : (
        <Paper variant="outlined" sx={{ overflowX: "auto" }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Delivered</TableCell>
                <TableCell>Reattempt</TableCell>
                <TableCell>Cancelled</TableCell>
                <TableCell>Total</TableCell>
                <TableCell align="right" sx={tableActionsHeaderSx}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {topGroups.map((group) => (
                <TableRow key={group.date} hover>
                  <TableCell>{dayjs(group.date).format("DD MMM YYYY")}</TableCell>
                  <TableCell>{group.delivered}</TableCell>
                  <TableCell>{group.reattempt}</TableCell>
                  <TableCell>{group.cancelled}</TableCell>
                  <TableCell>{group.total}</TableCell>
                  <TableCell align="right" sx={tableActionsCellSx}>
                    <Button size="small" variant="text" href={buildDayLink(group.date)}>
                      View day
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {grouped.length > 10 && (
            <Typography variant="caption" color="text.secondary" sx={{ px: 2, py: 1, display: "block" }}>
              Showing latest 10 days. Narrow the date range to see other days.
            </Typography>
          )}
        </Paper>
      )}

      <Divider />

      {selectedDay ? (
        <Stack spacing={2}>
          <Typography variant="subtitle1" fontWeight={600}>
            Shipments for {dayjs(selectedDay).format("DD MMM YYYY")}
          </Typography>
          <TableContainer sx={tableScrollContainerSx}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Sequence</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Tracking</TableCell>
                  <TableCell>Consignee</TableCell>
                  <TableCell>COD (PKR)</TableCell>
                  {canEdit && <TableCell align="right" sx={tableActionsHeaderSx}>Action</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {detailAssignments.map((assignment) => {
                  const tracking = assignment.order?.tracking_id ?? assignment.order?.tracking_number ?? "—"
                  const isToday = dayjs(assignment.scheduled_date).isSame(dayjs(), "day")
                  const reason = (assignment.status_locked_reason ?? "").toLowerCase()

                  let chipColor: "default" | "success" | "error" | "warning" = "default"
                  if (!isToday) {
                    if (assignment.status === "completed") {
                      chipColor = "success"
                    } else if (
                      assignment.status === "cancelled" ||
                      (assignment.status === "locked" &&
                        (reason.includes("cancel") || reason.includes("return") || reason.includes("fake")))
                    ) {
                      chipColor = "error"
                    } else if (assignment.status === "locked") {
                      chipColor = "warning"
                    }
                  }

                  const statusLabel =
                    assignment.status_locked_reason
                      ? `${assignment.status} · ${assignment.status_locked_reason}`
                      : assignment.status

                  return (
                    <TableRow key={assignment.id}>
                      <TableCell>{assignment.sequence}</TableCell>
                      <TableCell>
                        <Chip label={statusLabel} color={chipColor} size="small" />
                      </TableCell>
                      <TableCell>{tracking}</TableCell>
                      <TableCell>{assignment.order?.consignee_name ?? "—"}</TableCell>
                      <TableCell>{(assignment.order?.cod_amount ?? 0).toLocaleString("en-PK")}</TableCell>
                      {canEdit && (
                        <TableCell align="right" sx={tableActionsCellSx}>
                          <IconButton size="small" onClick={() => handleEditClick(assignment)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      )}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
          {detailAssignments.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              No shipments found for this day.
            </Typography>
          )}
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Select a day to view all shipments for that date.
        </Typography>
      )}
      {canEdit && (
        <Dialog open={Boolean(editingAssignment)} onClose={handleCloseEdit}>
          <DialogTitle>Edit Shipment Status</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2, minWidth: 300 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select
                value={editStatus}
                label="Status"
                onChange={(e) => setEditStatus(e.target.value)}
              >
                <MenuItem value="queued">Queued (Reset)</MenuItem>
                <MenuItem value="in_progress">In Progress</MenuItem>
                <MenuItem value="delivered">Delivered</MenuItem>
                <MenuItem value="reattempt">Reattempt</MenuItem>
                <MenuItem value="cancelled">Cancelled</MenuItem>
              </Select>
            </FormControl>

            {(editStatus === "reattempt" || editStatus === "cancelled") && (
              <>
                <FormControl fullWidth size="small">
                  <InputLabel>Reason</InputLabel>
                  <Select
                    value={editReasonOption}
                    label="Reason"
                    onChange={(e) => setEditReasonOption(e.target.value)}
                  >
                    <MenuItem value="">
                      <em>Select a reason</em>
                    </MenuItem>
                    {(editStatus === "reattempt" ? DEFAULT_REASON_OPTIONS : CANCEL_REASON_OPTIONS).map(
                      (opt) => (
                        <MenuItem key={opt} value={opt}>
                          {opt}
                        </MenuItem>
                      ),
                    )}
                    <MenuItem value="custom">Other (enter custom reason)</MenuItem>
                  </Select>
                </FormControl>
                {editReasonOption === "custom" && (
                  <TextField
                    label="Custom Reason"
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    size="small"
                    fullWidth
                    multiline
                  />
                )}
              </>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseEdit}>Cancel</Button>
            <Button variant="contained" onClick={handleSaveStatus} disabled={isUpdating}>Save</Button>
          </DialogActions>
        </Dialog>
      )}
    </Stack>
  )
}
